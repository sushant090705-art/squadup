const express = require('express');

const { scrimSharePage, scrimShareImage } = require('../controllers/shareController');

const router = express.Router();

// Public link-preview pages (served outside /api so links stay short).
router.get('/scrims/:id', scrimSharePage);
router.get('/scrims/:id/image.png', scrimShareImage);

module.exports = router;
