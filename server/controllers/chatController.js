const mongoose = require('mongoose');

const ChatMessage = require('../models/ChatMessage');
const {
  normalizeRoom,
  canAccessRoom,
  serializeMessage
} = require('../utils/chatAccess');

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

// GET /api/chat/:roomType/:roomId/messages?before=<messageId>&limit=30
// Returns messages oldest-first; pass the oldest id as `before` to load more.
async function getMessages(req, res, next) {
  try {
    const room = normalizeRoom(req.params.roomType, req.params.roomId);

    if (!room) {
      return res.status(400).json({ success: false, message: 'Invalid chat room.' });
    }

    if (!(await canAccessRoom(req.user._id, room))) {
      return res.status(403).json({
        success: false,
        message: 'You do not have access to this chat.'
      });
    }

    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1),
      MAX_LIMIT
    );

    const filter = { roomType: room.roomType, roomId: room.roomId };

    if (req.query.before) {
      if (!mongoose.isValidObjectId(req.query.before)) {
        return res.status(400).json({ success: false, message: 'Invalid cursor.' });
      }

      const cursor = await ChatMessage.findOne({
        _id: req.query.before,
        ...filter
      }).select('createdAt');

      if (cursor) {
        filter.$or = [
          { createdAt: { $lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }
        ];
      }
    }

    const messages = await ChatMessage.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .populate('sender', 'username avatar');

    const hasMore = messages.length > limit;
    const page = messages.slice(0, limit).reverse().map(serializeMessage);

    return res.status(200).json({ success: true, messages: page, hasMore });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getMessages };
