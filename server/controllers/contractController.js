const mongoose = require('mongoose');
const pricing = require('../config/pricing');
const Contract = require('../models/Contract');
const Room = require('../models/Room');
const User = require('../models/User');

const ROOM_FIELDS = 'roomNumber floor area monthlyRent maxOccupants status';
const TENANT_FIELDS = 'fullName phone cccd email';
const CONTRACT_NOT_FOUND = 'Không tìm thấy hợp đồng.';
const SERVICE_FEES = {
  wifi: 'Phí Wi-Fi',
  trash: 'Phí rác',
  parking: 'Phí gửi xe',
  other: 'Phí dịch vụ khác',
};

class ContractError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function handleError(res, error, fallback) {
  if (error instanceof ContractError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    const message = Object.values(error.errors).map((field) => field.message).join(', ');
    return res.status(400).json({ success: false, message });
  }
  console.error(fallback, error);
  return res.status(500).json({ success: false, message: fallback });
}

function readId(value, message) {
  if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) {
    throw new ContractError(400, message);
  }
  return value.toLowerCase();
}

function readDate(value, label) {
  const date = typeof value === 'string' ? value.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}(?:T.+)?$/.test(date)) {
    throw new ContractError(400, `${label} không hợp lệ.`);
  }

  const day = date.slice(0, 10);
  const utc = new Date(`${day}T00:00:00.000Z`);
  const parsed = new Date(date);
  if (Number.isNaN(utc.getTime()) || utc.toISOString().slice(0, 10) !== day || Number.isNaN(parsed.getTime())) {
    throw new ContractError(400, `${label} không hợp lệ.`);
  }
  return parsed;
}

function readAmount(value, label) {
  const amount = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (!Number.isFinite(amount) || amount < 0) {
    throw new ContractError(400, `${label} phải là số không âm.`);
  }
  return amount;
}

function readBilling(body, deposit) {
  const billing = {
    deposit: readAmount(deposit, 'Tiền cọc'),
    electricPrice: pricing.electricPrice,
    waterPrice: pricing.waterPrice,
    serviceFees: {
      wifi: pricing.wifiFee,
      trash: pricing.trashFeePerPerson,
    },
  };
  if (body.electricPrice !== undefined) {
    billing.electricPrice = readAmount(body.electricPrice, 'Đơn giá điện');
  }
  if (body.waterPrice !== undefined) {
    billing.waterPrice = readAmount(body.waterPrice, 'Đơn giá nước');
  }
  if (body.serviceFees !== undefined) {
    if (!body.serviceFees || typeof body.serviceFees !== 'object' || Array.isArray(body.serviceFees)) {
      throw new ContractError(400, 'Phí dịch vụ không hợp lệ.');
    }
    for (const [field, label] of Object.entries(SERVICE_FEES)) {
      if (body.serviceFees[field] !== undefined) {
        billing.serviceFees[field] = readAmount(body.serviceFees[field], label);
      }
    }
  }
  return billing;
}

function withContractDetails(query) {
  return query.populate('roomId', ROOM_FIELDS).populate('tenants.userId', TENANT_FIELDS).lean();
}

function countOccupants(tenants) {
  return tenants.filter((tenant) => tenant.status === 'ACTIVE').length;
}

function presentContract(contract) {
  const room = contract.roomId;
  return {
    ...contract,
    roomId: room ? { ...room, price: room.monthlyRent } : null,
    currentOccupants: countOccupants(contract.tenants),
  };
}

async function getSavedContract(id) {
  const contract = await withContractDetails(Contract.findById(id));
  if (!contract) throw new ContractError(404, CONTRACT_NOT_FOUND);
  return presentContract(contract);
}

async function lockRoom(roomId, session) {
  // Khóa cùng bản ghi phòng với các thao tác thay đổi sức chứa hoặc trạng thái.
  const room = await Room.findByIdAndUpdate(roomId, { $inc: { __v: 1 } }, {
    session, timestamps: false, returnDocument: 'after',
  }).lean();
  if (!room) throw new ContractError(404, 'Không tìm thấy phòng.');
  return room;
}

