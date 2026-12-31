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

// Delete a scrim
export async function deleteScrim(scrimId, token) {
  return scrimRequest(
    `/scrims/${scrimId}`,
    {
      method: 'DELETE',
    },
    token
  );
}

// Update scrim status
export async function updateScrimStatus(scrimId, status, token) {
  return scrimRequest(
    `/scrims/${scrimId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token
  );
}

// Register for a scrim
export async function registerForScrim(
  scrimId,
  registrationData,
  token
) {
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

// Get all registrations for a scrim (host)
export async function getScrimRegistrations(scrimId, token) {
  return scrimRequest(
    `/scrims/${scrimId}/registrations`,
    {},
    token
  );
}

// Review registration (host accepts/rejects/checks in)
export async function reviewScrimRegistration(
  scrimId,
  registrationId,
  reviewData,
  token
) {
  // Dashboard currently passes action as a string.
  // Backend expects an object containing the action property.
  const payload =
    typeof reviewData === 'string'
      ? { action: reviewData }
      : reviewData;

  if (
    !payload ||
    typeof payload !== 'object' ||
    typeof payload.action !== 'string'
  ) {
    throw new Error('Invalid registration action.');
  }

  return scrimRequest(
    `/scrims/${scrimId}/registrations/${registrationId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

// Get registrations of the logged-in user
export async function getMyRegistrations(token) {
  return scrimRequest(
    '/scrims/my/registrations',
    {},
    token
  );
}

// Get scrim leaderboard
export async function getScrimLeaderboard(scrimId) {
  return scrimRequest(`/scrims/${scrimId}/leaderboard`);
}

// Host submits final match results
export async function saveScrimResults(scrimId, results, token, matchNumber = 1) {
  if (!Array.isArray(results)) {
    throw new Error('Results must be provided as an array.');
  }

  return scrimRequest(
    `/scrims/${scrimId}/results`,
    {
      method: 'PUT',
      // Backend expects { results: [...] }, not a direct array.
      body: JSON.stringify({ results, matchNumber }),
    },
    token
  );
}

// Host publishes BGMI custom-room credentials
export async function setScrimRoomCredentials(
  scrimId,
  credentials,
  token
) {
  return scrimRequest(
    `/scrims/${scrimId}/room-credentials`,
    {
      method: 'PUT',
      body: JSON.stringify(credentials),
    },
    token
  );
}

// Host or confirmed team leader retrieves room credentials
export async function getScrimRoomCredentials(scrimId, token) {
  return scrimRequest(
    `/scrims/${scrimId}/room-credentials`,
    {},
    token
  );
}

// Host manually assigns or changes a confirmed team's slot
export async function assignScrimRegistrationSlot(
  scrimId,
  registrationId,
  slotNumber,
  token
) {
  return scrimRequest(
    `/scrims/${scrimId}/registrations/${registrationId}/slot`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        slotNumber: Number(slotNumber),
      }),
    },
    token
  );
}