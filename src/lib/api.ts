import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type Role = 'owner' | 'admin' | 'user';
export type EmergencyCategory = 'keamanan' | 'kebakaran' | 'medis' | 'lainnya';
export type EmergencyStatus = 'active' | 'resolved';
export type HistoryScope = 'all' | 'mine' | 'others';

export type Perumahan = {
  id: number;
  nama: string;
  alamat: string;
  kota: string;
  users_count?: number;
  emergencies_count?: number;
  created_at?: string;
};

export type PerumahanPayload = {
  nama: string;
  alamat: string;
  kota: string;
};

export type User = {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  alamat: string | null;
  role: Role;
  perumahan_id: number | null;
  panic_message: string | null;
  is_suspended: boolean;
  suspended_until: string | null;
  suspension_reason: string | null;
  perumahan?: Perumahan | null;
  emergencies_count?: number;
  active_emergencies_count?: number;
  last_emergency_at?: string | null;
  created_at?: string;
};

export type EmergencyResponder = {
  id: number;
  user_id: number;
  name: string | null;
  alamat: string | null;
  responded_at: string | null;
};

export type Emergency = {
  id: number;
  category: EmergencyCategory;
  message: string;
  status: EmergencyStatus;
  is_active: boolean;
  triggered_at: string;
  resolved_at: string | null;
  is_mine: boolean;
  responded_by_me: boolean;
  responses_count?: number;
  user?: {
    id: number;
    name: string;
    alamat: string | null;
    phone: string | null;
    role: Role;
  } | null;
  perumahan?: { id: number; nama: string; kota: string } | null;
  resolved_by?: { id: number; name: string } | null;
  responders?: EmergencyResponder[];
  created_at?: string;
};

export type EmergencyListResponse = {
  data: Emergency[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    has_more: boolean;
  };
};

export type AuthResponse = {
  message: string;
  token: string;
  user: User;
};

export type RegisterPayload = {
  name: string;
  phone: string;
  perumahan_id: number;
  alamat: string;
  password: string;
  password_confirmation: string;
};

export type ProfilePayload = {
  name?: string;
  alamat?: string;
  panic_message?: string | null;
};

export type ApiErrorData = {
  message?: string;
  code?: string;
  errors?: Record<string, string[]>;
  emergency?: Emergency;
  [key: string]: unknown;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: ApiErrorData;

  constructor(message: string, status: number, data?: ApiErrorData) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.code = data?.code;
  }
}

/**
 * Alamat server Laravel.
 * - Bisa diatur lewat EXPO_PUBLIC_API_URL di file .env.
 * - Tanpa itu, aplikasi memakai IP komputer yang sama dengan Metro (Expo Go di HP).
 */
export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location?.hostname) {
      return `http://${window.location.hostname}:8000/api`;
    }
    return 'http://localhost:8000/api';
  }

  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const host = hostUri.split(':')[0];
  if (host) return `http://${host}:8000/api`;

  if (Platform.OS === 'android') return 'http://10.0.2.2:8000/api';
  return 'http://127.0.0.1:8000/api';
}

export const API_BASE_URL = getApiBaseUrl();

let unauthorizedHandler: (() => void) | null = null;

