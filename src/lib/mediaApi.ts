import type { MediaAsset, Product } from '../types';
import type { StoreConfigCache } from './storeUtils';

export interface ImageStorageStatus {
  configured: boolean;
  provider: 'cloudinary' | 'local';
  missing?: string[];
  wrongPrefixKeys?: string[];
  malformedUrl?: boolean;
  verified?: boolean;
  authStatus?: number;
  error?: string;
  httpStatus?: number;
}

export interface StoreConfigPatch extends Partial<StoreConfigCache> {
  upsertProduct?: Product;
  deleteProductId?: string;
}

async function authHeaders(idToken?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 12000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchImageStorageStatus(
  idToken?: string,
  verify = false,
): Promise<ImageStorageStatus> {
  try {
    const query = verify ? `?verify=1&t=${Date.now()}` : `?t=${Date.now()}`;
    const headers: Record<string, string> = {};
    if (verify && idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    const res = await fetchWithTimeout(
      `/api/cloudinary/status${query}`,
      { cache: 'no-store', headers },
      verify ? 9000 : 5000,
    );
    if (!res.ok) {
      let errMsg: string | undefined;
      try {
        const body = (await res.json()) as { error?: string };
        if (typeof body?.error === 'string' && body.error.trim()) {
          errMsg = body.error.trim();
        }
      } catch {
        // Response may be HTML (e.g. 404/500 rewrite)
      }
      return {
        configured: false,
        provider: 'local',
        httpStatus: res.status,
        error:
          errMsg ||
          (res.status === 404
            ? 'API route /api/cloudinary/status returned 404. Make sure Vercel deployed the api/ folder.'
            : `Could not reach image storage status endpoint (HTTP ${res.status}).`),
      };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        configured: false,
        provider: 'local',
        httpStatus: res.status,
        error:
          'API route /api/cloudinary/status did not return JSON. Check Vercel rewrites and root directory settings.',
      };
    }
    const data = (await res.json()) as Partial<ImageStorageStatus>;
    return {
      configured: Boolean(data.configured),
      provider: data.provider === 'cloudinary' ? 'cloudinary' : 'local',
      missing: Array.isArray(data.missing) ? data.missing : [],
      wrongPrefixKeys: Array.isArray(data.wrongPrefixKeys) ? data.wrongPrefixKeys : [],
      malformedUrl: Boolean(data.malformedUrl),
      ...(typeof data.verified === 'boolean' ? { verified: data.verified } : {}),
      ...(typeof data.authStatus === 'number' ? { authStatus: data.authStatus } : {}),
      ...(typeof data.error === 'string' && data.error.trim() ? { error: data.error.trim() } : {}),
      httpStatus: res.status,
    };
  } catch {
    return {
      configured: false,
      provider: 'local',
      error: 'Network error while checking Cloudinary connection status.',
    };
  }
}

export async function fetchServerStoreConfig(): Promise<StoreConfigCache | null> {
  try {
    const res = await fetchWithTimeout(
      `/api/store-config?t=${Date.now()}`,
      { cache: 'no-store' },
      8000,
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? (data as StoreConfigCache) : null;
  } catch {
    return null;
  }
}

export interface SaveStoreConfigResult {
  data: StoreConfigCache | null;
  error?: string;
  status?: number;
}

export async function saveServerStoreConfigResult(
  patch: StoreConfigPatch,
  idToken?: string,
): Promise<SaveStoreConfigResult> {
  try {
    const headers = await authHeaders(idToken);
    const body = JSON.stringify(patch);
    let res = await fetchWithTimeout(
      '/api/store-config',
      { method: 'PUT', headers, body },
      15000,
    );
    if (res.status === 405) {
      res = await fetchWithTimeout(
        '/api/store-config',
        { method: 'POST', headers, body },
        15000,
      );
    }
    if (!res.ok) {
      let errorMsg: string | undefined;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (typeof errBody?.error === 'string' && errBody.error.trim()) {
          errorMsg = errBody.error.trim();
        }
      } catch {
        // Ignore JSON parse failure on error body
      }
      return {
        data: null,
        status: res.status,
        error:
          errorMsg ||
          (res.status === 413
            ? 'Image payload was too large (HTTP 413). Re-save after images finish uploading to Cloudinary.'
            : `Server rejected save (HTTP ${res.status}).`),
      };
    }
    return { data: (await res.json()) as StoreConfigCache, status: res.status };
  } catch {
    return { data: null, error: 'Network error while saving to server.' };
  }
}

export async function saveServerStoreConfig(
  patch: StoreConfigPatch,
  idToken?: string,
): Promise<StoreConfigCache | null> {
  const result = await saveServerStoreConfigResult(patch, idToken);
  return result.data;
}

export interface UploadImageResult {
  url: string | null;
  error?: string;
  status?: number;
}

export async function uploadImageToServerResult(
  dataUrl: string,
  filename?: string,
  idToken?: string,
  folder: 'library' | 'banners' | 'products' | 'sellers' = 'library',
  timeoutMs = 15000,
): Promise<UploadImageResult> {
  if (!dataUrl.startsWith('data:image/')) return { url: dataUrl };
  try {
    const res = await fetchWithTimeout(
      '/api/uploads',
      {
        method: 'POST',
        headers: await authHeaders(idToken),
        body: JSON.stringify({ dataUrl, filename, folder }),
      },
      timeoutMs,
    );
    if (!res.ok) {
      let errorMsg: string | undefined;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (typeof errBody?.error === 'string' && errBody.error.trim()) {
          errorMsg = errBody.error.trim();
        }
      } catch {
        // Ignore JSON parse failure
      }
      return {
        url: null,
        status: res.status,
        error:
          errorMsg ||
          (res.status === 413
            ? 'Image file is too large to upload (HTTP 413).'
            : `Image upload failed (HTTP ${res.status}).`),
      };
    }
    const data = (await res.json()) as { url?: string };
    return typeof data.url === 'string' && data.url
      ? { url: data.url, status: res.status }
      : { url: null, status: res.status, error: 'Server did not return an image URL.' };
  } catch {
    return { url: null, error: 'Network error while uploading image.' };
  }
}

