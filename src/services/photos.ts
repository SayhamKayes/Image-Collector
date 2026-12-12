import { MealKey, MealPhoto } from '../types';
import { API_BASE } from './api';

const API_KEY = (import.meta.env.VITE_API_KEY || '').trim();

function authHeaders(): Record<string, string> {
  return API_KEY ? { 'X-Client-Key': API_KEY } : {};
}

/** Stable anonymous id for this browser/device, used to scope a user's photos. */
export function getDeviceUserId(): string {
  const KEY = 'nutrisense_device_id';
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEY, id);
  }
  return id;
}

/** Today's date in Bangladesh Standard Time (UTC+6) as YYYY-MM-DD. */
export function todayBDT(): string {
  const now = new Date();
  const bdt = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 6 * 3600000);
  const y = bdt.getFullYear();
  const m = String(bdt.getMonth() + 1).padStart(2, '0');
  const d = String(bdt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

/**
 * Downscale + re-encode an image on the device before upload so phone photos
 * (often 4-12 MB) upload fast on mobile data. Falls back to the original file.
 */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return blob;
  } catch {
    return file;
  }
}

export async function listMealPhotos(logDate?: string): Promise<MealPhoto[]> {
  const params = new URLSearchParams({ user_id: getDeviceUserId() });
  if (logDate) params.set('log_date', logDate);
  const res = await fetch(`${API_BASE}/meal-photos?${params.toString()}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(await parseError(res));
  const data = await res.json();
  return data.photos as MealPhoto[];
}

export async function uploadMealPhoto(
  file: File,
  meal: MealKey,
  logDate: string,
  userName?: string
): Promise<MealPhoto> {
  const blob = await compressImage(file);
  const form = new FormData();
  form.append('file', blob, (file.name || 'meal').replace(/\.[^.]+$/, '') + '.jpg');
  form.append('user_id', getDeviceUserId());
  form.append('meal', meal);
  form.append('log_date', logDate);
  if (userName) form.append('user_name', userName);
  const res = await fetch(`${API_BASE}/meal-photos`, { method: 'POST', headers: authHeaders(), body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()).photo as MealPhoto;
}

export async function updateMealPhoto(
  id: number,
  changes: { meal?: MealKey; logDate?: string; file?: File }
): Promise<MealPhoto> {
  const form = new FormData();
  form.append('user_id', getDeviceUserId());
  if (changes.meal) form.append('meal', changes.meal);
  if (changes.logDate) form.append('log_date', changes.logDate);
  if (changes.file) {
    const blob = await compressImage(changes.file);
    form.append('file', blob, (changes.file.name || 'meal').replace(/\.[^.]+$/, '') + '.jpg');
  }
  const res = await fetch(`${API_BASE}/meal-photos/${id}`, { method: 'PUT', headers: authHeaders(), body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()).photo as MealPhoto;
}

export async function deleteMealPhoto(id: number): Promise<void> {
  const params = new URLSearchParams({ user_id: getDeviceUserId() });
  const res = await fetch(`${API_BASE}/meal-photos/${id}?${params.toString()}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  if (!res.ok) throw new Error(await parseError(res));
}

