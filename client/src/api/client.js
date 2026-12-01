import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'fornow_token';

// Images are stored as "/uploads/..." paths on the API server.
const API_ORIGIN = /^https?:\/\//.test(API_URL) ? new URL(API_URL).origin : '';

export const imageUrl = (path) => {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  return `${API_ORIGIN}${path}`;
};

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* storage unavailable */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable */
    }
  },
};

export const api = axios.create({ baseURL: API_URL, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    // A rejected token means the session is over (except on the sign-in call itself).
    if (status === 401 && tokenStore.get() && !url.includes('/auth/google')) {
      tokenStore.clear();
      window.dispatchEvent(new Event('fornow:logout'));
    }
    return Promise.reject(error);
  }
);

/** Human-readable message from an API or network error. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (error?.request && !error?.response) return 'Cannot reach the server. Is the API running?';
  return fallback;
}
