import { Preferences } from '@capacitor/preferences';
import type { AuthResponse, User } from '../types/auth.types';
import { API_BASE } from '../config';

const KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER: 'auth_user',
} as const;

export async function getStoredAccessToken(): Promise<string | null> {
  const { value } = await Preferences.get({ key: KEYS.ACCESS_TOKEN });
  return value;
}

export async function getStoredRefreshToken(): Promise<string | null> {
  const { value } = await Preferences.get({ key: KEYS.REFRESH_TOKEN });
  return value;
}

export async function getStoredUser(): Promise<User | null> {
  const { value } = await Preferences.get({ key: KEYS.USER });
  if (!value) return null;
  try {
    return JSON.parse(value) as User;
  } catch {
    return null;
  }
}

async function storeTokens(accessToken: string, refreshToken: string, user: User): Promise<void> {
  await Promise.all([
    Preferences.set({ key: KEYS.ACCESS_TOKEN, value: accessToken }),
    Preferences.set({ key: KEYS.REFRESH_TOKEN, value: refreshToken }),
    Preferences.set({ key: KEYS.USER, value: JSON.stringify(user) }),
  ]);
}

export async function clearStoredTokens(): Promise<void> {
  await Promise.all([
    Preferences.remove({ key: KEYS.ACCESS_TOKEN }),
    Preferences.remove({ key: KEYS.REFRESH_TOKEN }),
    Preferences.remove({ key: KEYS.USER }),
  ]);
}

let refreshPromise: Promise<boolean> | null = null;

function refreshWithMutex(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = tryRefreshToken().finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

export async function tryRefreshToken(): Promise<boolean> {
  const refreshToken = await getStoredRefreshToken();
  if (!refreshToken) return false;

  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!res.ok) {
      await clearStoredTokens();
      return false;
    }

    const data = (await res.json()) as AuthResponse;
    await storeTokens(data.accessToken, data.refreshToken, data.user);
    return true;
  } catch {
    return false;
  }
}

export async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const accessToken = await getStoredAccessToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  let res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    const refreshed = await refreshWithMutex();
    if (refreshed) {
      const newToken = await getStoredAccessToken();
      res = await fetch(url, {
        ...options,
        headers: {
          ...headers,
          ...(newToken ? { Authorization: `Bearer ${newToken}` } : {}),
        },
      });
    }
  }

  return res;
}

export async function loginApi(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { message?: string };
    throw new Error(err.message ?? 'Login failed');
  }

  const data = (await res.json()) as AuthResponse;
  await storeTokens(data.accessToken, data.refreshToken, data.user);
  return data;
}

export async function registerApi(name: string, email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { message?: string };
    throw new Error(err.message ?? 'Registration failed');
  }

  const data = (await res.json()) as AuthResponse;
  await storeTokens(data.accessToken, data.refreshToken, data.user);
  return data;
}

export async function logoutApi(): Promise<void> {
  const refreshToken = await getStoredRefreshToken();
  if (refreshToken) {
    await fetch(`${API_BASE}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => undefined);
  }
  await clearStoredTokens();
}
