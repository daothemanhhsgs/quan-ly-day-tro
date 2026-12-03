const mongoose = require('mongoose');
require('../models/User');

const MaintenanceRequest = require('../models/MaintenanceRequest');
const { findActiveContract } = require('./tenantPortalController');

const apiStatusToModelStatus = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  DONE: 'RESOLVED',
};

const nextAllowedStatus = {
  PENDING: 'IN_PROGRESS',
  IN_PROGRESS: 'RESOLVED',
  RESOLVED: null,
};

const modelStatusToApiStatus = (request) => {
  const data = request.toObject ? request.toObject() : request;
  if (data.status === 'RESOLVED') {
    data.status = 'DONE';
  }
  return data;
};

const findActiveTenantContract = async (req, res, next) => {
  try {
    const contract = await findActiveContract(req.user.userId);
    if (!contract) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ khách đang có hợp đồng thuê hiệu lực mới được gửi yêu cầu sửa chữa.',
      });
    }

    req.activeContract = contract;
    return next();
  } catch (error) {
    return next(error);
  }
};

const getMaintenanceRequests = async (req, res, next) => {
  try {
    const { status } = req.query;
    let query = {};

    if (status) {
      if (
        !Object.prototype.hasOwnProperty.call(apiStatusToModelStatus, status)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Trạng thái yêu cầu sửa chữa không hợp lệ.',
        });
      }
      query.status = apiStatusToModelStatus[status];
    }

    if (req.user.role === 'TENANT') {
      const activeContract = await findActiveContract(req.user.userId);
      if (!activeContract) {
        return res.status(200).json({
          success: true,
          message: 'Khách thuê hiện không thuộc hợp đồng nào đang hiệu lực.',
          data: [],
        });
      }
      query.roomId = activeContract.roomId;
    }

    const requests = await MaintenanceRequest.find(query)
      .populate('roomId', 'roomNumber floor')
      .populate('tenantId', 'fullName phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách yêu cầu sửa chữa thành công.',
      data: requests.map(modelStatusToApiStatus),
    });
  } catch (error) {
    return next(error);
  }
};

const createMaintenanceRequest = async (req, res, next) => {
  try {
    const { title, description } = req.body;
    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập tiêu đề và mô tả sự cố.',
      });
    }

    const request = await MaintenanceRequest.create({
      roomId: req.activeContract.roomId,
      tenantId: req.user.userId,
      title,
      description,
      images: (req.files || []).map((file) => `/uploads/${file.filename}`),
      status: 'PENDING',
    });

    const populatedRequest = await MaintenanceRequest.findById(request._id)
      .populate('roomId', 'roomNumber floor')
      .populate('tenantId', 'fullName phone');

    return res.status(201).json({
      success: true,
      message: 'Gửi yêu cầu sửa chữa thành công.',
      data: modelStatusToApiStatus(populatedRequest),
    });
  } catch (error) {
    return next(error);
  }
};

const updateMaintenanceStatus = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Định dạng mã yêu cầu sửa chữa không hợp lệ.',
      });
    }

    const { status, adminNote } = req.body;
    if (!Object.prototype.hasOwnProperty.call(apiStatusToModelStatus, status)) {
      return res.status(400).json({
        success: false,
        message: 'Trạng thái yêu cầu sửa chữa không hợp lệ.',
      });
    }

    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy yêu cầu sửa chữa.',
      });
    }

    const nextStatus = apiStatusToModelStatus[status];
    if (
      request.status !== nextStatus &&
      nextAllowedStatus[request.status] !== nextStatus
    ) {
      return res.status(400).json({
        success: false,
        message: 'Trạng thái chỉ được chuyển lần lượt từ chờ xử lý đến đang xử lý rồi hoàn tất.',
      });
    }

    const update = { status: nextStatus };
    if (adminNote !== undefined) {
      if (typeof adminNote !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Ghi chú phản hồi phải là chuỗi ký tự.',
        });
      }
      update.adminNote = adminNote;
    }

    request.set(update);
    await request.save();
    await request.populate('roomId', 'roomNumber floor');
    await request.populate('tenantId', 'fullName phone');

    return res.status(200).json({
      success: true,
      message: 'Cập nhật trạng thái yêu cầu thành công.',
      data: modelStatusToApiStatus(request),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  findActiveTenantContract,
  getMaintenanceRequests,
  createMaintenanceRequest,
  updateMaintenanceStatus,
};
