
const express = require('express');
const router = express.Router();

const rateLimit = require('express-rate-limit');

const protect = require('../middleware/auth');
const { resultScreenshots } = require('../middleware/upload');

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
  extractResultsFromScreenshots
} = require('../controllers/resultExtractionController');

// Reading screenshots calls a paid AI API, so keep it modest.
const extractLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many screenshot uploads. Please wait a few minutes.' }
});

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

// Host uploads result screenshots; values are read automatically
router.post(
  '/:id/results/extract',
  protect,
  extractLimiter,
  resultScreenshots,
  extractResultsFromScreenshots
);

module.exports = router;
