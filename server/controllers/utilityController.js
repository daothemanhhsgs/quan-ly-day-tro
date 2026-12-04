const mongoose = require('mongoose');
const Contract = require('../models/Contract');
const Invoice = require('../models/Invoice');
const Room = require('../models/Room');
const UtilityReading = require('../models/UtilityReading');
const { calculateMeterCharge, invoicePeriodDates } = require('./invoiceController');

const INVALID_PERIOD = 'Tháng phải từ 1 đến 12 và năm phải là số nguyên từ 2020 đến 9999.';

class ReadingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function asNumber(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value);
  }
  return value;
}

function readPeriod(input) {
  const month = asNumber(input.month);
  const year = asNumber(input.year);

  if (!Number.isSafeInteger(month) || month < 1 || month > 12 ||
      !Number.isSafeInteger(year) || year < 2020 || year > 9999) {
    return null;
  }
  return { month, year };
}

function isValidReading(value) {
  return Number.isFinite(value) && value >= 0;
}

function readingsConflict(value, alias) {
  return value !== undefined && alias !== undefined && value !== alias;
}

function sendError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function findPreviousReading(roomId, { month, year }) {
  return UtilityReading.findOne({
    roomId,
    $or: [
      { year: { $lt: year } },
      { year, month: { $lt: month } },
    ],
  })
    .sort({ year: -1, month: -1 })
    .select('newElectric newWater')
    .lean();
}

async function updateUnpaidInvoice(invoice, reading, session) {
  const { oldElectric, newElectric, oldWater, newWater } = reading;
  const details = invoice.details ?? {};
  const electricity = calculateMeterCharge(oldElectric, newElectric, details.electricPrice ?? 0);
  const water = calculateMeterCharge(oldWater, newWater, details.waterPrice ?? 0);
  const totalAmount = details.roomRent + (details.totalServiceFee ?? 0)
    + electricity?.amount + water?.amount;

  if (!electricity || !water || !Number.isSafeInteger(totalAmount) || totalAmount < 0) {
    throw new ReadingError(400, 'Không thể tính lại số tiền trên hóa đơn hiện tại.');
  }

  await Invoice.updateOne(
    { _id: invoice._id },
    {
      $set: {
        utilityReadingId: reading._id,
        totalAmount,
        'details.oldElectric': oldElectric,
        'details.newElectric': newElectric,
        'details.electricUsed': electricity.used,
        'details.electricAmount': electricity.amount,
        'details.oldWater': oldWater,
        'details.newWater': newWater,
        'details.waterUsed': water.used,
        'details.waterAmount': water.amount,
      },
    },
    { session, runValidators: true },
  );
}

async function listReadings(req, res) {
  const period = readPeriod(req.query);
  if (!period) {
    return sendError(res, 400, INVALID_PERIOD);
  }

  try {
    const activeContracts = await Contract.find({ status: 'ACTIVE' })
      .sort({ startDate: -1, _id: -1 })
      .select('roomId startDate endDate')
      .lean();
    const { start, end } = invoicePeriodDates(period);
    const activeRooms = new Set();
    const contractByRoom = new Map();
    for (const contract of activeContracts) {
      if (!contract.roomId) continue;
      const roomKey = String(contract.roomId);
      activeRooms.add(roomKey);
      if (!contractByRoom.has(roomKey) && contract.startDate < end && contract.endDate >= start) {
        contractByRoom.set(roomKey, contract._id);
      }
    }

    const activeRoomIds = [...activeRooms];
    const [rooms, currentReadings, paidRoomIds] = await Promise.all([
      Room.find({ _id: { $in: activeRoomIds } })
        .select('roomNumber')
        .sort({ roomNumber: 1 })
        .lean(),
      UtilityReading.find({ roomId: { $in: activeRoomIds }, ...period }).lean(),
      Invoice.distinct('roomId', { roomId: { $in: activeRoomIds }, ...period, status: 'PAID' }),
    ]);
    const readingByRoom = new Map(
      currentReadings.map((reading) => [String(reading.roomId), reading]),
    );
    const paidRooms = new Set(paidRoomIds.map(String));

    const readings = await Promise.all(rooms.map(async ({ _id: roomId, roomNumber }) => {
      const roomKey = String(roomId);
      const current = readingByRoom.get(roomKey);
      const previous = await findPreviousReading(roomId, period);
      const row = {
        roomNumber,
        contractId: contractByRoom.get(roomKey) ?? null,
        hasPreviousReading: Boolean(previous),
        isLocked: paidRooms.has(roomKey),
      };
      if (current) {
        return { ...current, ...row, isRecorded: true };
      }

      return {
        roomId,
        ...row,
        ...period,
        oldElectric: previous?.newElectric ?? 0,
        newElectric: null,
        oldWater: previous?.newWater ?? 0,
        newWater: null,
        isRecorded: false,
      };
    }));

    return res.json({
      success: true,
      message: 'Đã lấy danh sách chỉ số điện nước.',
      data: { readings },
    });
  } catch (error) {
    console.error('Lỗi khi lấy danh sách chỉ số điện nước:', error);
    return sendError(res, 500, 'Không thể lấy danh sách chỉ số điện nước.');
  }
}

