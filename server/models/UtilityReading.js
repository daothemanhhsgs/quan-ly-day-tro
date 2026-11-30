const mongoose = require('mongoose');

const utilityReadingSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Phòng là bắt buộc'],
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2020,
    },
    oldElectric: {
      type: Number,
      required: true,
      min: 0,
    },
    newElectric: {
      type: Number,
      required: true,
      min: 0,
    },
    oldWater: {
      type: Number,
      required: true,
      min: 0,
    },
    newWater: {
      type: Number,
      required: true,
      min: 0,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    recordedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Chặn chốt trùng điện nước cho cùng 1 phòng trong cùng 1 tháng (bắt lỗi error.code === 11000)
utilityReadingSchema.index({ roomId: 1, month: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('UtilityReading', utilityReadingSchema);
