const express = require('express');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');
const {
  listInvoices,
  getInvoice,
  generateInvoices,
  payInvoice,
  deleteInvoice,
  emailInvoice,
} = require('../controllers/invoiceController');

const router = express.Router();

router.use(verifyToken, authorizeRoles('ADMIN'));
router.param('id', validateObjectId());
router.get('/', listInvoices);
router.post('/generate', generateInvoices);
router.get('/:id', getInvoice);
router.put('/:id/pay', payInvoice);
router.delete('/:id', deleteInvoice);
router.post('/:id/send-email', emailInvoice);

module.exports = router;
