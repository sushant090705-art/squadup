const mongoose = require('mongoose');

const Squad = require('../models/Squad');
const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const { CHAT_ROOM_TYPES } = require('../models/ChatMessage');

// Registrations whose players may use the scrim lobby chat.
const SCRIM_CHAT_STATUSES = ['PENDING', 'CONFIRMED', 'WAITLISTED'];

function normalizeRoom(roomType, roomId) {
  const type = String(roomType || '').toUpperCase();

  if (!CHAT_ROOM_TYPES.includes(type)) return null;
  if (!mongoose.isValidObjectId(roomId)) return null;

  return { roomType: type, roomId: String(roomId) };
}

function roomKey(room) {
  return `${room.roomType}:${room.roomId}`;
}

// Squad chat: squad members only.
// Scrim chat: the host plus players of an active registration.
async function canAccessRoom(userId, room) {
  if (!userId || !room) return false;

  if (room.roomType === 'SQUAD') {
    return Boolean(
      await Squad.exists({ _id: room.roomId, members: userId })
    );
  }

  if (room.roomType === 'SCRIM') {
    if (await Scrim.exists({ _id: room.roomId, createdBy: userId })) {
      return true;
    }

    return Boolean(
      await ScrimRegistration.exists({
        scrim: room.roomId,
        players: userId,
        status: { $in: SCRIM_CHAT_STATUSES }
      })
    );
  }

  return false;
}

function serializeMessage(message) {
  const sender = message.sender && typeof message.sender === 'object'
    ? message.sender
    : null;

  return {
    _id: message._id,
    roomType: message.roomType,
    roomId: message.roomId,
    text: message.text,
    createdAt: message.createdAt,
    sender: {
      _id: sender?._id || message.sender,
      username: sender?.username || 'Player',
      avatarUrl: sender?.avatar?.url || null
    }
  };
}

module.exports = {
  normalizeRoom,
  roomKey,
  canAccessRoom,
  serializeMessage
};
