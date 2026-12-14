
const express = require('express');

const {
  createProfile,
  getMyProfile
} = require('../controllers/playerProfileController');

const protect = require('../middleware/auth');

const router = express.Router();

// Create player profile
router.post('/', protect, createProfile);

// Get logged-in user's profile
router.get('/me', protect, getMyProfile);

module.exports = router;
