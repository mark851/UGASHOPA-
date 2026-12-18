import type { MediaAsset } from '../types';
import type { StoreConfigCache } from './storeUtils';

async function authHeaders(idToken?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export async function fetchServerStoreConfig(): Promise<StoreConfigCache | null> {
  try {
    const res = await fetch('/api/store-config', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? (data as StoreConfigCache) : null;
  } catch {
    return null;
  }
}

export async function saveServerStoreConfig(
  patch: Partial<StoreConfigCache>,
  idToken?: string,
): Promise<StoreConfigCache | null> {
  try {
    const res = await fetch('/api/store-config', {
      method: 'PUT',
      headers: await authHeaders(idToken),
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    return (await res.json()) as StoreConfigCache;
  } catch {
    return null;
  }
}

export async function uploadImageToServer(
  dataUrl: string,
  filename?: string,
  idToken?: string,
): Promise<string | null> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  try {
    const res = await fetch('/api/uploads', {
      method: 'POST',
      headers: await authHeaders(idToken),
      body: JSON.stringify({ dataUrl, filename }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { url?: string };
    return typeof data.url === 'string' && data.url ? data.url : null;
  } catch {
    return null;
  }
}

export async function addServerMediaAsset(
  asset: Omit<MediaAsset, 'id' | 'createdAtMs'>,
  idToken?: string,
): Promise<{ asset: MediaAsset; media: MediaAsset[] } | null> {
  try {
    const res = await fetch('/api/media', {
      method: 'POST',
      headers: await authHeaders(idToken),
      body: JSON.stringify(asset),
    });
    if (!res.ok) return null;
    return (await res.json()) as { asset: MediaAsset; media: MediaAsset[] };
  } catch {
    return null;
  }
}

export async function deleteServerMediaAsset(
  id: string,
  idToken?: string,
): Promise<{ media: MediaAsset[]; mediaCleared: boolean } | null> {
  try {
    const res = await fetch(`/api/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: await authHeaders(idToken),
    });
    if (!res.ok) return null;
    return (await res.json()) as { media: MediaAsset[]; mediaCleared: boolean };
  } catch {
    return null;
  }
}

export async function clearServerMediaLibrary(idToken?: string): Promise<boolean> {
  try {
    const res = await fetch('/api/media', {
      method: 'DELETE',
      headers: await authHeaders(idToken),
    });
    return res.ok;
  } catch {
    return false;
  }
}
