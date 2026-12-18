const RAW_API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE = RAW_API_URL ? `${RAW_API_URL}/api` : '/api';
const TOKEN_KEY = 'cosmic_diary_token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getAuthToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearAuthToken() {
  setAuthToken('');
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/verify' && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const errMsg = data?.error || `Lỗi kết nối máy chủ (${res.status})`;
    const err = new Error(errMsg);
    err.status = res.status;
    throw err;
  }

  return data;
}

export const authApi = {
  verify: (password) =>
    request('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  checkSession: () => request('/auth/session'),
};

export const diaryApi = {
  health: () => request('/health'),

  list: ({ mood = '', search = '', favorites = false } = {}) => {
    const params = new URLSearchParams();
    if (mood && mood !== 'all') params.set('mood', mood);
    if (search.trim()) params.set('search', search.trim());
    if (favorites) params.set('favorites', 'true');
    const qs = params.toString();
    return request(`/diaries${qs ? `?${qs}` : ''}`);
  },

  getById: (id) => request(`/diaries/${id}`),

  create: (payload) =>
    request('/diaries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (id, payload) =>
    request(`/diaries/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  toggleFavorite: (id) =>
    request(`/diaries/${id}/favorite`, {
      method: 'PATCH',
    }),

  remove: (id) =>
    request(`/diaries/${id}`, {
      method: 'DELETE',
    }),

  seed: () =>
    request('/diaries/seed', {
      method: 'POST',
    }),

  stats: () => request('/diaries/stats'),
};
