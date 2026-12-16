
const express = require('express');

const {
  createProfile,
  getMyProfile,
  updateProfile,
  getAllPlayers
} = require('../controllers/playerProfileController');

const protect = require('../middleware/auth');

const router = express.Router();

// Get all public player profiles
router.get('/', getAllPlayers);

// Create player profile
router.post('/', protect, createProfile);

// Get logged-in user's profile
router.get('/me', protect, getMyProfile);

// Update logged-in user's profile
router.put('/', protect, updateProfile);

module.exports = router;
