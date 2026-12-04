const ACCESS_KEY = 'dueit.accessToken';
const REFRESH_KEY = 'dueit.refreshToken';

export const tokenStore = {
  get: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: ({ accessToken, refreshToken }) => {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  constructor(message, { status, field } = {}) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

async function send(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    return await fetch(`/api${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?');
  }
}

// Supabase access tokens are short-lived (1h by default); trade the
// refresh token for a new pair. Concurrent callers share one refresh.
let refreshing = null;
function refreshSession() {
  refreshing ??= (async () => {
    const refreshToken = tokenStore.getRefresh();
    if (!refreshToken) return false;
    const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken } });
    if (!res.ok) {
      tokenStore.clear();
      return false;
    }
    tokenStore.set(await res.json());
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function request(path, options = {}, { retry = true } = {}) {
  let res = await send(path, options);
  if (res.status === 401 && retry && tokenStore.get() && (await refreshSession())) {
    res = await send(path, options);
  }
  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || 'Request failed.', { status: res.status, field: data.field });
  }
  return data;
}

export const api = {
  login: (identifier, password) =>
    request('/auth/login', { method: 'POST', body: { identifier, password } }, { retry: false }),
  register: (username, email, password) =>
    request('/auth/register', { method: 'POST', body: { username, email, password } }, { retry: false }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
};