async function saveReading(req, res) {
  const body = req.body ?? {};
  const { roomId, newWater, oldWater: openingWater } = body;
  const period = readPeriod(body);

  if (typeof roomId !== 'string' || !mongoose.isObjectIdOrHexString(roomId)) {
    return sendError(res, 400, 'Mã phòng không hợp lệ.');
  }
  if (!period) {
    return sendError(res, 400, INVALID_PERIOD);
  }
  if (
    readingsConflict(body.oldElectric, body.oldElectricity) ||
    readingsConflict(body.newElectric, body.newElectricity)
  ) {
    return sendError(res, 400, 'Hai tên trường của cùng một chỉ số điện phải có giá trị giống nhau.');
  }
  const openingElectric = body.oldElectric === undefined ? body.oldElectricity : body.oldElectric;
  const newElectric = body.newElectric === undefined ? body.newElectricity : body.newElectric;
  if (!isValidReading(newElectric) || !isValidReading(newWater)) {
    return sendError(res, 400, 'Chỉ số điện và nước mới phải là số không âm.');
  }

  try {
    const key = { roomId, ...period };
    const savedReading = await mongoose.connection.transaction(async (session) => {
      // Cùng khóa phòng với thao tác xác nhận thanh toán hóa đơn.
      const roomLock = await Room.updateOne(
        { _id: roomId, archivedAt: null },
        { $inc: { __v: 1 } },
        { session, strictQuery: false, timestamps: false },
      );
      if (roomLock.matchedCount === 0) {
        throw new ReadingError(404, 'Không tìm thấy phòng.');
      }
      const invoice = await Invoice.findOne(key).select('status details').session(session).lean();
      if (invoice?.status === 'PAID') {
        throw new ReadingError(400, 'Hóa đơn tháng này đã thanh toán nên không thể sửa chỉ số.');
      }

      const current = await UtilityReading.findOne(key)
        .select('oldElectric oldWater')
        .session(session)
        .lean();
      const previous = await findPreviousReading(roomId, period).session(session);

      let oldElectric = current?.oldElectric ?? previous?.newElectric ?? 0;
      let oldWater = current?.oldWater ?? previous?.newWater ?? 0;
      if (!previous) {
        if (openingElectric !== undefined) oldElectric = openingElectric;
        if (openingWater !== undefined) oldWater = openingWater;
      }

      if (!isValidReading(oldElectric) || !isValidReading(oldWater)) {
        throw new ReadingError(400, 'Chỉ số điện và nước cũ phải là số không âm.');
      }
      if (newElectric < oldElectric || newWater < oldWater) {
        throw new ReadingError(400, 'Chỉ số điện và nước mới không được nhỏ hơn chỉ số cũ.');
      }

      const reading = await UtilityReading.findOneAndUpdate(
        key,
        {
          $set: {
            oldElectric,
            newElectric,
            oldWater,
            newWater,
            recordedBy: req.user.userId,
            recordedAt: new Date(),
          },
        },
        { session, upsert: true, returnDocument: 'after', runValidators: true },
      ).lean();
      const invoiceUpdated = invoice?.status === 'UNPAID';
      if (invoiceUpdated) {
        // Giữ nguyên các đơn giá đã ghi trên hóa đơn khi sửa số công tơ.
        await updateUnpaidInvoice(invoice, reading, session);
      }
      return {
        ...reading,
        isRecorded: true,
        hasPreviousReading: Boolean(previous),
        isLocked: false,
        invoiceUpdated,
      };
    });

    return res.json({
      success: true,
      message: savedReading.invoiceUpdated
        ? 'Đã lưu chỉ số và cập nhật hóa đơn chưa thanh toán.'
        : 'Đã lưu chỉ số điện nước.',
      data: savedReading,
    });
  } catch (error) {
    if (error instanceof ReadingError) {
      return sendError(res, error.status, error.message);
    }
    if (error.code === 11000) {
      return sendError(res, 400, 'Phòng này đã được chốt số cho tháng này rồi.');
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return sendError(res, 400, 'Dữ liệu chỉ số điện nước không hợp lệ.');
    }

    console.error('Lỗi khi lưu chỉ số điện nước:', error);
    return sendError(res, 500, 'Không thể lưu chỉ số điện nước.');
  }
}

module.exports = { listReadings, saveReading };
