const express = require('express');

const protect = require('../middleware/auth');
const { getMessages, getUnreadCounts, markRoomRead } = require('../controllers/chatController');

const router = express.Router();

// Chat history; new messages are sent over the Socket.IO connection.
router.get('/unread', protect, getUnreadCounts);
router.get('/:roomType/:roomId/messages', protect, getMessages);
router.post('/:roomType/:roomId/read', protect, markRoomRead);

module.exports = router;
