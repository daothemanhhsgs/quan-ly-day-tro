const express = require('express');
const {
  verifyToken,
  authorizeRoles,
} = require('../middleware/authMiddleware');
const {
  getSummary,
  getRevenueChart,
} = require('../controllers/dashboardController');

const router = express.Router();

router.use(verifyToken, authorizeRoles('ADMIN'));
router.get('/summary', getSummary);
router.get('/revenue-chart', getRevenueChart);

module.exports = router;
