const express = require('express');
const {
  getAvailableRooms,
  getPublicRoomDetail,
} = require('../controllers/publicController');

const router = express.Router();

// Các route công khai dành cho GUEST -> KHÔNG gắn verifyToken
router.get('/rooms', getAvailableRooms);
router.get('/rooms/:id', getPublicRoomDetail);

module.exports = router;