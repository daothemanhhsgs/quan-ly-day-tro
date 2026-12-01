const express = require('express');
const {
  verifyToken,
  authorizeRoles,
} = require('../middleware/authMiddleware');
const {
  getMyRoom,
  getMyInvoices,
} = require('../controllers/tenantPortalController');

const router = express.Router();

router.use(verifyToken, authorizeRoles('TENANT'));
router.get('/my-room', getMyRoom);
router.get('/my-invoices', getMyInvoices);

module.exports = router;
