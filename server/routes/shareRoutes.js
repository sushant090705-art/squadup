const express = require('express');

const {
  scrimSharePage,
  scrimShareImage,
  scrimInvitePage,
  scrimInviteImage,
  playSharePage,
  playShareImage
} = require('../controllers/shareController');

const router = express.Router();

// Public link-preview pages (served outside /api so links stay short).
router.get('/scrims/:id', scrimSharePage);
router.get('/scrims/:id/image.png', scrimShareImage);
router.get('/scrims/:id/invite', scrimInvitePage);
router.get('/scrims/:id/invite.png', scrimInviteImage);
router.get('/play/:id', playSharePage);
router.get('/play/:id/image.png', playShareImage);

module.exports = router;
