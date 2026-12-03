const express = require('express');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');
const {
  listContracts,
  getContract,
  createContract,
  listMembers,
  addMember,
  leaveMember,
  changeRepresentative,
  terminateContract,
} = require('../controllers/contractController');

const router = express.Router();

router.use(verifyToken, authorizeRoles('ADMIN'));
router.param('id', validateObjectId());
router.param('userId', validateObjectId('userId'));
router.get('/', listContracts);
router.get('/:id', getContract);
router.post('/', createContract);
router.get('/:id/members', listMembers);
router.post('/:id/members', addMember);
router.put('/:id/members/:userId/leave', leaveMember);
router.put('/:id/change-representative', changeRepresentative);
router.put('/:id/terminate', terminateContract);

module.exports = router;
