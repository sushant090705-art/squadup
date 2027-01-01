const mongoose = require('mongoose');

const Squad = require('../models/Squad');
const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const PlayLobby = require('../models/PlayLobby');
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
// Play chat: the host and players of a TDM/WOW lobby still running.
async function canAccessRoom(userId, room) {
  if (!userId || !room) return false;

  if (room.roomType === 'PLAY') {
    return Boolean(
      await PlayLobby.exists({
        _id: room.roomId,
        status: 'OPEN',
        expiresAt: { $gt: new Date() },
        $or: [{ host: userId }, { players: userId }]
      })
    );
  }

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

// Everyone who can read a room (used to push unread-count updates).
async function roomMemberIds(room) {
  if (room.roomType === 'SQUAD') {
    const squad = await Squad.findById(room.roomId).select('members').lean();
    return squad ? squad.members.map(String) : [];
  }

  if (room.roomType === 'PLAY') {
    const lobby = await PlayLobby.findById(room.roomId).select('host players').lean();
    return lobby ? [...new Set([String(lobby.host), ...lobby.players.map(String)])] : [];
  }

  const [scrim, registrations] = await Promise.all([
    Scrim.findById(room.roomId).select('createdBy').lean(),
    ScrimRegistration.find({
      scrim: room.roomId,
      status: { $in: SCRIM_CHAT_STATUSES }
    }).select('players').lean()
  ]);

  const ids = registrations.flatMap((registration) => registration.players.map(String));
  if (scrim) ids.push(String(scrim.createdBy));
  return [...new Set(ids)];
}

// Rooms a user can currently chat in. Scrim lobbies are listed only
// for scrims that started less than a week ago or are still ahead.
async function userRooms(userId) {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [squads, hostedScrims, registrations, playLobbies] = await Promise.all([
    Squad.find({ members: userId }).select('_id').lean(),
    Scrim.find({ createdBy: userId, startsAt: { $gte: since } }).select('_id').lean(),
    ScrimRegistration.find({
      players: userId,
      status: { $in: SCRIM_CHAT_STATUSES }
    }).select('scrim').populate({ path: 'scrim', select: '_id startsAt' }).lean(),
    PlayLobby.find({
      status: 'OPEN',
      expiresAt: { $gt: new Date() },
      $or: [{ host: userId }, { players: userId }]
    }).select('_id').lean()
  ]);

  const scrimIds = new Set(hostedScrims.map((scrim) => String(scrim._id)));
  registrations.forEach((registration) => {
    if (registration.scrim && new Date(registration.scrim.startsAt) >= since) {
      scrimIds.add(String(registration.scrim._id));
    }
  });

  return [
    ...squads.map((squad) => ({ roomType: 'SQUAD', roomId: String(squad._id) })),
    ...[...scrimIds].map((roomId) => ({ roomType: 'SCRIM', roomId })),
    ...playLobbies.map((lobby) => ({ roomType: 'PLAY', roomId: String(lobby._id) }))
  ];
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
  roomMemberIds,
  userRooms,
  serializeMessage
};
