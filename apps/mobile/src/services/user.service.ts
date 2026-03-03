import { apiFetch } from './auth.service';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  householdId: string;
}

export interface Device {
  id: string;
  name: string;
  enrollmentStatus: 'NOT_ENROLLED' | 'ENROLLING' | 'ENROLLED';
  enrollmentSamples: number;
}

export async function getMyProfile(): Promise<UserProfile> {
  const res = await apiFetch(`${API_BASE}/api/v1/users/me`);
  if (!res.ok) throw new Error('Failed to load profile');
  return res.json() as Promise<UserProfile>;
}

export async function updateMyProfile(data: { name?: string }): Promise<UserProfile> {
  const res = await apiFetch(`${API_BASE}/api/v1/users/me`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update profile');
  return res.json() as Promise<UserProfile>;
}

export async function getMyDevices(): Promise<Device[]> {
  const res = await apiFetch(`${API_BASE}/api/v1/devices`);
  if (!res.ok) throw new Error('Failed to load devices');
  return res.json() as Promise<Device[]>;
}
