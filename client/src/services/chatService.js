import { io } from 'socket.io-client';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// The socket server lives on the same host as the API, without the /api path.
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

let socket = null;
let socketToken = null;

// One shared connection per logged-in user; reconnects if the token changes.
export function getChatSocket() {
  const token = localStorage.getItem('squadup_token');
  if (!token) return null;

  if (socket && socketToken === token) return socket;

  if (socket) socket.disconnect();

  socketToken = token;
  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });

  return socket;
}

export function disconnectChatSocket() {
  if (socket) socket.disconnect();
  socket = null;
  socketToken = null;
}

function emitWithAck(event, payload, timeoutMs = 10000) {
  const activeSocket = getChatSocket();

  if (!activeSocket) {
    return Promise.resolve({ ok: false, message: 'Please log in again.' });
  }

  return new Promise((resolve) => {
    activeSocket
      .timeout(timeoutMs)
      .emit(event, payload, (error, response) => {
        if (error) {
          resolve({ ok: false, message: 'Server did not respond. Check your connection.' });
        } else {
          resolve(response || { ok: false, message: 'No response from server.' });
        }
      });
  });
}

export function joinChatRoom(roomType, roomId) {
  return emitWithAck('chat:join', { roomType, roomId });
}

export function leaveChatRoom(roomType, roomId) {
  if (socket) socket.emit('chat:leave', { roomType, roomId });
}

export function sendChatMessage(roomType, roomId, text) {
  return emitWithAck('chat:send', { roomType, roomId, text });
}

export async function fetchChatMessages(roomType, roomId, before = null) {
  const token = localStorage.getItem('squadup_token');
  const query = new URLSearchParams({ limit: '30' });
  if (before) query.set('before', before);

  const response = await fetch(
    `${API_BASE_URL}/chat/${roomType}/${roomId}/messages?${query}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Could not load chat messages.');
  }

  return data;
}
