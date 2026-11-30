const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, 'Số phòng là bắt buộc'],
      unique: true,
      trim: true,
    },
    floor: {
      type: Number,
      required: [true, 'Tầng là bắt buộc'],
      min: 1,
    },
    area: {
      type: Number,
      required: [true, 'Diện tích (m2) là bắt buộc'],
      min: 5,
    },
    monthlyRent: {
      type: Number,
      required: [true, 'Giá thuê hàng tháng là bắt buộc'],
      min: 0,
    },
    maxOccupants: {
      type: Number,
      required: true,
      default: 2,
      min: 1,
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'OCCUPIED', 'MAINTENANCE'],
      default: 'AVAILABLE',
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    amenities: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Room', roomSchema);