/** Dipanggil oleh AuthProvider saat token kedaluwarsa / tidak valid. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  skipAuthHandler?: boolean;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, skipAuthHandler } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server. Periksa koneksi internet Anda, lalu coba lagi.',
      0,
    );
  }

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  const payload = (data && typeof data === 'object' ? data : {}) as ApiErrorData;

  if (!response.ok) {
    if (response.status === 401 && token && !skipAuthHandler) {
      unauthorizedHandler?.();
    }

    let message = '';
    if (response.status === 401) {
      message = 'Sesi Anda telah berakhir. Silakan masuk kembali.';
    } else if (typeof payload.message === 'string' && payload.message.trim()) {
      message = payload.message.trim();
    } else if (response.status === 422 && payload.errors) {
      const first = Object.values(payload.errors)[0];
      if (Array.isArray(first) && first.length) message = String(first[0]);
    }

    if (!message) {
      if (response.status === 403) message = 'Anda tidak memiliki akses untuk tindakan ini.';
      else if (response.status === 404) message = 'Data tidak ditemukan.';
      else if (response.status >= 500) {
        message = 'Server sedang bermasalah. Silakan coba beberapa saat lagi.';
      } else message = 'Terjadi kesalahan. Silakan coba lagi.';
    }

    throw new ApiError(message, response.status, payload);
  }

  return data as T;
}

export const api = {
  login: (identifier: string, password: string) =>
    request<AuthResponse>('/login', {
      method: 'POST',
      body: { identifier, password },
      skipAuthHandler: true,
    }),

  register: (payload: RegisterPayload) =>
    request<AuthResponse>('/register', { method: 'POST', body: payload, skipAuthHandler: true }),

  me: (token: string) => request<User>('/me', { token }),

  logout: (token: string) =>
    request<{ message: string }>('/logout', { method: 'POST', token, skipAuthHandler: true }),

  updateProfile: (token: string, payload: ProfilePayload) =>
    request<User>('/profile', { method: 'PUT', token, body: payload }),

  updatePassword: (
    token: string,
    payload: { current_password: string; password: string; password_confirmation: string },
  ) =>
    request<{ message: string }>('/profile/password', { method: 'PUT', token, body: payload }),

  getPublicPerumahan: () => request<Perumahan[]>('/perumahan'),

  getActiveEmergencies: (token: string) => request<Emergency[]>('/emergencies/active', { token }),

  getEmergencies: (
    token: string,
    params: { scope?: HistoryScope; page?: number; perPage?: number } = {},
  ) => {
    const query = new URLSearchParams();
    if (params.scope) query.set('scope', params.scope);
    if (params.page) query.set('page', String(params.page));
    if (params.perPage) query.set('per_page', String(params.perPage));
    const qs = query.toString();
    return request<EmergencyListResponse>(`/emergencies${qs ? `?${qs}` : ''}`, { token });
  },

  getEmergency: (token: string, id: number) =>
    request<Emergency>(`/emergencies/${id}`, { token }),

  triggerEmergency: (token: string, payload: { category: EmergencyCategory; message?: string }) =>
    request<Emergency>('/emergencies', { method: 'POST', token, body: payload }),

  respondEmergency: (token: string, id: number) =>
    request<Emergency>(`/emergencies/${id}/respond`, { method: 'POST', token }),

  cancelRespond: (token: string, id: number) =>
    request<Emergency>(`/emergencies/${id}/respond`, { method: 'DELETE', token }),

  resolveEmergency: (token: string, id: number) =>
    request<Emergency>(`/emergencies/${id}/resolve`, { method: 'POST', token }),

  getResidents: (token: string, params: { perumahanId?: number | null } = {}) =>
    request<User[]>(
      `/admin/residents${params.perumahanId ? `?perumahan_id=${params.perumahanId}` : ''}`,
      { token },
    ),

  suspendResident: (token: string, userId: number, payload: { reason: string; days: number }) =>
    request<{ message: string; user: User }>(`/admin/residents/${userId}/suspend`, {
      method: 'POST',
      token,
      body: payload,
    }),

  unsuspendResident: (token: string, userId: number) =>
    request<{ message: string; user: User }>(`/admin/residents/${userId}/suspend`, {
      method: 'DELETE',
      token,
    }),

  getAdminPerumahan: (token: string) => request<Perumahan[]>('/admin/perumahan', { token }),

  createPerumahan: (token: string, payload: PerumahanPayload) =>
    request<Perumahan>('/admin/perumahan', { method: 'POST', token, body: payload }),

  updatePerumahan: (token: string, id: number, payload: PerumahanPayload) =>
    request<Perumahan>(`/admin/perumahan/${id}`, { method: 'PUT', token, body: payload }),

  deletePerumahan: (token: string, id: number) =>
    request<{ message: string }>(`/admin/perumahan/${id}`, { method: 'DELETE', token }),

  updateUserRole: (token: string, userId: number, role: 'admin' | 'user') =>
    request<{ message: string; user: User }>(`/owner/users/${userId}/role`, {
      method: 'PUT',
      token,
      body: { role },
    }),
};
