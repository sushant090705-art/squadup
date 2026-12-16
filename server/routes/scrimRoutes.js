
const express = require('express');
const router = express.Router();

const {
  createScrim,
  getAllScrims,
  getScrimById,
  updateScrim
} = require('../controllers/scrimController');

const {
  registerForScrim,
  cancelRegistration
} = require('../controllers/scrimRegistrationController');

const protect = require('../middleware/auth');

// Public routes
router.get('/', getAllScrims);
router.get('/:id', getScrimById);

// Private routes
router.post('/', protect, createScrim);

// Update a scrim (creator only)
router.patch('/:id', protect, updateScrim);

// Register for a scrim
router.post('/:id/register', protect, registerForScrim);

// Cancel a registration
router.delete(
  '/:id/registrations/:registrationId',
  protect,
  cancelRegistration
);

module.exports = router;
