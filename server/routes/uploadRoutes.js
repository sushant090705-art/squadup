const express = require('express');

const protect = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');
const {
  uploadAvatar,
  removeAvatar,
  uploadSquadLogo,
  removeSquadLogo
} = require('../controllers/uploadController');

const router = express.Router();

// Profile photo of the logged-in user
router.post('/avatar', protect, singleImage, uploadAvatar);
router.delete('/avatar', protect, removeAvatar);

// Squad logo (owner only)
router.post('/squads/:id/logo', protect, singleImage, uploadSquadLogo);
router.delete('/squads/:id/logo', protect, removeSquadLogo);

module.exports = router;
