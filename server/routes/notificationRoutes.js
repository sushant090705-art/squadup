const express = require('express');

const protect = require('../middleware/auth');
const {
  listNotifications,
  markRead,
  markAllRead,
  pushConfig,
  subscribePush,
  unsubscribePush
} = require('../controllers/notificationController');

const router = express.Router();

router.get('/push/config', pushConfig);
router.post('/push/subscribe', protect, subscribePush);
router.post('/push/unsubscribe', protect, unsubscribePush);

router.get('/', protect, listNotifications);
router.patch('/read-all', protect, markAllRead);
router.patch('/:id/read', protect, markRead);

module.exports = router;
