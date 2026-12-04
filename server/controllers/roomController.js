const { randomUUID } = require('node:crypto');
const { mkdir, open, unlink } = require('node:fs/promises');
const path = require('node:path');
const mongoose = require('mongoose');
const Room = require('../models/Room');
const Contract = require('../models/Contract');
const Invoice = require('../models/Invoice');
const MaintenanceRequest = require('../models/MaintenanceRequest');
const UtilityReading = require('../models/UtilityReading');

const ROOM_STATUSES = ['AVAILABLE', 'OCCUPIED', 'MAINTENANCE'];
const VISIBLE_ROOM = { archivedAt: null };
const UPLOAD_DIRECTORY = path.resolve(__dirname, '../uploads');
const PNG_START = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const JPEG_START = Buffer.from([255, 216, 255]);

class RoomError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function handleError(res, error, fallback) {
  if (error instanceof RoomError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  if (error.code === 11000) {
    return res.status(400).json({ success: false, message: 'Số phòng đã tồn tại.' });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    const message = Object.values(error.errors).map((field) => field.message).join(', ');
    return res.status(400).json({ success: false, message });
  }

  console.error(fallback, error);
  return res.status(500).json({ success: false, message: fallback });
}

function parseNumber(value) {
  return typeof value === 'string' && value.trim() ? Number(value) : value;
}

function parseAmenities(value) {
  let amenities = value;
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text.startsWith('[')) return text ? [text] : [];
    try {
      amenities = JSON.parse(text);
    } catch {
      throw new RoomError(400, 'Tiện ích phải là danh sách văn bản hợp lệ.');
    }
  }
  if (!Array.isArray(amenities) || amenities.some((item) => typeof item !== 'string')) {
    throw new RoomError(400, 'Tiện ích phải là danh sách văn bản hợp lệ.');
  }
  return [...new Set(amenities.map((item) => item.trim()).filter(Boolean))];
}

function readRoomFields(body, creating) {
  const fields = {};
  if (creating || body.roomNumber !== undefined) {
    if (typeof body.roomNumber !== 'string' || !body.roomNumber.trim()) {
      throw new RoomError(400, 'Vui lòng nhập số phòng.');
    }
    fields.roomNumber = body.roomNumber.trim();
  }

  const monthlyRent = body.monthlyRent === undefined ? body.price : body.monthlyRent;
  const numberFields = [
    ['floor', body.floor, (value) => Number.isSafeInteger(value) && value >= 1, 'Tầng phải là số nguyên từ 1 trở lên.', true],
    ['area', body.area, (value) => Number.isFinite(value) && value >= 5, 'Diện tích phòng phải từ 5 m² trở lên.', true],
    ['monthlyRent', monthlyRent, (value) => Number.isFinite(value) && value > 0, 'Giá thuê phải lớn hơn 0.', true],
    ['maxOccupants', body.maxOccupants, (value) => Number.isSafeInteger(value) && value >= 1,
      'Sức chứa phải là số nguyên từ 1 trở lên.', false],
  ];
  for (const [key, input, isValid, message, required] of numberFields) {
    if (input === undefined && !(creating && required)) continue;
    const value = parseNumber(input);
    if (!isValid(value)) throw new RoomError(400, message);
    fields[key] = value;
  }

  if (body.status !== undefined) {
    if (!ROOM_STATUSES.includes(body.status)) {
      throw new RoomError(400, 'Trạng thái phòng không hợp lệ.');
    }
    if (creating && body.status === 'OCCUPIED') {
      throw new RoomError(400, 'Cần lập hợp đồng trước khi ghi nhận phòng đang thuê.');
    }
    fields.status = body.status;
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string') throw new RoomError(400, 'Mô tả phòng không hợp lệ.');
    fields.description = body.description.trim();
  }
  if (body.amenities !== undefined) fields.amenities = parseAmenities(body.amenities);
  return fields;
}

