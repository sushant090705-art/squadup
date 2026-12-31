const express = require('express');

const protect = require('../middleware/auth');
const { getMessages } = require('../controllers/chatController');

const router = express.Router();

// Chat history; new messages are sent over the Socket.IO connection.
router.get('/:roomType/:roomId/messages', protect, getMessages);

module.exports = router;
