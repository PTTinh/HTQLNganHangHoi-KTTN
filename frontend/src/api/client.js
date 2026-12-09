import { loginPath } from '../utils/returnPath';
import axios from 'axios';
import { useAuthStore } from '../stores/authStore';

const PUBLIC_AUTH_PATHS = ['/login', '/register', '/verify-email', '/forgot-password', '/reset-password'];

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor to attach bearer token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle 401 unauthenticated or locked account 403
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isLockedAccount = status === 403 && error.response?.data?.code === 'ACCOUNT_LOCKED';
    if (status === 401 || isLockedAccount) {
      useAuthStore.getState().logout();
      if (!PUBLIC_AUTH_PATHS.includes(window.location.pathname)) {
        window.location.replace(loginPath(window.location));
      }
    }
    return Promise.reject(error);
  }
);

export default api;