async function occupancyForRooms(roomIds, session) {
  if (!roomIds.length) return new Map();
  const aggregate = Contract.aggregate([
    { $match: { status: 'ACTIVE', roomId: { $in: roomIds } } },
    {
      $group: {
        _id: '$roomId',
        currentOccupants: {
          $sum: {
            $size: {
              $filter: {
                input: { $ifNull: ['$tenants', []] },
                as: 'tenant',
                cond: { $eq: ['$$tenant.status', 'ACTIVE'] },
              },
            },
          },
        },
      },
    },
  ]);
  if (session) aggregate.session(session);
  return new Map((await aggregate).map((row) => [String(row._id), row.currentOccupants]));
}

function presentRoom(room, occupancy = new Map()) {
  const key = String(room._id);
  return {
    ...room,
    price: room.monthlyRent,
    currentOccupants: occupancy.get(key) ?? 0,
    hasActiveContract: occupancy.has(key),
  };
}

function imageExtension({ buffer, mimetype }) {
  if (mimetype === 'image/jpeg' && buffer.subarray(0, 3).equals(JPEG_START)) return 'jpg';
  if (mimetype === 'image/png' && buffer.subarray(0, 8).equals(PNG_START)) return 'png';
  if (
    mimetype === 'image/webp' && buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) return 'webp';
  throw new RoomError(400, 'Nội dung tập tin không khớp định dạng ảnh JPG, PNG hoặc WebP.');
}

async function cleanUploads(files) {
  await Promise.allSettled(files.map((file) => unlink(path.join(UPLOAD_DIRECTORY, file))));
}

async function saveImages(files, uploaded) {
  if (!files.length) return;
  const extensions = files.map(imageExtension);
  await mkdir(UPLOAD_DIRECTORY, { recursive: true });
  for (const [index, file] of files.entries()) {
    const filename = `room-${randomUUID()}.${extensions[index]}`;
    const target = await open(path.join(UPLOAD_DIRECTORY, filename), 'wx');
    uploaded.push(filename);
    try {
      await target.writeFile(file.buffer);
    } finally {
      await target.close();
    }
  }
}

function readFilters(query) {
  const { status, floor, search } = query;
  const filter = {};
  if (status !== undefined) {
    if (!ROOM_STATUSES.includes(status)) throw new RoomError(400, 'Trạng thái phòng không hợp lệ.');
    filter.status = status;
  }
  if (floor !== undefined) {
    const value = parseNumber(floor);
    if (!Number.isSafeInteger(value) || value < 1) throw new RoomError(400, 'Tầng không hợp lệ.');
    filter.floor = value;
  }
  if (search !== undefined) {
    if (typeof search !== 'string') throw new RoomError(400, 'Từ khóa tìm kiếm không hợp lệ.');
    const literal = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (literal) {
      const text = new RegExp(literal, 'i');
      filter.$or = [{ roomNumber: text }, { description: text }, { amenities: text }];
    }
  }
  return filter;
}

async function listRooms(req, res) {
  try {
    const rooms = await Room.find({ ...VISIBLE_ROOM, ...readFilters(req.query) })
      .setOptions({ strictQuery: false })
      .sort({ floor: 1, roomNumber: 1, _id: 1 })
      .lean();
    const occupancy = await occupancyForRooms(rooms.map((room) => room._id));
    return res.json({
      success: true,
      message: 'Đã lấy danh sách phòng.',
      data: { rooms: rooms.map((room) => presentRoom(room, occupancy)) },
    });
  } catch (error) {
    return handleError(res, error, 'Không thể tải danh sách phòng.');
  }
}

async function getRoom(req, res) {
  try {
    const room = await Room.findOne({ _id: req.params.id, ...VISIBLE_ROOM })
      .setOptions({ strictQuery: false })
      .lean();
    if (!room) throw new RoomError(404, 'Không tìm thấy phòng.');
    const occupancy = await occupancyForRooms([room._id]);
    return res.json({
      success: true,
      message: 'Đã lấy thông tin phòng.',
      data: presentRoom(room, occupancy),
    });
  } catch (error) {
    return handleError(res, error, 'Không thể tải thông tin phòng.');
  }
}

