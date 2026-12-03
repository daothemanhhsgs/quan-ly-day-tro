const express = require('express');
const multer = require('multer');
const path = require('path');
const {
  verifyToken,
  authorizeRoles,
} = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');
const {
  findActiveTenantContract,
  getMaintenanceRequests,
  createMaintenanceRequest,
  updateMaintenanceStatus,
} = require('../controllers/maintenanceController');

const storage = multer.diskStorage({
  destination: path.join(__dirname, '..', 'uploads'),
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(
      null,
      `${Date.now()}-${Math.random().toString(16).slice(2)}${extension}`
    );
  },
});

const upload = multer({
  storage,
  limits: { files: 3, fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!file.mimetype.startsWith('image/')) {
      const error = new Error('Tệp tải lên phải là hình ảnh.');
      error.statusCode = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

const handleImageUpload = (req, res, next) => {
  upload.array('images', 3)(req, res, (error) => {
    if (error) {
      error.statusCode = 400;
      if (error.code === 'LIMIT_FILE_SIZE') {
        error.message = 'Mỗi ảnh tải lên không được vượt quá 5 MB.';
      } else if (error.code === 'LIMIT_FILE_COUNT') {
        error.message = 'Chỉ được tải lên tối đa 3 ảnh.';
      } else if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        error.message = 'Chỉ được tải lên tối đa 3 ảnh trong trường images.';
      }
      return next(error);
    }
    return next();
  });
};

const router = express.Router();

router.get('/', verifyToken, getMaintenanceRequests);
router.post(
  '/',
  verifyToken,
  authorizeRoles('TENANT'),
  findActiveTenantContract,
  handleImageUpload,
  createMaintenanceRequest
);
router.put(
  '/:id/status',
  verifyToken,
  authorizeRoles('ADMIN'),
  validateObjectId(),
  updateMaintenanceStatus
);

module.exports = router;