export async function uploadImageToServer(
  dataUrl: string,
  filename?: string,
  idToken?: string,
  folder: 'library' | 'banners' | 'products' | 'sellers' = 'library',
  timeoutMs = 15000,
): Promise<string | null> {
  const result = await uploadImageToServerResult(dataUrl, filename, idToken, folder, timeoutMs);
  return result.url;
}

export async function uploadSellerImageToServer(
  dataUrl: string,
  filename?: string,
  idToken?: string,
  timeoutMs = 6000,
): Promise<string | null> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  try {
    const res = await fetchWithTimeout(
      '/api/uploads/seller',
      {
        method: 'POST',
        headers: await authHeaders(idToken),
        body: JSON.stringify({ dataUrl, filename }),
      },
      timeoutMs,
    );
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
    const res = await fetchWithTimeout(
      `/api/cloudinary/resources?t=${Date.now()}`,
      { headers: await authHeaders(idToken), cache: 'no-store' },
      15000,
    );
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

export interface AddMediaAssetResult {
  data: { asset: MediaAsset; media: MediaAsset[] } | null;
  error?: string;
  status?: number;
}

export async function addServerMediaAssetResult(
  asset: Omit<MediaAsset, 'id' | 'createdAtMs'>,
  idToken?: string,
): Promise<AddMediaAssetResult> {
  try {
    const res = await fetchWithTimeout(
      '/api/media',
      {
        method: 'POST',
        headers: await authHeaders(idToken),
        body: JSON.stringify(asset),
      },
      15000,
    );
    if (!res.ok) {
      let errMsg: string | undefined;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (typeof errBody?.error === 'string' && errBody.error.trim()) {
          errMsg = errBody.error.trim();
        }
      } catch {
        // Ignore JSON parse failure
      }
      return {
        data: null,
        status: res.status,
        error: errMsg || `Could not save image to library (HTTP ${res.status}).`,
      };
    }
    return {
      data: (await res.json()) as { asset: MediaAsset; media: MediaAsset[] },
      status: res.status,
    };
  } catch {
    return { data: null, error: 'Network error while saving image to library.' };
  }
}

export async function addServerMediaAsset(
  asset: Omit<MediaAsset, 'id' | 'createdAtMs'>,
  idToken?: string,
): Promise<{ asset: MediaAsset; media: MediaAsset[] } | null> {
  const result = await addServerMediaAssetResult(asset, idToken);
  return result.data;
}

export interface DeleteMediaAssetResult {
  data: { media: MediaAsset[]; mediaCleared: boolean } | null;
  error?: string;
  status?: number;
}

export async function deleteServerMediaAssetResult(
  id: string,
  idToken?: string,
): Promise<DeleteMediaAssetResult> {
  try {
    const headers = await authHeaders(idToken);
    const url = `/api/media/${encodeURIComponent(id)}`;
    let res = await fetchWithTimeout(url, { method: 'DELETE', headers }, 12000);
    if (res.status === 405) {
      res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { ...headers, 'X-HTTP-Method-Override': 'DELETE' },
          body: JSON.stringify({ _method: 'DELETE' }),
        },
        12000,
      );
    }
    if (!res.ok) {
      let errMsg: string | undefined;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (typeof errBody?.error === 'string' && errBody.error.trim()) {
          errMsg = errBody.error.trim();
        }
      } catch {
        // Ignore JSON parse failure
      }
      return {
        data: null,
        status: res.status,
        error: errMsg || `Could not delete image (HTTP ${res.status}).`,
      };
    }
    return {
      data: (await res.json()) as { media: MediaAsset[]; mediaCleared: boolean },
      status: res.status,
    };
  } catch {
    return { data: null, error: 'Network error while deleting image.' };
  }
}

export async function deleteServerMediaAsset(
  id: string,
  idToken?: string,
): Promise<{ media: MediaAsset[]; mediaCleared: boolean } | null> {
  const result = await deleteServerMediaAssetResult(id, idToken);
  return result.data;
}

export async function clearServerMediaLibraryResult(
  idToken?: string,
): Promise<{ ok: boolean; error?: string; status?: number }> {
  try {
    const headers = await authHeaders(idToken);
    let res = await fetchWithTimeout('/api/media', { method: 'DELETE', headers }, 12000);
    if (res.status === 405) {
      res = await fetchWithTimeout(
        '/api/media',
        {
          method: 'POST',
          headers: { ...headers, 'X-HTTP-Method-Override': 'DELETE' },
          body: JSON.stringify({ _method: 'DELETE' }),
        },
        12000,
      );
    }
    if (!res.ok) {
      let errMsg: string | undefined;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (typeof errBody?.error === 'string' && errBody.error.trim()) {
          errMsg = errBody.error.trim();
        }
      } catch {
        // Ignore JSON parse failure
      }
      return {
        ok: false,
        status: res.status,
        error: errMsg || `Could not clear image library (HTTP ${res.status}).`,
      };
    }
    return { ok: true, status: res.status };
  } catch {
    return { ok: false, error: 'Network error while clearing image library.' };
  }
}

export async function clearServerMediaLibrary(idToken?: string): Promise<boolean> {
  const result = await clearServerMediaLibraryResult(idToken);
  return result.ok;
}
