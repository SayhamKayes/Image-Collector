import { UserProfile } from '../types';
import { API_BASE } from './api';

const TOKEN_KEY = 'nutrisense_auth_token_v1';
const API_KEY = (import.meta.env.VITE_API_KEY || '').trim();

export function getAuthToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (API_KEY) headers['X-Client-Key'] = API_KEY;
  const token = getAuthToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === 'string') return data.detail;
  } catch {
    /* ignore */
  }
  return `Request failed (${res.status})`;
}

export interface RegisterPayload {
  username: string;
  password: string;
  name: string;
  age: number;
  gender: string;
  height_cm: number;
  weight_kg: number;
  activity_level: string;
  goal: string;
}

async function safeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error('Cannot reach server (it may be waking up on Render — wait 20-30s and try again).');
  }
}

/** Quietly wakes Render free-tier backend while user is on the login screen. */
export function wakeBackend(): void {
  fetch(`${API_BASE}/health`).catch(() => {});
}

export async function registerAccount(payload: RegisterPayload): Promise<UserProfile> {
  const res = await safeFetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = await res.json();
  setAuthToken(data.token);
  return data.user as UserProfile;
}

export async function loginAccount(username: string, password: string): Promise<UserProfile> {
  const res = await safeFetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ username, password })
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = await res.json();
  setAuthToken(data.token);
  return data.user as UserProfile;
}

export async function logoutAccount(): Promise<void> {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
  } catch {
    /* ignore network error on logout */
  } finally {
    clearAuthToken();
  }
}

export async function fetchCurrentUser(): Promise<UserProfile | null> {
  if (!getAuthToken()) return null;
  const res = await safeFetch(`${API_BASE}/auth/me`, {
    headers: getAuthHeaders()
  });
  if (res.status === 401) {
    clearAuthToken();
    return null;
  }
  if (!res.ok) throw new Error(await parseError(res));
  const data = await res.json();
  return data.user as UserProfile;
}

export async function updateAccountProfile(profile: Partial<UserProfile>): Promise<UserProfile> {
  const res = await safeFetch(`${API_BASE}/auth/profile`, {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(profile)
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = await res.json();
  return data.user as UserProfile;
}

export async function downloadExcelExport(): Promise<string> {
  const res = await safeFetch(`${API_BASE}/export/excel`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error(await parseError(res));

  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || `NutriSense_Users_Meals_${new Date().toISOString().slice(0, 10)}.xlsx`;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return filename;
}

