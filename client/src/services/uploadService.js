const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// Sends multipart form data. The browser sets the Content-Type
// (with its boundary) itself, so it must not be set here.
async function formRequest(endpoint, { method = 'POST', formData, token }) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || 'Upload failed. Please try again.');
    error.code = data.code;
    error.data = data;
    throw error;
  }

  return data;
}

function singleImageForm(file) {
  const formData = new FormData();
  formData.append('image', file);
  return formData;
}

export function uploadAvatar(file, token) {
  return formRequest('/uploads/avatar', { formData: singleImageForm(file), token });
}

export function removeAvatar(token) {
  return formRequest('/uploads/avatar', { method: 'DELETE', token });
}

export function uploadSquadLogo(squadId, file, token) {
  return formRequest(`/uploads/squads/${squadId}/logo`, {
    formData: singleImageForm(file),
    token,
  });
}

export function removeSquadLogo(squadId, token) {
  return formRequest(`/uploads/squads/${squadId}/logo`, { method: 'DELETE', token });
}

// Upload match result screenshots; the server reads placements and
// kills from them. With autoPublish, the leaderboard is published
// straight away when every team was read clearly.
export function extractScrimResults(scrimId, files, { autoPublish = false, matchNumber = 1 } = {}, token) {
  const formData = new FormData();
  files.forEach((file) => formData.append('screenshots', file));
  formData.append('autoPublish', String(Boolean(autoPublish)));
  formData.append('matchNumber', String(matchNumber));

  return formRequest(`/scrims/${scrimId}/results/extract`, { formData, token });
}

// Keep the cached logged-in user in sync after a photo change.
export function updateStoredUser(changes) {
  try {
    const user = JSON.parse(localStorage.getItem('squadup_user') || '{}');
    localStorage.setItem('squadup_user', JSON.stringify({ ...user, ...changes }));
  } catch {
    // Ignore a corrupted cache; the next login rewrites it.
  }
}

export const MAX_IMAGE_MB = 5;
export const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp';
