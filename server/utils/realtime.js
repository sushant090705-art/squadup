// Holds the Socket.IO server so controllers can push events to users
// without importing socket.js (which would create a require cycle).
let io = null;

function setIO(server) {
  io = server;
}

function userRoom(userId) {
  return `user:${userId}`;
}

function emitToUsers(userIds, event, payload) {
  if (!io) return;
  const rooms = [...new Set((userIds || []).map((id) => userRoom(String(id))))];
  if (rooms.length) io.to(rooms).emit(event, payload);
}

// Drop every open socket of a user (used when an admin bans them).
function disconnectUser(userId) {
  if (io) io.in(userRoom(String(userId))).disconnectSockets(true);
}

// Tell a room that a message was removed so open chats drop it.
function emitToRoom(room, event, payload) {
  if (io) io.to(room).emit(event, payload);
}

module.exports = { setIO, userRoom, emitToUsers, disconnectUser, emitToRoom };
