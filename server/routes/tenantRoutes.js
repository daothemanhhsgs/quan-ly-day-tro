const express = require('express');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');
const {
  listTenants,
  createTenant,
  updateTenant,
  resetTenantPassword,
  deleteTenant,
} = require('../controllers/tenantController');

const router = express.Router();
router.use(verifyToken, authorizeRoles('ADMIN'));
router.param('id', validateObjectId());
router.get('/', listTenants);
router.post('/', createTenant);
router.put('/:id', updateTenant);
router.put('/:id/reset-password', resetTenantPassword);
router.delete('/:id', deleteTenant);

module.exports = router;
