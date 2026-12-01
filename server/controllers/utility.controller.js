const mongoose = require('mongoose');
const Contract = require('../models/Contract');
const Invoice = require('../models/Invoice');
const Room = require('../models/Room');
const UtilityReading = require('../models/UtilityReading');

const INVALID_PERIOD = 'Tháng phải từ 1 đến 12 và năm phải là số nguyên từ 2020 trở đi.';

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
      !Number.isSafeInteger(year) || year < 2020) {
    return null;
  }
  return { month, year };
}

function isValidReading(value) {
  return Number.isFinite(value) && value >= 0;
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

// Map the model's stored electric fields to the names in the API contract.
function formatReading(reading) {
  const { oldElectric, newElectric, ...fields } = reading;
  return { ...fields, oldElectricity: oldElectric, newElectricity: newElectric, isRecorded: true };
}

async function listReadings(req, res) {
  const period = readPeriod(req.query);
  if (!period) {
    return sendError(res, 400, INVALID_PERIOD);
  }

  try {
    const activeRoomIds = await Contract.distinct('roomId', { status: 'ACTIVE' });
    const [rooms, currentReadings] = await Promise.all([
      Room.find({ _id: { $in: activeRoomIds } })
        .select('roomNumber')
        .sort({ roomNumber: 1 })
        .lean(),
      UtilityReading.find({ roomId: { $in: activeRoomIds }, ...period }).lean(),
    ]);
    const readingByRoom = new Map(
      currentReadings.map((reading) => [String(reading.roomId), reading]),
    );

    const readings = await Promise.all(rooms.map(async ({ _id: roomId, roomNumber }) => {
      const current = readingByRoom.get(String(roomId));
      if (current) {
        return { ...formatReading(current), roomNumber };
      }

      const previous = await findPreviousReading(roomId, period);
      return {
        roomId,
        roomNumber,
        ...period,
        oldElectricity: previous?.newElectric ?? 0,
        newElectricity: null,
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
  const { roomId, newElectricity, newWater } = body;
  const period = readPeriod(body);

  if (typeof roomId !== 'string' || !mongoose.isObjectIdOrHexString(roomId)) {
    return sendError(res, 400, 'Mã phòng không hợp lệ.');
  }
  if (!period) {
    return sendError(res, 400, INVALID_PERIOD);
  }
  if (!isValidReading(newElectricity) || !isValidReading(newWater)) {
    return sendError(res, 400, 'Chỉ số điện và nước mới phải là số không âm.');
  }

  try {
    const key = { roomId, ...period };
    if (!await Room.exists({ _id: roomId })) {
      return sendError(res, 404, 'Không tìm thấy phòng.');
    }

    const [current, previous] = await Promise.all([
      UtilityReading.findOne(key).select('oldElectric oldWater').lean(),
      findPreviousReading(roomId, period),
    ]);

    let oldElectricity = current?.oldElectric ?? previous?.newElectric ?? 0;
    let oldWater = current?.oldWater ?? previous?.newWater ?? 0;
    if (!previous) {
      if (body.oldElectricity !== undefined) {
        oldElectricity = body.oldElectricity;
      }
      if (body.oldWater !== undefined) {
        oldWater = body.oldWater;
      }
    }

    if (!isValidReading(oldElectricity) || !isValidReading(oldWater)) {
      return sendError(res, 400, 'Chỉ số điện và nước cũ phải là số không âm.');
    }
    if (newElectricity < oldElectricity || newWater < oldWater) {
      return sendError(res, 400, 'Chỉ số điện và nước mới không được nhỏ hơn chỉ số cũ.');
    }

    if (await Invoice.exists({ ...key, status: 'PAID' })) {
      return sendError(res, 400, 'Hóa đơn tháng này đã thanh toán nên không thể sửa chỉ số.');
    }

    const reading = await UtilityReading.findOneAndUpdate(
      key,
      {
        $set: {
          oldElectric: oldElectricity,
          newElectric: newElectricity,
          oldWater,
          newWater,
          recordedBy: req.user.userId,
          recordedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true },
    ).lean();

    return res.json({
      success: true,
      message: 'Đã lưu chỉ số điện nước.',
      data: formatReading(reading),
    });
  } catch (error) {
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
