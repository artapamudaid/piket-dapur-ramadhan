const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? '/api'
).replace(/\/$/, '');

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Backend tidak dapat dihubungi. Pastikan server API berjalan.');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error ?? 'Permintaan ke backend gagal.');
  }
  if (!payload) {
    throw new Error('Backend mengirim respons yang tidak valid.');
  }

  return payload;
}

export function registerPlayer(player) {
  return request('/players', {
    method: 'POST',
    body: JSON.stringify(player),
  });
}

export function saveScore(result) {
  return request('/scores', {
    method: 'POST',
    body: JSON.stringify(result),
  });
}

export function getLeaderboard(tenantSlug, actorType = 'all') {
  const params = new URLSearchParams({
    tenant: tenantSlug,
    actorType,
    limit: '10',
  });
  return request(`/leaderboard?${params}`);
}
