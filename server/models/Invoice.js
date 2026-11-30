const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema(
  {
    invoiceCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: true,
    },
    utilityReadingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UtilityReading',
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
    // Snapshot chi tiết chi phí tại thời điểm lập hóa đơn để không bị sai lệch nếu sau này đổi giá
    details: {
      roomRent: { type: Number, required: true, min: 0 },
      oldElectric: { type: Number, default: 0, min: 0 },
      newElectric: { type: Number, default: 0, min: 0 },
      electricUsed: { type: Number, default: 0, min: 0 },
      electricPrice: { type: Number, default: 0, min: 0 },
      electricAmount: { type: Number, default: 0, min: 0 },
      oldWater: { type: Number, default: 0, min: 0 },
      newWater: { type: Number, default: 0, min: 0 },
      waterUsed: { type: Number, default: 0, min: 0 },
      waterPrice: { type: Number, default: 0, min: 0 },
      waterAmount: { type: Number, default: 0, min: 0 },
      serviceFees: {
        wifi: { type: Number, default: 0, min: 0 },
        trash: { type: Number, default: 0, min: 0 },
        parking: { type: Number, default: 0, min: 0 },
        other: { type: Number, default: 0, min: 0 },
      },
      totalServiceFee: { type: Number, default: 0, min: 0 },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['UNPAID', 'PAID'],
      default: 'UNPAID',
    },
    dueDate: {
      type: Date,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    paymentMethod: {
      type: String,
      enum: ['BANK_TRANSFER', 'CASH', null],
      default: null,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Chặn tạo trùng hóa đơn cho cùng 1 phòng trong cùng 1 tháng (bắt lỗi error.code === 11000)
invoiceSchema.index({ roomId: 1, month: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('Invoice', invoiceSchema);
