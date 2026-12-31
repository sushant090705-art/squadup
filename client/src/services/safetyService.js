import { useSyncExternalStore } from 'react';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('squadup_token')}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed.');
  return data;
}

export const REPORT_REASONS = [
  { value: 'SPAM', label: 'Spam' },
  { value: 'ABUSE', label: 'Abuse or harassment' },
  { value: 'CHEATING', label: 'Cheating / hacking' },
  { value: 'FAKE_RESULTS', label: 'Fake results' },
  { value: 'IMPERSONATION', label: 'Pretending to be someone else' },
  { value: 'OTHER', label: 'Something else' },
];

export function sendReport({ targetType, targetId, reason, details }) {
  return request('/reports', { method: 'POST', body: { targetType, targetId, reason, details } });
}

// ---- Blocked players, shared by every chat panel ----
let blockedIds = new Set();
let blockedList = [];
let loaded = false;
const listeners = new Set();

function emit() {
  blockedIds = new Set(blockedList.map((user) => String(user._id)));
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function loadBlocked(force = false) {
  if (loaded && !force) return blockedList;
  if (!localStorage.getItem('squadup_token')) return [];
  try {
    const data = await request('/blocks');
    blockedList = data.blocked || [];
    loaded = true;
    emit();
  } catch {
    // Not critical: chats simply show everything.
  }
  return blockedList;
}

export async function blockPlayer(user) {
  await request(`/blocks/${user._id}`, { method: 'POST' });
  blockedList = [...blockedList.filter((item) => String(item._id) !== String(user._id)), user];
  emit();
}

export async function unblockPlayer(userId) {
  await request(`/blocks/${userId}`, { method: 'DELETE' });
  blockedList = blockedList.filter((item) => String(item._id) !== String(userId));
  emit();
}

export function useBlockedIds() {
  return useSyncExternalStore(subscribe, () => blockedIds);
}

export function useBlockedList() {
  return useSyncExternalStore(subscribe, () => blockedList);
}
