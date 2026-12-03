const bcrypt = require('bcryptjs');
const Contract = require('../models/Contract');
const MaintenanceRequest = require('../models/MaintenanceRequest');
const Room = require('../models/Room');
const UtilityReading = require('../models/UtilityReading');
const User = require('../models/User');

const TENANT_FIELDS = 'fullName phone email cccd role avatar isActive createdAt updatedAt';
const DEFAULT_PASSWORD = '123456';
const EMAIL_PATTERN = /^[^\s@<>,;]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const IDENTITY_LOCK = 'profile';
const FIELD_NAMES = {
  fullName: 'Họ tên',
  phone: 'Số điện thoại',
  email: 'Email',
  cccd: 'CCCD',
};
const UNIQUE_FIELD_ERRORS = {
  phone: 'Số điện thoại đã được sử dụng.',
  cccd: 'CCCD đã được sử dụng.',
  email: 'Email đã được sử dụng.',
};

class TenantError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function handleError(res, error, fallback) {
  if (error instanceof TenantError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  if (error.code === 11000) {
    const indexField = Object.keys(error.keyPattern ?? error.keyValue ?? {})[0];
    return res.status(400).json({
      success: false,
      message: UNIQUE_FIELD_ERRORS[indexField] ?? 'Thông tin khách thuê đã tồn tại.',
    });
  }
  if (error.name === 'ValidationError') {
    const message = Object.values(error.errors).map((field) => field.message).join(', ');
    return res.status(400).json({ success: false, message });
  }

  console.error(fallback, error);
  return res.status(500).json({ success: false, message: fallback });
}

function readProfile(body, creating) {
  const fields = {};
  for (const [key, label] of Object.entries(FIELD_NAMES)) {
    const optional = key === 'cccd';
    const value = body[key];
    if (value === undefined && (!creating || optional)) continue;
    if (typeof value !== 'string' || (!value.trim() && !optional)) {
      throw new TenantError(400, `${label} phải là thông tin hợp lệ.`);
    }
    fields[key] = value.trim();
  }
  if (fields.email !== undefined) {
    if (!EMAIL_PATTERN.test(fields.email)) {
      throw new TenantError(400, 'Email không đúng định dạng.');
    }
    fields.email = fields.email.toLowerCase();
  }
  if (!Object.keys(fields).length) {
    throw new TenantError(400, 'Chưa có thông tin khách thuê cần cập nhật.');
  }
  return fields;
}

async function checkUniqueIdentity(fields, previous, session) {
  for (const [key, message] of Object.entries(UNIQUE_FIELD_ERRORS)) {
    if (!fields[key] || fields[key] === previous?.[key]) continue;
    const filter = { [key]: fields[key] };
    if (previous) filter._id = { $ne: previous._id };
    if (await User.exists(filter).session(session)) throw new TenantError(400, message);
  }
}

async function writeProfileInTransaction(writeProfile) {
  // User currently indexes email only. Serialize identity checks with profile writes.
  const locks = User.db.collection('tenant_identity_locks');
  const key = { _id: IDENTITY_LOCK };
  try {
    await locks.updateOne(key, { $setOnInsert: { version: 0 } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  return User.db.transaction(async (session) => {
    const lock = await locks.updateOne(key, { $inc: { version: 1 } }, { session });
    if (lock.matchedCount !== 1) throw new Error('Tenant identity lock was not found.');
    return writeProfile(session);
  });
}

async function findCurrentAssignments(tenants) {
  if (!tenants.length) return new Map();
  const contracts = await Contract.find({
    status: 'ACTIVE',
    tenants: {
      $elemMatch: { userId: { $in: tenants.map((tenant) => tenant._id) }, status: 'ACTIVE' },
    },
  })
    .select('roomId tenants')
    .sort({ startDate: -1, _id: -1 })
    .populate({ path: 'roomId', model: Room, select: 'roomNumber' })
    .lean();

  const assignments = new Map();
  for (const contract of contracts) {
    for (const tenant of contract.tenants) {
      if (tenant.status !== 'ACTIVE') continue;
      const tenantId = String(tenant.userId);
      if (!assignments.has(tenantId)) {
        assignments.set(tenantId, {
          contractId: contract._id,
          currentRoom: contract.roomId,
        });
      }
    }
  }
  return assignments;
}

async function listTenants(req, res) {
  try {
    const { availableOnly, search } = req.query;
    if (availableOnly !== undefined && !['true', 'false'].includes(availableOnly)) {
      throw new TenantError(400, 'availableOnly phải là true hoặc false.');
    }
    if (search !== undefined && typeof search !== 'string') {
      throw new TenantError(400, 'Từ khóa tìm kiếm không hợp lệ.');
    }

    const filter = { role: 'TENANT' };
    if (availableOnly === 'true') {
      filter.isActive = { $ne: false };
    }
    const keyword = search?.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (keyword) {
      const text = new RegExp(keyword, 'i');
      filter.$or = [{ fullName: text }, { phone: text }, { cccd: text }];
    }
    const tenants = await User.find(filter)
      .select(TENANT_FIELDS)
      .sort({ fullName: 1, _id: 1 })
      .lean();
    const assignments = await findCurrentAssignments(tenants);
    const rows = tenants
      .filter((tenant) => availableOnly !== 'true' || !assignments.has(String(tenant._id)))
      .map((tenant) => ({
        ...tenant,
        contractId: null,
        currentRoom: null,
        ...assignments.get(String(tenant._id)),
      }));

    return res.json({
      success: true,
      message: 'Đã lấy danh sách khách thuê.',
      data: { tenants: rows },
    });
  } catch (error) {
    return handleError(res, error, 'Không thể tải danh sách khách thuê.');
  }
}

async function createTenant(req, res) {
  try {
    const fields = readProfile(req.body ?? {}, true);
    const password = await bcrypt.hash(DEFAULT_PASSWORD, 10);
    const tenant = await writeProfileInTransaction(async (session) => {
      await checkUniqueIdentity(fields, null, session);
      const [created] = await User.create([{ ...fields, password, role: 'TENANT' }], { session });
      return created.toJSON();
    });

    return res.status(201).json({ success: true, message: 'Đã thêm khách thuê.', data: tenant });
  } catch (error) {
    return handleError(res, error, 'Không thể thêm khách thuê.');
  }
}

async function updateTenant(req, res) {
  try {
    const fields = readProfile(req.body ?? {}, false);
    const filter = { _id: req.params.id, role: 'TENANT' };
    const tenant = await writeProfileInTransaction(async (session) => {
      const previous = await User.findOne(filter).select('phone cccd email').session(session).lean();
      if (!previous) throw new TenantError(404, 'Không tìm thấy khách thuê.');
      await checkUniqueIdentity(fields, previous, session);
      return User.findOneAndUpdate(filter, { $set: fields }, {
        session,
        runValidators: true,
        returnDocument: 'after',
      }).select(TENANT_FIELDS).lean();
    });

    return res.json({ success: true, message: 'Đã cập nhật khách thuê.', data: tenant });
  } catch (error) {
    return handleError(res, error, 'Không thể cập nhật khách thuê.');
  }
}

async function resetTenantPassword(req, res) {
  try {
    const password = await bcrypt.hash(DEFAULT_PASSWORD, 10);
    const tenant = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'TENANT' },
      { $set: { password } },
    ).select('_id').lean();
    if (!tenant) throw new TenantError(404, 'Không tìm thấy khách thuê.');

    return res.json({
      success: true,
      message: 'Đã đặt lại mật khẩu mặc định của khách thuê.',
      data: { _id: tenant._id },
    });
  } catch (error) {
    return handleError(res, error, 'Không thể đặt lại mật khẩu khách thuê.');
  }
}

async function deleteTenant(req, res) {
  try {
    const filter = { _id: req.params.id, role: 'TENANT' };
    await User.db.transaction(async (session) => {
      // Serialize deletion with the User write lock used by contract assignment.
      const tenant = await User.findOneAndUpdate(filter, { $inc: { __v: 1 } }, {
        session, timestamps: false,
      }).select('_id').lean();
      if (!tenant) throw new TenantError(404, 'Không tìm thấy khách thuê.');

      const userId = tenant._id;
      if (await Contract.exists({
        status: 'ACTIVE',
        tenants: { $elemMatch: { userId, status: 'ACTIVE' } },
      }).session(session)) {
        throw new TenantError(400, 'Khách thuê đang có hợp đồng hiệu lực nên không thể xóa.');
      }

      if (
        await Contract.exists({ 'tenants.userId': userId }).session(session) ||
        await MaintenanceRequest.exists({ tenantId: userId }).session(session) ||
        await UtilityReading.exists({ recordedBy: userId }).session(session)
      ) {
        throw new TenantError(400, 'Khách thuê đã có lịch sử sử dụng nên không thể xóa.');
      }

      await User.deleteOne(filter).session(session);
    });
    return res.json({ success: true, message: 'Đã xóa khách thuê.', data: { _id: req.params.id } });
  } catch (error) {
    return handleError(res, error, 'Không thể xóa khách thuê.');
  }
}

module.exports = { listTenants, createTenant, updateTenant, resetTenantPassword, deleteTenant };
