const express = require('express');
const multer = require('multer');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');
const { listRooms, getRoom, createRoom, updateRoom, deleteRoom } = require('../controllers/roomController');

const router = express.Router();
const supportedImages = ['image/jpeg', 'image/png', 'image/webp'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 5, fileSize: 5 * 1024 * 1024, fields: 20, parts: 25, fieldSize: 64 * 1024 },
  fileFilter(req, file, done) {
    if (!supportedImages.includes(file.mimetype)) {
      return done(new Error('Ảnh phòng phải là JPG, PNG hoặc WebP.'));
    }
    return done(null, true);
  },
}).array('images', 5);

function uploadRoomImages(req, res, next) {
  return upload(req, res, (error) => {
    if (!error) return next();

    const message = error instanceof multer.MulterError
      ? 'Chỉ gửi tối đa 5 ảnh trong trường images, mỗi ảnh không quá 5 MB.'
      : error.message;
    return res.status(400).json({ success: false, message });
  });
}

router.use(verifyToken, authorizeRoles('ADMIN'));
router.param('id', validateObjectId());
router.get('/', listRooms);
router.get('/:id', getRoom);
router.post('/', uploadRoomImages, createRoom);
router.put('/:id', uploadRoomImages, updateRoom);
router.delete('/:id', deleteRoom);

module.exports = router;
