const mongoose = require('mongoose');
const Contract = require('../models/Contract');
const Invoice = require('../models/Invoice');
const Room = require('../models/Room');
const User = require('../models/User');
const UtilityReading = require('../models/UtilityReading');
const { sendInvoiceEmail } = require('../utils/email.util');

const INVALID_PERIOD = 'Tháng phải từ 1 đến 12 và năm phải là số nguyên từ 2020 đến 9999.';
const INVOICE_NOT_FOUND = 'Không tìm thấy hóa đơn.';
const INVOICE_PAID = 'Hóa đơn này đã được thanh toán.';

function readInteger(value) {
  return typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
}

function readPeriod(input) {
  const month = readInteger(input.month);
  const year = readInteger(input.year);

  if (!Number.isSafeInteger(month) || month < 1 || month > 12 ||
      !Number.isSafeInteger(year) || year < 2020 || year > 9999) {
    return null;
  }

  return { month, year };
}

function invoicePeriodDates({ month, year }) {
  const vietnamOffsetHours = 7;
  return {
    start: new Date(Date.UTC(year, month - 1, 1, -vietnamOffsetHours)),
    end: new Date(Date.UTC(year, month, 1, -vietnamOffsetHours)),
  };
}

function sendSuccess(res, message, data) {
  return res.json({ success: true, message, data });
}

function sendError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function sendUnexpectedError(res, error, message) {
  console.error(message, error);
  return sendError(res, 500, message);
}

function getActiveTenants(contract) {
  return (contract?.tenants ?? []).filter((tenant) => tenant.status === 'ACTIVE');
}

function getRepresentative(contract, activeTenants) {
  const current = activeTenants.find((tenant) => tenant.isRepresentative);
  if (current || contract?.status !== 'ENDED') {
    return current?.userId;
  }
  return contract.tenants?.find((tenant) => tenant.isRepresentative)?.userId;
}

function getVietqrUrl(invoice, roomNumber) {
  if (invoice.status !== 'UNPAID' || !Number.isSafeInteger(invoice.totalAmount) ||
      invoice.totalAmount <= 0 || invoice.totalAmount > 9999999999999) {
    return null;
  }

  const bankId = process.env.VIETQR_BANK_ID?.trim() ?? '';
  const accountNo = process.env.VIETQR_ACCOUNT_NO?.trim() ?? '';
  const accountName = process.env.VIETQR_ACCOUNT_NAME?.trim();
  if (!/^[a-z0-9]+$/i.test(bankId) || !/^[a-z0-9]{1,19}$/i.test(accountNo)) {
    return null;
  }

  const room = (roomNumber ?? '').normalize('NFD').replace(/[^a-z0-9]/gi, '').toUpperCase();
  const month = String(invoice.month).padStart(2, '0');
  const roomReference = room.startsWith('P') ? room : `P${room}`;
  const addInfo = room
    ? `${roomReference.slice(0, 23)} T${month} ${invoice.year}`
    : invoice.invoiceCode.replace(/[^a-z0-9 ]/gi, '');
  const query = new URLSearchParams({
    amount: String(invoice.totalAmount),
    addInfo: addInfo.slice(0, 50),
  });
  if (accountName) {
    query.set('accountName', accountName);
  }

  return `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.svg?${query}`;
}

function withInvoiceDetails(query) {
  return query
    .populate({ path: 'roomId', select: 'roomNumber', transform: (room, id) => room ?? { _id: id } })
    .populate({
      path: 'contractId',
      select: 'status tenants',
      populate: { path: 'tenants.userId', model: User, select: 'fullName email phone' },
      transform: (contract, id) => contract ?? { _id: id },
    })
    .lean();
}

function presentInvoice(invoice) {
  const { roomId: room, contractId: contract, ...fields } = invoice;
  const activeTenants = getActiveTenants(contract);
  const roomNumber = room?.roomNumber ?? null;

  return {
    ...fields,
    roomId: room?._id ?? null,
    contractId: contract?._id ?? null,
    roomNumber,
    representative: getRepresentative(contract, activeTenants) ?? null,
    activeMembers: activeTenants.length,
    vietqrUrl: getVietqrUrl(invoice, roomNumber),
  };
}

