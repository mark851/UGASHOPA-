import type { MediaAsset } from '../types';
import type { StoreConfigCache } from './storeUtils';

export interface ImageStorageStatus {
  configured: boolean;
  provider: 'cloudinary' | 'local';
}

async function authHeaders(idToken?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export async function fetchImageStorageStatus(): Promise<ImageStorageStatus | null> {
  try {
    const res = await fetch('/api/cloudinary/status', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ImageStorageStatus>;
    return {
      configured: Boolean(data.configured),
      provider: data.provider === 'cloudinary' ? 'cloudinary' : 'local',
    };
  } catch {
    return null;
  }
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
    const headers = await authHeaders(idToken);
    const body = JSON.stringify(patch);
    let res = await fetch('/api/store-config', {
      method: 'PUT',
      headers,
      body,
    });
    if (res.status === 405) {
      res = await fetch('/api/store-config', {
        method: 'POST',
        headers,
        body,
      });
    }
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
  folder: 'library' | 'banners' | 'products' | 'sellers' = 'library',
): Promise<string | null> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  try {
    const res = await fetch('/api/uploads', {
      method: 'POST',
      headers: await authHeaders(idToken),
      body: JSON.stringify({ dataUrl, filename, folder }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { url?: string };
    return typeof data.url === 'string' && data.url ? data.url : null;
  } catch {
    return null;
  }
}

export async function uploadSellerImageToServer(
  dataUrl: string,
  filename?: string,
  idToken?: string,
): Promise<string | null> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  try {
    const res = await fetch('/api/uploads/seller', {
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

export async function syncCloudinaryLibrary(
  idToken?: string,
): Promise<{ ok: boolean; media?: MediaAsset[]; importedCount?: number; error?: string }> {
  try {
    const res = await fetch('/api/cloudinary/resources', {
      headers: await authHeaders(idToken),
    });
    const data = (await res.json().catch(() => ({}))) as {
      media?: MediaAsset[];
      importedCount?: number;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || 'Could not sync from Cloudinary.' };
    }
    return {
      ok: true,
      media: Array.isArray(data.media) ? data.media : [],
      importedCount: Number(data.importedCount || 0),
    };
  } catch {
    return { ok: false, error: 'Network error while syncing from Cloudinary.' };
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
    const headers = await authHeaders(idToken);
    const url = `/api/media/${encodeURIComponent(id)}`;
    let res = await fetch(url, {
      method: 'DELETE',
      headers,
    });
    if (res.status === 405) {
      res = await fetch(url, {
        method: 'POST',
        headers: { ...headers, 'X-HTTP-Method-Override': 'DELETE' },
        body: JSON.stringify({ _method: 'DELETE' }),
      });
    }
    if (!res.ok) return null;
    return (await res.json()) as { media: MediaAsset[]; mediaCleared: boolean };
  } catch {
    return null;
  }
}

export async function clearServerMediaLibrary(idToken?: string): Promise<boolean> {
  try {
    const headers = await authHeaders(idToken);
    let res = await fetch('/api/media', {
      method: 'DELETE',
      headers,
    });
    if (res.status === 405) {
      res = await fetch('/api/media', {
        method: 'POST',
        headers: { ...headers, 'X-HTTP-Method-Override': 'DELETE' },
        body: JSON.stringify({ _method: 'DELETE' }),
      });
    }
    return res.ok;
  } catch {
    return false;
  }
}
