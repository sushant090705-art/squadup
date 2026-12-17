const express = require('express');
const router = express.Router();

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
  getMyRegistrations
} = require('../controllers/scrimRegistrationController');

const { getLeaderboard, saveResults } = require('../controllers/scrimResultsController');

const protect = require('../middleware/auth');

// Public routes
router.get('/', getAllScrims);

// Must stay above '/:id'
router.get('/my/registrations', protect, getMyRegistrations);
router.get('/:id', getScrimById);

// Private routes
router.post('/', protect, createScrim);

// Creator only: edit, mark completed/cancelled, delete
router.patch('/:id', protect, updateScrim);
router.patch('/:id/status', protect, updateScrimStatus);
router.delete('/:id', protect, deleteScrim);

// Registrations
router.post('/:id/register', protect, registerForScrim);

// Results: creator saves, everyone can read the leaderboard
router.put('/:id/results', protect, saveResults);
router.get('/:id/leaderboard', getLeaderboard);

// Creator sees all registrations, other users only their own
router.get('/:id/registrations', protect, getScrimRegistrations);

// Creator: check in / reject a registration
router.patch('/:id/registrations/:registrationId', protect, reviewRegistration);

// Registered player or creator: cancel a registration
router.delete(
  '/:id/registrations/:registrationId',
  protect,
  cancelRegistration
);

module.exports = router;