async function listInvoices(req, res) {
  const { month, year, status = 'ALL' } = req.query;
  const filter = {};
  if (!['ALL', 'UNPAID', 'PAID'].includes(status)) {
    return sendError(res, 400, 'Trạng thái hóa đơn không hợp lệ.');
  }
  if (status !== 'ALL') {
    filter.status = status;
  }
  if (month !== undefined || year !== undefined) {
    const period = readPeriod(req.query);
    if (!period) {
      return sendError(res, 400, INVALID_PERIOD);
    }
    Object.assign(filter, period);
  }

  try {
    const invoices = await withInvoiceDetails(
      Invoice.find(filter).sort({ year: -1, month: -1, createdAt: -1, _id: -1 }),
    );
    return sendSuccess(res, 'Đã lấy danh sách hóa đơn.', { invoices: invoices.map(presentInvoice) });
  } catch (error) {
    return sendUnexpectedError(res, error, 'Không thể lấy danh sách hóa đơn.');
  }
}

async function getInvoice(req, res) {
  try {
    const invoice = await withInvoiceDetails(Invoice.findById(req.params.id));
    if (!invoice) {
      return sendError(res, 404, INVOICE_NOT_FOUND);
    }
    return sendSuccess(res, 'Đã lấy chi tiết hóa đơn.', presentInvoice(invoice));
  } catch (error) {
    return sendUnexpectedError(res, error, 'Không thể lấy chi tiết hóa đơn.');
  }
}

function decimalParts(amount) {
  const [decimal, exponent = '0'] = String(amount).split('e');
  const [whole, fraction = ''] = decimal.split('.');
  return { digits: BigInt(whole + fraction), scale: fraction.length - Number(exponent) };
}

function calculateMeterCharge(oldReading, newReading, unitPrice) {
  if (![oldReading, newReading, unitPrice].every(
    (value) => Number.isFinite(value) && value >= 0,
  ) || newReading < oldReading) {
    return null;
  }

  // Subtract decimal dial values exactly before rounding the charge to one đồng.
  const previous = decimalParts(oldReading);
  const current = decimalParts(newReading);
  const rate = decimalParts(unitPrice);
  const usedScale = Math.max(current.scale, previous.scale);
  const alignedCurrent = current.digits * 10n ** BigInt(usedScale - current.scale);
  const alignedPrevious = previous.digits * 10n ** BigInt(usedScale - previous.scale);
  const usedDigits = alignedCurrent - alignedPrevious;
  const chargeDigits = usedDigits * rate.digits;
  const chargeScale = usedScale + rate.scale;
  const factor = 10n ** BigInt(Math.abs(chargeScale));
  const roundedCharge = chargeScale > 0
    ? (chargeDigits + factor / 2n) / factor
    : chargeDigits * factor;
  const amount = Number(roundedCharge);
  const used = Number(`${usedDigits}e${-usedScale}`);
  if (!Number.isSafeInteger(amount) || !Number.isFinite(used)) {
    return null;
  }
  return { used, amount };
}

function calculateInvoice(contract, reading, { roomId, month, year }) {
  const { oldElectric, newElectric, oldWater, newWater } = reading;
  const { electricPrice, waterPrice, serviceFees: fees } = contract;
  const electric = calculateMeterCharge(oldElectric, newElectric, electricPrice);
  const water = calculateMeterCharge(oldWater, newWater, waterPrice);
  const trash = calculateMeterCharge(0, getActiveTenants(contract).length, fees?.trash ?? 0);
  if (!electric || !water || !trash) {
    return null;
  }

  const roomRent = Math.round(contract.monthlyRent);
  const serviceFees = {
    wifi: Math.round(fees?.wifi ?? 0),
    trash: trash.amount,
    parking: Math.round(fees?.parking ?? 0),
    other: Math.round(fees?.other ?? 0),
  };
  const totalServiceFee = Object.values(serviceFees).reduce((sum, amount) => sum + amount, 0);
  const totalAmount = roomRent + electric.amount + water.amount + totalServiceFee;
  if (!Number.isSafeInteger(totalAmount) || totalAmount < 0) {
    return null;
  }

  return {
    month,
    year,
    invoiceCode: `HD-${year}${String(month).padStart(2, '0')}-${roomId}`,
    roomId,
    contractId: contract._id,
    utilityReadingId: reading._id,
    status: 'UNPAID',
    details: {
      roomRent,
      oldElectric,
      newElectric,
      electricUsed: electric.used,
      electricPrice,
      electricAmount: electric.amount,
      oldWater,
      newWater,
      waterUsed: water.used,
      waterPrice,
      waterAmount: water.amount,
      serviceFees,
      totalServiceFee,
    },
    totalAmount,
  };
}

