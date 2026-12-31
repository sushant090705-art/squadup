const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE_URL}/admin${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('squadup_token')}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Request failed.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const getAdminOverview = () => request('/overview');
export const getReports = (status = 'OPEN', page = 1) =>
  request(`/reports?status=${encodeURIComponent(status)}&page=${page}`);
export const reviewReport = (id, body) => request(`/reports/${id}`, { method: 'PATCH', body });
export const getAdminUsers = (search = '', bannedOnly = false) =>
  request(`/users?search=${encodeURIComponent(search)}${bannedOnly ? '&banned=true' : ''}`);
export const setUserBan = (id, banned, reason = '') =>
  request(`/users/${id}/ban`, { method: 'PATCH', body: { banned, reason } });
