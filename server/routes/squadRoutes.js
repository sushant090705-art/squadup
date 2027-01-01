
const express = require('express');

const {
  createSquad,
  updateSquad,
  getAllSquads,
  getMySquads,
  getSquadById,
  requestToJoinSquad,
  getSquadJoinRequests,
  reviewJoinRequest,
  cancelJoinRequest,
  removeSquadMember,
  leaveSquad,
  assignIGL,
  transferOwnership,
  deleteSquad,
  getInviteLink,
  getSquadByInvite,
  joinByInvite
} = require('../controllers/squadController');

const protect = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/', getAllSquads);

// Invite links (before /:id so "invite" is not read as an ID)
router.get('/invite/:code', getSquadByInvite);
router.post('/invite/:code/join', protect, joinByInvite);
router.post('/:id/invite', protect, getInviteLink);

// Protected squad routes
router.get('/my-squads', protect, getMySquads);
router.post('/', protect, createSquad);

// Squad edit route - only owner can edit
router.patch('/:id', protect, updateSquad);

// Delete squad - only owner can delete
router.delete('/:id', protect, deleteSquad);

// Member management routes
router.delete('/:id/members/:memberId', protect, removeSquadMember);
router.delete('/:id/leave', protect, leaveSquad);

// IGL management route
router.patch('/:id/igl', protect, assignIGL);
router.patch('/:id/owner', protect, transferOwnership);

// Join request routes
router.post('/:id/join-requests', protect, requestToJoinSquad);
router.get('/:id/join-requests', protect, getSquadJoinRequests);

router.patch(
  '/:id/join-requests/:requestId',
  protect,
  reviewJoinRequest
);

// Player cancels own pending request
router.delete(
  '/:id/join-requests/:requestId',
  protect,
  cancelJoinRequest
);

// Dynamic route must remain after specific routes
router.get('/:id', getSquadById);

// Export Express Router directly
module.exports = router;