class InvoiceGenerationSkipped extends Error {
  constructor(outcome) {
    super(outcome);
    this.outcome = outcome;
  }
}

async function generateRoomInvoice(contract, period, eligibility) {
  const key = { roomId: contract.roomId._id, ...period };
  try {
    await mongoose.connection.transaction(async (session) => {
      // Serialize generation with meter changes and payment for this room.
      const room = await Room.updateOne({ _id: key.roomId }, { $inc: { __v: 1 } }, {
        session,
        timestamps: false,
      });
      if (room.matchedCount === 0) {
        throw new InvoiceGenerationSkipped('missingRoom');
      }
      if (await Invoice.exists(key).session(session)) {
        throw new InvoiceGenerationSkipped('exists');
      }

      const activeContract = await Contract.findOne({
        ...eligibility,
        _id: contract._id,
        roomId: key.roomId,
      }).session(session);
      if (!activeContract) {
        throw new InvoiceGenerationSkipped('inactiveContract');
      }

      const reading = await UtilityReading.findOne(key).session(session).lean();
      if (!reading) {
        throw new InvoiceGenerationSkipped('missingReading');
      }
      const invoice = calculateInvoice(activeContract, reading, key);
      if (!invoice) {
        throw new InvoiceGenerationSkipped('invalidReading');
      }
      await Invoice.create([invoice], { session });
    });
    return 'created';
  } catch (error) {
    if (error instanceof InvoiceGenerationSkipped) {
      return error.outcome;
    }
    if (error.code === 11000 && await Invoice.exists(key)) {
      return 'exists';
    }
    throw error;
  }
}

async function generateInvoices(req, res) {
  const body = req.body ?? {};
  const period = readPeriod(body);
  if (!period) {
    return sendError(res, 400, INVALID_PERIOD);
  }

  const { start, end } = invoicePeriodDates(period);
  const eligibility = {
    status: 'ACTIVE',
    startDate: { $lt: end },
    endDate: { $gte: start },
  };
  const filter = { ...eligibility };
  if (body.contractId !== undefined) {
    if (typeof body.contractId !== 'string' || !mongoose.isObjectIdOrHexString(body.contractId)) {
      return sendError(res, 400, 'Mã hợp đồng không hợp lệ.');
    }
    filter._id = body.contractId;
  }

  try {
    const contracts = await Contract.find(filter).sort({ startDate: -1, _id: -1 })
      .populate('roomId', 'roomNumber');
    if (filter._id && !contracts[0]?.roomId) {
      return sendError(res, 404, 'Không tìm thấy hợp đồng đang hoạt động của phòng trong kỳ này.');
    }

    const contractsByRoom = new Map();
    for (const contract of contracts) {
      if (!contract.roomId) continue;
      const roomId = String(contract.roomId._id);
      if (!contractsByRoom.has(roomId)) contractsByRoom.set(roomId, contract);
    }

    const result = {
      generatedCount: 0, existingCount: 0, skippedCount: 0, missingReadings: [], invalidReadings: [],
    };

    for (const [roomId, contract] of contractsByRoom) {
      const room = { roomId, roomNumber: contract.roomId.roomNumber };
      switch (await generateRoomInvoice(contract, period, eligibility)) {
        case 'created':
          result.generatedCount += 1;
          break;
        case 'exists':
          result.existingCount += 1;
          break;
        case 'missingReading':
          result.missingReadings.push(room);
          break;
        case 'invalidReading':
          result.invalidReadings.push(room);
          break;
        case 'missingRoom':
        case 'inactiveContract':
          result.skippedCount += 1;
          break;
      }
    }

    return sendSuccess(res, 'Đã xử lý lập hóa đơn cho kỳ đã chọn.', result);
  } catch (error) {
    return sendUnexpectedError(res, error, 'Không thể lập hóa đơn.');
  }
}

class InvoiceActionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function changeUnpaidInvoice(id, paidMessage, change) {
  const invoice = await Invoice.findById(id).select('roomId').lean();
  if (!invoice) {
    throw new InvoiceActionError(404, INVOICE_NOT_FOUND);
  }

  return mongoose.connection.transaction(async (session) => {
    // Xóa, thanh toán, tạo hóa đơn và chốt số đều khóa cùng bản ghi phòng.
    if (invoice.roomId) {
      await Room.updateOne({ _id: invoice.roomId }, { $inc: { __v: 1 } }, { session, timestamps: false });
    }
    const changed = await change({ _id: invoice._id, status: 'UNPAID' }, session);
    if (changed) {
      return changed;
    }

    if (await Invoice.exists({ _id: invoice._id }).session(session)) {
      throw new InvoiceActionError(400, paidMessage);
    }
    throw new InvoiceActionError(404, INVOICE_NOT_FOUND);
  });
}

async function payInvoice(req, res) {
  const { paymentMethod } = req.body ?? {};
  if (paymentMethod !== undefined && !['BANK_TRANSFER', 'CASH'].includes(paymentMethod)) {
    return sendError(res, 400, 'Phương thức thanh toán không hợp lệ.');
  }

  try {
    const updated = await changeUnpaidInvoice(req.params.id, INVOICE_PAID, (filter, session) => {
      const changes = { status: 'PAID', paidAt: new Date() };
      if (paymentMethod !== undefined) {
        changes.paymentMethod = paymentMethod;
      }
      return Invoice.findOneAndUpdate(
        filter,
        { $set: changes },
        { returnDocument: 'after', runValidators: true, session },
      ).select('_id').lean();
    });

    const saved = await withInvoiceDetails(Invoice.findById(updated._id));
    if (!saved) {
      return sendError(res, 404, INVOICE_NOT_FOUND);
    }
    return sendSuccess(res, 'Đã xác nhận thanh toán hóa đơn.', presentInvoice(saved));
  } catch (error) {
    if (error instanceof InvoiceActionError) {
      return sendError(res, error.status, error.message);
    }
    return sendUnexpectedError(res, error, 'Không thể xác nhận thanh toán hóa đơn.');
  }
}

async function deleteInvoice(req, res) {
  try {
    const deleted = await changeUnpaidInvoice(
      req.params.id,
      'Không thể xóa hóa đơn đã thanh toán.',
      (filter, session) => Invoice.findOneAndDelete(filter, { session }).select('_id').lean(),
    );
    return sendSuccess(res, 'Đã xóa hóa đơn.', { _id: deleted._id });
  } catch (error) {
    if (error instanceof InvoiceActionError) {
      return sendError(res, error.status, error.message);
    }
    return sendUnexpectedError(res, error, 'Không thể xóa hóa đơn.');
  }
}

async function emailInvoice(req, res) {
  try {
    const invoice = await withInvoiceDetails(Invoice.findById(req.params.id));
    if (!invoice) {
      return sendError(res, 404, INVOICE_NOT_FOUND);
    }
    if (invoice.status !== 'UNPAID') {
      return sendError(res, 400, INVOICE_PAID);
    }

    const contract = invoice.contractId;
    const representative = getRepresentative(contract, getActiveTenants(contract));
    if (!representative?.email) {
      return sendError(res, 400, 'Người đại diện của hợp đồng chưa có địa chỉ email.');
    }

    const roomNumber = invoice.roomId?.roomNumber ?? null;
    await sendInvoiceEmail({
      to: representative.email,
      recipientName: representative.fullName,
      invoice,
      roomNumber,
      vietqrUrl: getVietqrUrl(invoice, roomNumber),
    });
    return sendSuccess(res, 'Đã gửi email nhắc thanh toán.', { invoiceId: invoice._id });
  } catch (error) {
    if (error.statusCode === 400 || error.statusCode === 503) {
      return sendError(res, error.statusCode, error.message);
    }
    return sendUnexpectedError(res, error, 'Không thể gửi email nhắc thanh toán.');
  }
}

module.exports = {
  listInvoices,
  getInvoice,
  generateInvoices,
  payInvoice,
  deleteInvoice,
  emailInvoice,
  calculateMeterCharge,
  invoicePeriodDates,
};
