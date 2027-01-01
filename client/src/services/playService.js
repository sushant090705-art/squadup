const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function request(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('squadup_token');
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed.');
  return data;
}

export function getPlayLobbies(mode = '') {
  const query = mode ? `?mode=${encodeURIComponent(mode)}` : '';
  return request(`/play${query}`);
}

export function getMyPlayLobbies() {
  return request('/play/mine');
}

export function createPlayLobby(lobby) {
  return request('/play', { method: 'POST', body: lobby });
}

export function joinPlayLobby(id) {
  return request(`/play/${id}/join`, { method: 'POST' });
}

export function leavePlayLobby(id) {
  return request(`/play/${id}/leave`, { method: 'POST' });
}

export function closePlayLobby(id) {
  return request(`/play/${id}/close`, { method: 'POST' });
}

export function getPlayLobby(id) {
  return request(`/play/${id}`);
}

export async function uploadPlayResults(id, files) {
  const token = localStorage.getItem('squadup_token');
  const formData = new FormData();
  [...files].forEach((file) => formData.append('screenshots', file));
  const response = await fetch(`${API_BASE_URL}/play/${id}/results`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Upload failed.');
  return data;
}

export function deletePlayResult(id, resultId) {
  return request(`/play/${id}/results/${resultId}`, { method: 'DELETE' });
}

// Backend page with link-preview tags that opens the lobby.
export function playShareUrl(id) {
  return `${API_BASE_URL.replace(/\/api\/?$/, '')}/share/play/${id}`;
}