async function reserveTenants(userIds, session) {
  // Hai phòng có thể chọn cùng khách. Khóa từng khách theo một thứ tự cố định.
  for (const _id of [...userIds].sort()) {
    const result = await User.updateOne({ _id, role: 'TENANT', isActive: { $ne: false } },
      { $inc: { __v: 1 } }, { session, timestamps: false });
    if (result.matchedCount === 0) {
      throw new ContractError(400, 'Danh sách có khách thuê không tồn tại hoặc đã ngừng hoạt động.');
    }
  }

  const conflict = await Contract.exists({
    status: 'ACTIVE',
    tenants: { $elemMatch: { userId: { $in: userIds }, status: 'ACTIVE' } },
  }).session(session);
  if (conflict) {
    throw new ContractError(400, 'Có khách thuê đang ở trong một hợp đồng đang hiệu lực.');
  }
}

function activeMember(contract, userId) {
  const match = contract.tenants.find((tenant) => (
    tenant.status === 'ACTIVE' && String(tenant.userId).toLowerCase() === userId.toLowerCase()
  ));
  if (!match) throw new ContractError(404, 'Không tìm thấy thành viên đang ở trong hợp đồng.');
  return match;
}

async function listContracts(req, res) {
  try {
    const { status } = req.query;
    const filter = {};
    if (status !== undefined && status !== 'ALL') {
      if (!['ACTIVE', 'ENDED'].includes(status)) {
        throw new ContractError(400, 'Trạng thái hợp đồng không hợp lệ.');
      }
      filter.status = status;
    }
    const contracts = await withContractDetails(Contract.find(filter).sort({ createdAt: -1, _id: -1 }));
    return res.json({
      success: true,
      message: 'Đã lấy danh sách hợp đồng.',
      data: { contracts: contracts.map(presentContract) },
    });
  } catch (error) {
    return handleError(res, error, 'Không thể tải danh sách hợp đồng.');
  }
}

async function getContract(req, res) {
  try {
    const data = await getSavedContract(req.params.id);
    return res.json({ success: true, message: 'Đã lấy chi tiết hợp đồng.', data });
  } catch (error) {
    return handleError(res, error, 'Không thể tải chi tiết hợp đồng.');
  }
}

async function createContract(req, res) {
  try {
    const body = req.body ?? {};
    const { memberIds = [], deposit = 0 } = body;
    const roomId = readId(body.roomId, 'Mã phòng không hợp lệ.');
    const representativeId = readId(body.representativeId, 'Mã người đại diện không hợp lệ.');
    if (!Array.isArray(memberIds)) throw new ContractError(400, 'Danh sách người ở cùng không hợp lệ.');
    const userIds = [...new Set([
      representativeId, ...memberIds.map((id) => readId(id, 'Mã người ở cùng không hợp lệ.')),
    ])];
    const startDate = readDate(body.startDate, 'Ngày bắt đầu');
    const endDate = readDate(body.endDate, 'Ngày kết thúc');
    if (endDate <= startDate) {
      throw new ContractError(400, 'Ngày kết thúc phải sau ngày bắt đầu.');
    }
    const billing = readBilling(body, deposit);

    const id = await mongoose.connection.transaction(async (session) => {
      const room = await lockRoom(roomId, session);
      if (room.status !== 'AVAILABLE' || await Contract.exists({ roomId, status: 'ACTIVE' }).session(session)) {
        throw new ContractError(400, 'Chỉ có thể lập hợp đồng cho phòng đang trống.');
      }
      if (userIds.length > room.maxOccupants) {
        throw new ContractError(400, `Phòng chỉ có thể ở tối đa ${room.maxOccupants} người.`);
      }
      await reserveTenants(userIds, session);
      const [contract] = await Contract.create([{
        roomId: room._id,
        tenants: userIds.map((userId) => ({
          userId, isRepresentative: userId === representativeId, status: 'ACTIVE', joinedAt: startDate,
        })),
        startDate,
        endDate,
        ...billing,
        monthlyRent: room.monthlyRent,
        status: 'ACTIVE',
      }], { session });
      await Room.updateOne({ _id: room._id }, { $set: { status: 'OCCUPIED' } }, { session });
      return contract._id;
    });

    return res.status(201).json({
      success: true,
      message: 'Đã tạo hợp đồng và cập nhật trạng thái phòng.',
      data: await getSavedContract(id),
    });
  } catch (error) {
    return handleError(res, error, 'Không thể tạo hợp đồng.');
  }
}

