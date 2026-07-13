import axios, { type AxiosInstance } from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '';

export type UserRole = 'TENANT_ADMIN' | 'SUPER_ADMIN';

export type LoginResponse = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    tenantId: string | null;
    tenantSlug: string | null;
  };
};

export type Session = {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  tenantId: string | null;
  tenantSlug: string | null;
  needsInstagramAuth: boolean;
};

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

export function storeLoginResult(data: LoginResponse) {
  localStorage.setItem('token', data.accessToken);
  localStorage.setItem('userEmail', data.user.email);
  localStorage.setItem('userRole', data.user.role);
  if (data.user.tenantSlug) {
    localStorage.setItem('tenantSlug', data.user.tenantSlug);
  }
}

export function buildAuthHeaders(): Record<string, string> {
  const { token, tenantSlug } = getStoredAuth();
  const headers: Record<string, string> = { 'X-Tenant-Slug': tenantSlug };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await axios.post<LoginResponse>(`${API_BASE}/auth/login`, {
    email,
    password,
  });
  storeLoginResult(data);
  return data;
}

export async function fetchSession(): Promise<Session | null> {
  const { token } = getStoredAuth();
  if (!token) return null;

  const { data } = await axios.get<Session>(`${API_BASE}/auth/session`, {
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

export function isPlatformAdminSession(session: Session | null): boolean {
  return session?.role === 'TENANT_ADMIN' || session?.role === 'SUPER_ADMIN';
}

export function createApiClient(): AxiosInstance {
  const client = axios.create({ baseURL: API_BASE });

  client.interceptors.request.use((config) => {
    config.headers = { ...buildAuthHeaders(), ...config.headers } as typeof config.headers;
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
