const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const User = require('./models/User');
const ChatMessage = require('./models/ChatMessage');
const allowedOrigins = require('./config/allowedOrigins');
const { setIO, userRoom, emitToUsers } = require('./utils/realtime');
const {
  normalizeRoom,
  roomKey,
  canAccessRoom,
  roomMemberIds,
  serializeMessage
} = require('./utils/chatAccess');

const { CHAT_MESSAGE_MAX_LENGTH } = ChatMessage;

// Simple per-connection flood control.
const SEND_WINDOW_MS = 10 * 1000;
const SEND_LIMIT = 8;

function reply(ack, payload) {
  if (typeof ack === 'function') ack(payload);
}

function initChatSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins },
    maxHttpBufferSize: 16 * 1024
  });

  // Same JWT as the REST API, sent as `auth: { token }`.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required.'));

      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(payload.sub).select('username avatar isBanned');
      if (!user) return next(new Error('User account not found.'));
      if (user.isBanned) return next(new Error('Your account has been banned.'));

      socket.data.user = user;
      return next();
    } catch {
      return next(new Error('Invalid or expired token.'));
    }
  });

  setIO(io);

  io.on('connection', (socket) => {
    const user = socket.data.user;

    // Personal room for notifications and unread-chat updates.
    socket.join(userRoom(user._id));
    const sentAt = [];

    socket.on('chat:join', async (data, ack) => {
      try {
        const room = normalizeRoom(data?.roomType, data?.roomId);
        if (!room) return reply(ack, { ok: false, message: 'Invalid chat room.' });

        if (!(await canAccessRoom(user._id, room))) {
          return reply(ack, { ok: false, message: 'You do not have access to this chat.' });
        }

        await socket.join(roomKey(room));
        return reply(ack, { ok: true });
      } catch (error) {
        console.error('chat:join failed:', error.message);
        return reply(ack, { ok: false, message: 'Could not join chat.' });
      }
    });

    socket.on('chat:leave', async (data) => {
      const room = normalizeRoom(data?.roomType, data?.roomId);
      if (room) await socket.leave(roomKey(room));
    });

    socket.on('chat:send', async (data, ack) => {
      try {
        const room = normalizeRoom(data?.roomType, data?.roomId);
        if (!room) return reply(ack, { ok: false, message: 'Invalid chat room.' });

        const text = String(data?.text || '').trim();
        if (!text) return reply(ack, { ok: false, message: 'Message is empty.' });
        if (text.length > CHAT_MESSAGE_MAX_LENGTH) {
          return reply(ack, {
            ok: false,
            message: `Message is too long (max ${CHAT_MESSAGE_MAX_LENGTH} characters).`
          });
        }

        const now = Date.now();
        while (sentAt.length && now - sentAt[0] > SEND_WINDOW_MS) sentAt.shift();
        if (sentAt.length >= SEND_LIMIT) {
          return reply(ack, { ok: false, message: 'Slow down a little before sending more.' });
        }

        // Re-check on every send: the user may have left the squad or scrim.
        if (!(await canAccessRoom(user._id, room))) {
          await socket.leave(roomKey(room));
          return reply(ack, { ok: false, message: 'You do not have access to this chat.' });
        }

        sentAt.push(now);

        const message = await ChatMessage.create({
          roomType: room.roomType,
          roomId: room.roomId,
          sender: user._id,
          text
        });
        message.sender = user;

        const payload = serializeMessage(message);
        const key = roomKey(room);
        const memberIds = await roomMemberIds(room);
        const members = new Set(memberIds);

        // Send only to sockets whose user is still a member. Someone kicked
        // from a squad, removed from a scrim or out of a lobby is dropped
        // from the room here instead of reading along until they reconnect.
        const sockets = await io.in(key).fetchSockets();
        sockets.forEach((member) => {
          if (members.has(String(member.data.user?._id))) member.emit('chat:message', payload);
          else member.leave(key);
        });

        // Let every member's open tabs bump their unread badges.
        emitToUsers(memberIds, 'chat:activity', {
          roomType: room.roomType,
          roomId: room.roomId,
          senderId: String(user._id)
        });
        return reply(ack, { ok: true, message: payload });
      } catch (error) {
        console.error('chat:send failed:', error.message);
        return reply(ack, { ok: false, message: 'Message could not be sent.' });
      }
    });
  });

  return io;
}

module.exports = initChatSocket;
