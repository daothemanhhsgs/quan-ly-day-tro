const mongoose = require('mongoose');

const contractTenantSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isRepresentative: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'LEFT'],
      default: 'ACTIVE',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    leftAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const contractSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Phòng là bắt buộc'],
    },
    // Hỗ trợ nhiều khách ở chung 1 phòng (nhúng trực tiếp thay vì bảng phụ SQL)
    tenants: {
      type: [contractTenantSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Hợp đồng phải có ít nhất 1 khách thuê.',
      },
    },
    startDate: {
      type: Date,
      required: [true, 'Ngày bắt đầu hợp đồng là bắt buộc'],
    },
    endDate: {
      type: Date,
      required: [true, 'Ngày kết thúc hợp đồng là bắt buộc'],
    },
    deposit: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    monthlyRent: {
      type: Number,
      required: true,
      min: 0,
    },
    electricPrice: {
      type: Number,
      default: 3500,
      min: 0,
    },
    waterPrice: {
      type: Number,
      default: 25000,
      min: 0,
    },
    serviceFees: {
      wifi: { type: Number, default: 100000, min: 0 },
      trash: { type: Number, default: 30000, min: 0 },
      parking: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'ENDED'],
      default: 'ACTIVE',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index hỗ trợ TV4 truy vấn nhanh hợp đồng đang hiệu lực của khách thuê
contractSchema.index({ status: 1, 'tenants.userId': 1 });

module.exports = mongoose.model('Contract', contractSchema);