async function listMembers(req, res) {
  try {
    const contract = await Contract.findById(req.params.id).select('tenants')
      .populate('tenants.userId', TENANT_FIELDS).lean();
    if (!contract) throw new ContractError(404, CONTRACT_NOT_FOUND);
    return res.json({
      success: true,
      message: 'Đã lấy danh sách thành viên.',
      data: { members: contract.tenants },
    });
  } catch (error) {
    return handleError(res, error, 'Không thể tải danh sách thành viên.');
  }
}

async function updateActiveContract(id, applyChanges) {
  const location = await Contract.findById(id).select('roomId').lean();
  if (!location) throw new ContractError(404, CONTRACT_NOT_FOUND);

  await mongoose.connection.transaction(async (session) => {
    const room = await lockRoom(location.roomId, session);
    const contract = await Contract.findById(id).session(session);
    if (!contract) throw new ContractError(404, CONTRACT_NOT_FOUND);
    if (contract.status !== 'ACTIVE') {
      throw new ContractError(400, 'Hợp đồng đã thanh lý.');
    }
    await applyChanges(contract, room, session);
    await contract.save({ session });
  });

  return getSavedContract(id);
}

async function addMember(req, res) {
  try {
    const { userId, joinedAt } = req.body ?? {};
    const id = readId(userId, 'Mã khách thuê không hợp lệ.');
    const joined = joinedAt === undefined ? new Date() : readDate(joinedAt, 'Ngày vào ở');
    const data = await updateActiveContract(req.params.id, async (contract, room, session) => {
      if (countOccupants(contract.tenants) >= room.maxOccupants) {
        throw new ContractError(400, 'Phòng đã đủ số người ở.');
      }
      await reserveTenants([id], session);
      contract.tenants.push({ userId: id, isRepresentative: false, status: 'ACTIVE', joinedAt: joined });
    });
    return res.json({ success: true, message: 'Đã thêm người ở cùng.', data });
  } catch (error) {
    return handleError(res, error, 'Không thể thêm người ở cùng.');
  }
}

async function leaveMember(req, res) {
  try {
    const data = await updateActiveContract(req.params.id, (contract) => {
      const member = activeMember(contract, req.params.userId);
      if (member.isRepresentative) {
        throw new ContractError(400, 'Không thể cho người đại diện rời phòng. Hãy chuyển quyền đại diện hoặc thanh lý hợp đồng.');
      }
      member.status = 'LEFT';
      member.leftAt = new Date();
    });
    return res.json({ success: true, message: 'Đã ghi nhận thành viên chuyển đi.', data });
  } catch (error) {
    return handleError(res, error, 'Không thể ghi nhận thành viên chuyển đi.');
  }
}

async function changeRepresentative(req, res) {
  try {
    const { userId, representativeId } = req.body ?? {};
    const id = readId(userId ?? representativeId, 'Mã người đại diện mới không hợp lệ.');
    const data = await updateActiveContract(req.params.id, (contract) => {
      const member = activeMember(contract, id);
      if (member.isRepresentative) {
        throw new ContractError(400, 'Khách thuê này đã là người đại diện của phòng.');
      }
      contract.tenants.forEach((tenant) => { tenant.isRepresentative = tenant === member; });
    });
    return res.json({ success: true, message: 'Đã chuyển quyền đại diện.', data });
  } catch (error) {
    return handleError(res, error, 'Không thể chuyển quyền đại diện.');
  }
}

async function terminateContract(req, res) {
  try {
    const data = await updateActiveContract(req.params.id, async (contract, room, session) => {
      contract.status = 'ENDED';
      const leftAt = new Date();
      for (const member of contract.tenants) {
        if (member.status !== 'ACTIVE') continue;
        member.status = 'LEFT';
        member.leftAt = leftAt;
      }

      const otherContract = await Contract.exists({
        _id: { $ne: contract._id }, roomId: room._id, status: 'ACTIVE',
      }).session(session);
      if (!otherContract) {
        await Room.updateOne({ _id: room._id }, { $set: { status: 'AVAILABLE' } }, { session });
      }
    });
    return res.json({ success: true, message: 'Đã thanh lý hợp đồng.', data });
  } catch (error) {
    return handleError(res, error, 'Không thể thanh lý hợp đồng.');
  }
}

module.exports = {
  listContracts, getContract, createContract, listMembers, addMember, leaveMember, changeRepresentative,
  terminateContract,
};