async function createRoom(req, res) {
  const uploaded = [];
  try {
    const fields = readRoomFields(req.body ?? {}, true);
    await saveImages(req.files ?? [], uploaded);
    const room = await Room.create({ ...fields, images: uploaded.map((file) => `/uploads/${file}`) });
    return res.status(201).json({
      success: true,
      message: 'Đã thêm phòng.',
      data: presentRoom(room.toObject()),
    });
  } catch (error) {
    await cleanUploads(uploaded);
    return handleError(res, error, 'Không thể thêm phòng.');
  }
}

async function lockRoom(id, session) {
  // Cùng khóa phòng với các thao tác thay đổi hợp đồng hoặc thành viên.
  const room = await Room.findOneAndUpdate({ _id: id, ...VISIBLE_ROOM }, { $inc: { __v: 1 } }, {
    session, strictQuery: false, timestamps: false, returnDocument: 'after',
  }).lean();
  if (!room) throw new RoomError(404, 'Không tìm thấy phòng.');
  return room;
}

async function updateRoom(req, res) {
  const uploaded = [];
  try {
    const fields = readRoomFields(req.body ?? {}, false);
    await saveImages(req.files ?? [], uploaded);
    if (uploaded.length) fields.images = uploaded.map((file) => `/uploads/${file}`);
    if (!Object.keys(fields).length) throw new RoomError(400, 'Chưa có thông tin phòng cần cập nhật.');
    const data = await mongoose.connection.transaction(async (session) => {
      const room = await lockRoom(req.params.id, session);
      const occupancy = await occupancyForRooms([room._id], session);
      const key = String(room._id);
      const current = occupancy.get(key) ?? 0;
      if (fields.maxOccupants !== undefined && fields.maxOccupants < current) {
        throw new RoomError(400, `Phòng đang có ${current} người. Sức chứa mới không thể nhỏ hơn số này.`);
      }
      if (fields.status !== undefined && (fields.status === 'OCCUPIED') !== occupancy.has(key)) {
        const message = occupancy.has(key)
          ? 'Phòng còn hợp đồng đang hoạt động. Hãy thanh lý hợp đồng trước khi đổi trạng thái.'
          : 'Cần lập hợp đồng trước khi ghi nhận phòng đang thuê.';
        throw new RoomError(400, message);
      }

      const updated = await Room.findByIdAndUpdate(room._id, { $set: fields }, {
        session, runValidators: true, returnDocument: 'after',
      }).lean();
      return presentRoom(updated, occupancy);
    });
    return res.json({ success: true, message: 'Đã cập nhật phòng.', data });
  } catch (error) {
    await cleanUploads(uploaded);
    return handleError(res, error, 'Không thể cập nhật phòng.');
  }
}

async function deleteRoom(req, res) {
  try {
    const archived = await mongoose.connection.transaction(async (session) => {
      const room = await lockRoom(req.params.id, session);
      const key = { roomId: room._id };
      if (room.status === 'OCCUPIED' || await Contract.exists({ ...key, status: 'ACTIVE' }).session(session)) {
        throw new RoomError(400, 'Hãy thanh lý hợp đồng đang hoạt động trước khi xóa phòng.');
      }

      const references = [Contract, Invoice, UtilityReading, MaintenanceRequest];
      for (const Model of references) {
        if (!await Model.exists(key).session(session)) continue;
        // Giữ phòng cho dữ liệu lịch sử và ẩn khỏi các luồng quản lý, cho thuê.
        await Room.updateOne(
          { _id: room._id },
          { $set: { archivedAt: new Date(), status: 'MAINTENANCE' } },
          { session, strict: false, runValidators: true },
        );
        return true;
      }

      await Room.deleteOne({ _id: room._id }).session(session);
      return false;
    });
    return res.json({
      success: true,
      message: archived ? 'Đã xóa phòng khỏi danh sách và lưu lịch sử.' : 'Đã xóa phòng.',
      data: { _id: req.params.id, archived },
    });
  } catch (error) {
    return handleError(res, error, 'Không thể xóa phòng.');
  }
}

module.exports = { listRooms, getRoom, createRoom, updateRoom, deleteRoom };
