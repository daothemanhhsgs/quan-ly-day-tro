const mongoose = require('mongoose');
const Room = require('../models/Room');
const pricing = require('../config/pricing');

// [F03] GET /api/public/rooms?minPrice=...&maxPrice=...&floor=...
const getAvailableRooms = async (req, res, next) => {
  try {
    const { minPrice, maxPrice, floor } = req.query;

    // Bắt buộc chỉ hiển thị phòng đang trống (AVAILABLE)
    const filter = { status: 'AVAILABLE' };

    // Lọc theo tầng nếu người dùng chọn
    if (floor !== undefined && floor !== '') {
      const floorNum = Number(floor);
      if (Number.isNaN(floorNum)) {
        return res.status(400).json({
          success: false,
          message: 'Số tầng lọc không hợp lệ.',
        });
      }
      filter.floor = floorNum;
    }

    // Lọc theo khoảng giá thuê
    if ((minPrice !== undefined && minPrice !== '') || (maxPrice !== undefined && maxPrice !== '')) {
      const rentRange = {};

      if (minPrice !== undefined && minPrice !== '') {
        const min = Number(minPrice);
        if (!Number.isFinite(min) || min < 0) {
          return res.status(400).json({
            success: false,
            message: 'Giá tối thiểu không hợp lệ.',
          });
        }
        rentRange.$gte = min;
      }

      if (maxPrice !== undefined && maxPrice !== '') {
        const max = Number(maxPrice);
        if (!Number.isFinite(max) || max < 0) {
          return res.status(400).json({
            success: false,
            message: 'Giá tối đa không hợp lệ.',
          });
        }
        rentRange.$lte = max;
      }

      if (
        rentRange.$gte !== undefined &&
        rentRange.$lte !== undefined &&
        rentRange.$gte > rentRange.$lte
      ) {
        return res.status(400).json({
          success: false,
          message: 'Giá tối thiểu không được lớn hơn giá tối đa.',
        });
      }

      filter.monthlyRent = rentRange;
    }

    const rooms = await Room.find(filter).sort({ floor: 1, roomNumber: 1 });

    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách phòng trống thành công.',
      data: rooms,
    });
  } catch (error) {
    next(error);
  }
};

// [F03] GET /api/public/rooms/:id
const getPublicRoomDetail = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Kiểm tra định dạng ObjectId trước khi truy vấn (bắt buộc theo AI_RULES)
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Mã phòng không hợp lệ.',
      });
    }

    const room = await Room.findOne({ _id: id, status: 'AVAILABLE' });
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy phòng trống tương ứng.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Lấy thông tin chi tiết phòng thành công.',
      data: {
        room,
        pricing,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAvailableRooms, getPublicRoomDetail };
