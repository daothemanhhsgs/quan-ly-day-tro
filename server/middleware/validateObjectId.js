const mongoose = require('mongoose');

/**
 * Kiểm tra tham số :id (hoặc tên param bất kỳ) có phải ObjectId hợp lệ không
 * Tránh lỗi CastError làm crash server
 */
const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: `Định dạng ${paramName} không hợp lệ.`,
      });
    }
    next();
  };
};

module.exports = validateObjectId;
