const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function getJson(path) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Could not load stats.');
  return data;
}

export function fetchSeasonLeaderboard({ period = 'month', game = '', type = 'players' } = {}) {
  const params = new URLSearchParams({ period, type });
  if (game) params.set('game', game);
  return getJson(`/stats/leaderboard?${params}`);
}

export function fetchPlayerStats(playerId) {
  return getJson(`/stats/players/${encodeURIComponent(playerId)}`);
}
