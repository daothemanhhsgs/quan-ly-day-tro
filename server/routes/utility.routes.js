const express = require('express');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');
const { listReadings, saveReading } = require('../controllers/utility.controller');

const router = express.Router();

router.use(verifyToken, authorizeRoles('ADMIN'));
router.get('/', listReadings);
router.post('/', saveReading);

module.exports = router;
