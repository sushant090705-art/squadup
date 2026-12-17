
const express = require('express');
const router = express.Router();

const protect = require('../middleware/auth');

const {
  createScrim,
  getAllScrims,
  getScrimById,
  updateScrim,
  updateScrimStatus,
  deleteScrim
} = require('../controllers/scrimController');

const {
  registerForScrim,
  cancelRegistration,
  getScrimRegistrations,
  reviewRegistration,
  getMyRegistrations,
  assignRegistrationSlot
} = require('../controllers/scrimRegistrationController');

const {
  getLeaderboard,
  saveResults
} = require('../controllers/scrimResultsController');

const {
  setRoomCredentials,
  getRoomCredentials
} = require('../controllers/scrimRoomController');

// Public scrim routes
router.get('/', getAllScrims);
router.get('/:id/leaderboard', getLeaderboard);
router.get('/:id', getScrimById);

// Authenticated scrim creation and editing
router.post('/', protect, createScrim);
router.patch('/:id', protect, updateScrim);
router.patch('/:id/status', protect, updateScrimStatus);
router.delete('/:id', protect, deleteScrim);

// BGMI room credentials
router.put('/:id/room-credentials', protect, setRoomCredentials);
router.get('/:id/room-credentials', protect, getRoomCredentials);

// My registrations
router.get('/my/registrations', protect, getMyRegistrations);

// Registration routes
router.post('/:id/register', protect, registerForScrim);
router.get('/:id/registrations', protect, getScrimRegistrations);

router.delete(
  '/:id/registrations/:registrationId',
  protect,
  cancelRegistration
);

// Host registration management
router.patch(
  '/:id/registrations/:registrationId',
  protect,
  reviewRegistration
);

// Host manual slot assignment
router.patch(
  '/:id/registrations/:registrationId/slot',
  protect,
  assignRegistrationSlot
);

// Host submits final match results
router.put('/:id/results', protect, saveResults);

module.exports = router;
