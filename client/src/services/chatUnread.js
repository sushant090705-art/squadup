import { useSyncExternalStore } from 'react';

import { getChatSocket } from './chatService';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// Unread chat counts keyed "SQUAD:<id>" / "SCRIM:<id>", shared by the
// sidebar badges and the chat panels.
let counts = {};
let activeRooms = new Set();
let started = false;
const listeners = new Set();

const keyOf = (roomType, roomId) => `${roomType}:${roomId}`;

function emit() {
  counts = { ...counts };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function myId() {
  try {
    const me = JSON.parse(localStorage.getItem('squadup_user') || '{}');
    return String(me._id || me.id || '');
  } catch {
    return '';
  }
}

export async function refreshUnread() {
  const token = localStorage.getItem('squadup_token');
  if (!token) return;
  try {
    const response = await fetch(`${API_BASE_URL}/chat/unread`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (!response.ok) return;
    const next = {};
    (data.rooms || []).forEach((room) => {
      const key = keyOf(room.roomType, room.roomId);
      next[key] = activeRooms.has(key) ? 0 : room.unread;
    });
    counts = next;
    emit();
  } catch {
    // Badges are best-effort.
  }
}

// Start listening for new messages once per page load.
export function startUnreadTracking() {
  if (started) return;
  const socket = getChatSocket();
  if (!socket) return;
  started = true;

  socket.on('chat:activity', ({ roomType, roomId, senderId }) => {
    const key = keyOf(roomType, roomId);
    if (String(senderId) === myId() || activeRooms.has(key)) return;
    counts[key] = (counts[key] || 0) + 1;
    emit();
  });
  socket.io.on('reconnect', refreshUnread);
  refreshUnread();
}

export function stopUnreadTracking() {
  started = false;
  counts = {};
  activeRooms = new Set();
  emit();
}

export async function markRoomRead(roomType, roomId) {
  const key = keyOf(roomType, roomId);
  if (counts[key]) {
    counts[key] = 0;
    emit();
  }
  const token = localStorage.getItem('squadup_token');
  if (!token) return;
  fetch(`${API_BASE_URL}/chat/${roomType}/${roomId}/read`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

// An open chat panel counts as read while it stays open.
export function setRoomActive(roomType, roomId, active) {
  const key = keyOf(roomType, roomId);
  if (active) activeRooms.add(key);
  else activeRooms.delete(key);
}

export function useUnreadCount(roomType, roomId) {
  return useSyncExternalStore(subscribe, () => counts[keyOf(roomType, roomId)] || 0);
}

export function useUnreadTotal(roomType) {
  return useSyncExternalStore(subscribe, () =>
    Object.entries(counts).reduce(
      (sum, [key, value]) => (key.startsWith(`${roomType}:`) ? sum + value : sum),
      0
    )
  );
}
