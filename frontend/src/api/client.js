import axios from 'axios';
import { getToken, clearSession, setAuthNotice } from '../utils/authStorage';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const url = error.config?.url || '';
      const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/register');
      if (!isAuthEndpoint) {
        const isExpired = error.response.data?.code === 'TOKEN_EXPIRED';
        const hadToken = Boolean(getToken());
        clearSession();
        if (hadToken || isExpired) {
          setAuthNotice('Your session has expired. Please login again.');
        } else {
          setAuthNotice('Please login to access this panel.');
        }
        if (window.location.pathname !== '/login') {
          const requested = `${window.location.pathname}${window.location.search || ''}`;
          window.location.href = `/login?redirect=${encodeURIComponent(requested)}`;
        }
      }
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data;
  if (data?.details && Array.isArray(data.details) && data.details.length > 0) {
    return `${data.message}: ${data.details.map((d) => d.message).join(', ')}`;
  }
  return data?.message || err?.message || fallback;
}

export default api;
