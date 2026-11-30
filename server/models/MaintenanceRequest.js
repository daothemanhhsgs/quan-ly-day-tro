const mongoose = require('mongoose');

const maintenanceRequestSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Phòng là bắt buộc'],
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Khách thuê gửi yêu cầu là bắt buộc'],
    },
    title: {
      type: String,
      required: [true, 'Tiêu đề sự cố là bắt buộc'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Mô tả chi tiết sự cố là bắt buộc'],
      trim: true,
    },
    images: {
      type: [String],
      default: [],
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['PENDING', 'IN_PROGRESS', 'RESOLVED'],
      default: 'PENDING',
    },
    adminNote: {
      type: String,
      default: '',
      trim: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('MaintenanceRequest', maintenanceRequestSchema);
