require('../models/User');

const Contract = require('../models/Contract');
const Invoice = require('../models/Invoice');
const MaintenanceRequest = require('../models/MaintenanceRequest');
const Room = require('../models/Room');

const getSummary = async (req, res, next) => {
  try {
    const now = new Date();
    const expiringBefore = new Date(now);
    expiringBefore.setDate(expiringBefore.getDate() + 30);

    const [
      totalRooms,
      occupiedRooms,
      activeTenantCounts,
      currentMonthRevenue,
      unpaidTotal,
      pendingRequests,
      expiringContracts,
    ] = await Promise.all([
      Room.countDocuments(),
      Room.countDocuments({ status: 'OCCUPIED' }),
      Contract.aggregate([
        { $match: { status: 'ACTIVE' } },
        { $unwind: '$tenants' },
        { $match: { 'tenants.status': 'ACTIVE' } },
        { $count: 'count' },
      ]),
      Invoice.aggregate([
        {
          $match: {
            status: 'PAID',
            year: now.getFullYear(),
            month: now.getMonth() + 1,
          },
        },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]),
      Invoice.aggregate([
        { $match: { status: 'UNPAID' } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]),
      MaintenanceRequest.find({ status: 'PENDING' })
        .populate('roomId', 'roomNumber floor')
        .populate('tenantId', 'fullName phone')
        .sort({ createdAt: -1 }),
      Contract.find({
        status: 'ACTIVE',
        endDate: { $gte: now, $lte: expiringBefore },
      })
        .populate('roomId', 'roomNumber floor')
        .populate('tenants.userId', 'fullName phone')
        .sort({ endDate: 1 }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Lấy thống kê tổng quan thành công.',
      data: {
        totalRooms,
        occupiedRooms,
        occupancyRate: totalRooms
          ? Number(((occupiedRooms / totalRooms) * 100).toFixed(2))
          : 0,
        activeTenantCount: activeTenantCounts[0]?.count || 0,
        currentMonthRevenue: currentMonthRevenue[0]?.total || 0,
        unpaidTotal: unpaidTotal[0]?.total || 0,
        pendingRequests,
        expiringContracts,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getRevenueChart = async (req, res, next) => {
  try {
    const now = new Date();
    const months = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      months.push({
        year: date.getFullYear(),
        month: date.getMonth() + 1,
      });
    }

    const groupedRevenue = await Invoice.aggregate([
      {
        $match: {
          $or: months,
        },
      },
      {
        $group: {
          _id: { year: '$year', month: '$month' },
          paidRevenue: {
            $sum: {
              $cond: [{ $eq: ['$status', 'PAID'] }, '$totalAmount', 0],
            },
          },
          unpaidRevenue: {
            $sum: {
              $cond: [{ $eq: ['$status', 'UNPAID'] }, '$totalAmount', 0],
            },
          },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const revenueByMonth = new Map(
      groupedRevenue.map((item) => [
        `${item._id.year}-${item._id.month}`,
        item,
      ])
    );
    const data = months.map(({ year, month }) => {
      const revenue = revenueByMonth.get(`${year}-${month}`);
      return {
        year,
        month,
        paidRevenue: revenue ? revenue.paidRevenue : 0,
        unpaidRevenue: revenue ? revenue.unpaidRevenue : 0,
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Lấy biểu đồ doanh thu thành công.',
      data,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getSummary, getRevenueChart };
