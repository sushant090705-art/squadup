const express = require('express');

const protect = require('../middleware/auth');
const { createReport, listBlocked, blockUser, unblockUser } = require('../controllers/safetyController');

const router = express.Router();

router.post('/reports', protect, createReport);
router.get('/blocks', protect, listBlocked);
router.post('/blocks/:userId', protect, blockUser);
router.delete('/blocks/:userId', protect, unblockUser);

module.exports = router;
