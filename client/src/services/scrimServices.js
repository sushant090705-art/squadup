const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// Common Scrim API request handler
async function scrimRequest(endpoint, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || 'Scrim request failed. Please try again.'
    );
  }

  return data;
}

// Get all scrims with optional filters
export async function getScrims(filters = {}) {
  const query = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value);
    }
  });

  const queryString = query.toString();

  return scrimRequest(
    `/scrims${queryString ? `?${queryString}` : ''}`
  );
}

// Get single scrim details
export async function getScrimById(scrimId) {
  return scrimRequest(`/scrims/${scrimId}`);
}

// Create a scrim
export async function createScrim(scrimData, token) {
  return scrimRequest(
    '/scrims',
    {
      method: 'POST',
      body: JSON.stringify(scrimData),
    },
    token
  );
}

// Update an existing scrim
export async function updateScrim(scrimId, scrimData, token) {
  return scrimRequest(
    `/scrims/${scrimId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(scrimData),
    },
    token
  );
}

// Register for a scrim
export async function registerForScrim(scrimId, registrationData, token) {
  return scrimRequest(
    `/scrims/${scrimId}/register`,
    {
      method: 'POST',
      body: JSON.stringify(registrationData),
    },
    token
  );
}

// Cancel a scrim registration
export async function cancelScrimRegistration(
  scrimId,
  registrationId,
  token
) {
  return scrimRequest(
    `/scrims/${scrimId}/registrations/${registrationId}`,
    {
      method: 'DELETE',
    },
    token
  );
}

// Delete a scrim (creator only)
export async function deleteScrim(scrimId, token) {
  return scrimRequest(`/scrims/${scrimId}`, { method: 'DELETE' }, token);
}

// Mark a scrim COMPLETED or CANCELLED (creator only)
export async function updateScrimStatus(scrimId, status, token) {
  return scrimRequest(
    `/scrims/${scrimId}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token
  );
}

// Creator gets all registrations, other users only their own
export async function getScrimRegistrations(scrimId, token) {
  return scrimRequest(`/scrims/${scrimId}/registrations`, {}, token);
}

// Creator: CHECK_IN, UNDO_CHECK_IN or REJECT a registration
export async function reviewScrimRegistration(
  scrimId,
  registrationId,
  action,
  token
) {
  return scrimRequest(
    `/scrims/${scrimId}/registrations/${registrationId}`,
    { method: 'PATCH', body: JSON.stringify({ action }) },
    token
  );
}

// Logged-in player's registrations + pending requests on scrims they host
export async function getMyRegistrations(token) {
  return scrimRequest('/scrims/my/registrations', {}, token);
}

// Public leaderboard of a scrim
export async function getScrimLeaderboard(scrimId) {
  return scrimRequest(`/scrims/${scrimId}/leaderboard`);
}

// Creator saves results: [{ registrationId, placement, kills }]
export async function saveScrimResults(scrimId, results, token) {
  return scrimRequest(
    `/scrims/${scrimId}/results`,
    { method: 'PUT', body: JSON.stringify({ results }) },
    token
  );
}