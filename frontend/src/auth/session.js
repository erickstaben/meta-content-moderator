import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export function getStoredAuth() {
  return {
    token: localStorage.getItem('token'),
    tenantSlug: localStorage.getItem('tenantSlug') ?? 'default',
  };
}

export function clearStoredAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('userEmail');
  localStorage.removeItem('userRole');
  localStorage.removeItem('tenantSlug');
}

export function storeLoginResult(data) {
  localStorage.setItem('token', data.accessToken);
  localStorage.setItem('userEmail', data.user.email);
  localStorage.setItem('userRole', data.user.role);
  if (data.user.tenantSlug) {
    localStorage.setItem('tenantSlug', data.user.tenantSlug);
  }
}

export function buildAuthHeaders() {
  const { token, tenantSlug } = getStoredAuth();
  const headers = { 'X-Tenant-Slug': tenantSlug };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function login(email, password) {
  const { data } = await axios.post(`${API_BASE}/auth/login`, { email, password });
  storeLoginResult(data);
  return data;
}

export async function fetchSession() {
  const { token } = getStoredAuth();
  if (!token) {
    return null;
  }

  const { data } = await axios.get(`${API_BASE}/auth/session`, {
    headers: buildAuthHeaders(),
  });

  if (data.tenantSlug) {
    localStorage.setItem('tenantSlug', data.tenantSlug);
  }
  if (data.email) {
    localStorage.setItem('userEmail', data.email);
  }
  if (data.role) {
    localStorage.setItem('userRole', data.role);
  }

  return data;
}

export function isPlatformAdminSession(session) {
  return session?.role === 'TENANT_ADMIN' || session?.role === 'SUPER_ADMIN';
}

export function createApiClient() {
  const client = axios.create({ baseURL: API_BASE });

  client.interceptors.request.use((config) => {
    config.headers = { ...buildAuthHeaders(), ...config.headers };
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        clearStoredAuth();
      }
      return Promise.reject(error);
    },
  );

  return client;
}
