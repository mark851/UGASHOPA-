import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export const ADMIN_EMAIL = 'makabalasamuel0@gmail.com';
function cleanEnvValue(raw: string | undefined): string {
  let value = (raw || '').trim();
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

const FIREBASE_PROJECT_ID =
  cleanEnvValue(process.env.FIREBASE_PROJECT_ID) || 'gen-lang-client-0494510816';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_DATA_ITEMS = 300;
const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/;

const MIME_TO_EXT: Record<string, 'jpg' | 'png' | 'webp' | 'gif'> = {
  jpeg: 'jpg',
  jpg: 'jpg',
  png: 'png',
  webp: 'webp',
  gif: 'gif',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (body: unknown) => ApiResponse;
}

export function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function applyCors(req: ApiRequest, res: ApiResponse, methods: string): boolean {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const allowedEnv = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (origin) {
    let isAllowed = false;
    try {
      const originUrl = new URL(origin);
      if (host && originUrl.host === host) {
        isAllowed = true;
      } else if (allowedEnv.includes(origin)) {
        isAllowed = true;
      }
    } catch {
      isAllowed = false;
    }
    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', methods);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-HTTP-Method-Override');
    }
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

export async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  if (chunks.length === 0) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

export interface CloudinaryDiagnostics {
  configured: boolean;
  provider: 'cloudinary' | 'local';
  missing: string[];
  wrongPrefixKeys: string[];
  malformedUrl: boolean;
}

function normalizeCloudName(raw: string): string {
  const cleaned = cleanEnvValue(raw);
  if (!cleaned) return '';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      const parsed = new URL(cleaned);
      if (parsed.hostname === 'res.cloudinary.com') {
        const seg = parsed.pathname.split('/').filter(Boolean)[0];
        if (seg) return seg;
      }
      const match = parsed.hostname.match(/^([^.]+)\.cloudinary\.com$/i);
      if (match?.[1]) return match[1];
    } catch {
      return cleaned;
    }
  }
  return cleaned;
}

function getWrongPrefixCloudinaryKeys(): string[] {
  const badKeys: string[] = [];
  for (const key of Object.keys(process.env)) {
    if (
      /^(VITE|NEXT_PUBLIC|REACT_APP|PUBLIC)_CLOUDINARY_(CLOUD_NAME|API_KEY|API_SECRET|URL)$/i.test(
        key,
      ) &&
      cleanEnvValue(process.env[key]).length > 0
    ) {
      badKeys.push(key);
    }
  }
  return badKeys.sort();
}

export function getCloudinaryConfig(): CloudinaryConfig | null {
  let cloudName = normalizeCloudName(process.env.CLOUDINARY_CLOUD_NAME || '');
  let apiKey = cleanEnvValue(process.env.CLOUDINARY_API_KEY);
  let apiSecret = cleanEnvValue(process.env.CLOUDINARY_API_SECRET);
  const rawFolder = cleanEnvValue(process.env.CLOUDINARY_FOLDER) || 'ugashopa';
  const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '') || 'ugashopa';

  const rawUrl = cleanEnvValue(process.env.CLOUDINARY_URL);
  if ((!cloudName || !apiKey || !apiSecret) && rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'cloudinary:') {
        cloudName = cloudName || normalizeCloudName(parsed.hostname);
        apiKey = apiKey || decodeURIComponent(parsed.username).trim();
        apiSecret = apiSecret || decodeURIComponent(parsed.password).trim();
      }
    } catch {
      // Ignore malformed CLOUDINARY_URL (reported by getCloudinaryDiagnostics)
    }
  }

  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret, folder };
}

export function getCloudinaryDiagnostics(): CloudinaryDiagnostics {
  const cfg = getCloudinaryConfig();
  const rawUrl = cleanEnvValue(process.env.CLOUDINARY_URL);
  let malformedUrl = false;
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (
        parsed.protocol !== 'cloudinary:' ||
        !parsed.hostname ||
        !parsed.username ||
        !parsed.password
      ) {
        malformedUrl = true;
      }
    } catch {
      malformedUrl = true;
    }
  }

  const missing: string[] = [];
  if (!cfg) {
    if (!normalizeCloudName(process.env.CLOUDINARY_CLOUD_NAME || '')) {
      missing.push('CLOUDINARY_CLOUD_NAME');
    }
    if (!cleanEnvValue(process.env.CLOUDINARY_API_KEY)) {
      missing.push('CLOUDINARY_API_KEY');
    }
    if (!cleanEnvValue(process.env.CLOUDINARY_API_SECRET)) {
      missing.push('CLOUDINARY_API_SECRET');
    }
  }

  return {
    configured: Boolean(cfg),
    provider: cfg ? 'cloudinary' : 'local',
    missing,
    wrongPrefixKeys: getWrongPrefixCloudinaryKeys(),
    malformedUrl,
  };
}

function redactCloudinaryMessage(message: string, cfg: CloudinaryConfig): string {
  let safe = message;
  if (cfg.apiSecret) {
    safe = safe.split(cfg.apiSecret).join('[redacted]');
  }
  if (cfg.apiKey && cfg.apiKey.length >= 6) {
    safe = safe.split(cfg.apiKey).join('[redacted]');
  }
  return safe.replace(/\s+/g, ' ').trim().slice(0, 180);
}

function extractCloudinaryErrorMessage(
  rawText: string,
  status: number,
  cfg: CloudinaryConfig,
): string {
  let parsedMsg = '';
  try {
    const json = JSON.parse(rawText) as { error?: { message?: string } | string };
    if (typeof json?.error === 'string') parsedMsg = json.error;
    else if (typeof json?.error?.message === 'string') parsedMsg = json.error.message;
  } catch {
    parsedMsg = rawText;
  }
  const safeDetail = redactCloudinaryMessage(parsedMsg, cfg);
  if (status === 401) {
    return `Cloudinary rejected your API Key or API Secret (HTTP 401). Double-check CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET${safeDetail ? ` — ${safeDetail}` : ''}.`;
  }
  if (status === 404) {
    return `Cloudinary cloud name was not found (HTTP 404). Double-check CLOUDINARY_CLOUD_NAME${safeDetail ? ` — ${safeDetail}` : ''}.`;
  }
  if (status === 403) {
    return `Cloudinary denied access (HTTP 403). Check your account status and API permissions${safeDetail ? ` — ${safeDetail}` : ''}.`;
  }
  return `Cloudinary request failed (HTTP ${status})${safeDetail ? `: ${safeDetail}` : ''}.`;
}

export async function verifyCloudinaryConnection(
  cfg: CloudinaryConfig,
): Promise<{ verified: boolean; authStatus: number; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/ping`,
      {
        headers: { Authorization: `Basic ${basic}` },
        cache: 'no-store',
        signal: controller.signal,
      },
    );
    if (res.ok) {
      return { verified: true, authStatus: res.status };
    }
    const text = await res.text().catch(() => '');
    return {
      verified: false,
      authStatus: res.status,
      error: extractCloudinaryErrorMessage(text, res.status, cfg),
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      verified: false,
      authStatus: 0,
      error: isAbort
        ? 'Timed out while contacting Cloudinary.'
        : 'Network error while verifying Cloudinary credentials.',
    };
  } finally {
    clearTimeout(timer);
  }
}

function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

function extractCloudinaryPublicId(url: string, cloudName: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') return null;
    const prefix = `/${cloudName}/image/upload/`;
    if (!parsed.pathname.startsWith(prefix)) return null;
    let rest = parsed.pathname.slice(prefix.length);
    const versionIdx = rest.search(/(?:^|\/)v\d+\//);
    if (versionIdx >= 0) {
      rest = rest.slice(versionIdx).replace(/^\/?v\d+\//, '');
    }
    const withoutExt = rest.replace(/\.(jpg|jpeg|png|webp|gif)$/i, '');
    if (!withoutExt || withoutExt.includes('..')) return null;
    return withoutExt;
  } catch {
    return null;
  }
}

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'gif';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export async function uploadImageDataUrlToCloudinary(
  dataUrl: string,
  subfolder: string,
  cfg: CloudinaryConfig,
): Promise<{ url: string; filename: string; size: number; provider: 'cloudinary' }> {
  const match = dataUrl.trim().match(DATA_URL_RE);
  if (!match) {
    throw new Error('Only JPEG, PNG, WebP, or GIF images are allowed.');
  }
  const declaredExt = MIME_TO_EXT[match[1].toLowerCase()];
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }
  const detectedExt = detectImageExtension(buf);
  if (!detectedExt) {
    throw new Error('Uploaded file does not match a valid image format.');
  }
  const ext = detectedExt || declaredExt;
  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
  const safeSubfolder = subfolder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '');
  const targetFolder = safeSubfolder ? `${cfg.folder}/${safeSubfolder}` : cfg.folder;
  const fullPublicId = `${targetFolder}/${hash}`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  // Omit separate `folder` param and pass full `public_id` so Fixed & Dynamic Folder Mode store at the exact same path
  const signature = signCloudinaryParams(
    { overwrite: 'true', public_id: fullPublicId, timestamp },
    cfg.apiSecret,
  );
  const dataUri = `data:${EXT_TO_MIME[ext]};base64,${buf.toString('base64')}`;

  const form = new URLSearchParams();
  form.set('file', dataUri);
  form.set('api_key', cfg.apiKey);
  form.set('timestamp', timestamp);
  form.set('public_id', fullPublicId);
  form.set('overwrite', 'true');
  form.set('signature', signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(extractCloudinaryErrorMessage(text, res.status, cfg));
  }
  const data = (await res.json()) as { secure_url?: string; bytes?: number };
  if (!data.secure_url || !data.secure_url.startsWith('https://')) {
    throw new Error('Cloudinary did not return a secure image URL.');
  }
  return {
    url: data.secure_url,
    filename: `${hash}.${ext}`,
    size: typeof data.bytes === 'number' ? data.bytes : buf.length,
    provider: 'cloudinary',
  };
}

export async function destroyCloudinaryAssetByUrl(
  url: string,
  cfg: CloudinaryConfig,
): Promise<void> {
  const publicId = extractCloudinaryPublicId(url, cfg.cloudName);
  if (!publicId) return;
  if (!publicId.startsWith(`${cfg.folder}/`) && publicId !== cfg.folder) return;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = signCloudinaryParams(
    { invalidate: 'true', public_id: publicId, timestamp },
    cfg.apiSecret,
  );
  const form = new URLSearchParams();
  form.set('public_id', publicId);
  form.set('invalidate', 'true');
  form.set('api_key', cfg.apiKey);
  form.set('timestamp', timestamp);
  form.set('signature', signature);

  try {
    await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      },
    );
  } catch {
    // Ignore transient delete failures
  }
}

export interface StoredMediaAsset {
  id: string;
  label: string;
  url: string;
  category?: string;
  createdAtMs?: number;
}

export interface StoreState {
  banners?: Record<string, unknown>[];
  bannersCleared?: boolean;
  products?: Record<string, unknown>[];
  productsCleared?: boolean;
  media?: StoredMediaAsset[];
  mediaCleared?: boolean;
  vouchers?: unknown[];
  settings?: Record<string, unknown>;
  updatedAtMs?: number;
}

const CONFIG_RAW_ID = 'store-state.json';

function getConfigPublicId(cfg: CloudinaryConfig): string {
  return `${cfg.folder}/config/${CONFIG_RAW_ID}`;
}

function encodePublicIdPath(publicId: string): string {
  return publicId
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function isValidStoreStateObject(value: unknown): value is StoreState {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function getStateTimestamp(state: StoreState): number {
  return typeof state.updatedAtMs === 'number' && Number.isFinite(state.updatedAtMs)
    ? state.updatedAtMs
    : 0;
}

interface RawConfigCache {
  publicId: string;
  version: number;
  state: StoreState;
}
let rawConfigCache: RawConfigCache | null = null;

export async function runWithTimeout<T>(promise: Promise<T>, timeoutMs = 1500): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchStoreStateCandidate(
  cfg: CloudinaryConfig,
  candidateId: string,
  basic: string,
): Promise<{ publicId: string; version: number; state: StoreState } | null> {
  const encodedId = encodePublicIdPath(candidateId);

  // Query Cloudinary Admin API first to get the exact latest version and bypass stale raw CDN caches
  try {
    const metaRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/resources/raw/upload/${encodedId}`,
      {
        headers: { Authorization: `Basic ${basic}` },
        cache: 'no-store',
      },
    );
    if (metaRes.ok) {
      const meta = (await metaRes.json()) as {
        public_id?: string;
        version?: number;
        secure_url?: string;
      };
      const resolvedId =
        typeof meta.public_id === 'string' && meta.public_id.trim()
          ? meta.public_id.trim()
          : candidateId;
      const version = typeof meta.version === 'number' ? meta.version : 0;
      if (
        rawConfigCache &&
        rawConfigCache.publicId === resolvedId &&
        version > 0 &&
        rawConfigCache.version === version
      ) {
        return { publicId: resolvedId, version, state: rawConfigCache.state };
      }
      const versionedUrl =
        meta.secure_url && meta.secure_url.startsWith('https://')
          ? meta.secure_url
          : `https://res.cloudinary.com/${encodeURIComponent(cfg.cloudName)}/raw/upload/${version > 0 ? `v${version}/` : ''}${encodePublicIdPath(resolvedId)}`;
      const dataRes = await fetch(versionedUrl, { cache: 'no-store' });
      if (dataRes.ok) {
        const data = await dataRes.json();
        if (isValidStoreStateObject(data)) {
          return { publicId: resolvedId, version, state: data };
        }
      }
    }
  } catch {
    // Fall back to direct CDN fetch below
  }

  const fallbackUrl = `https://res.cloudinary.com/${encodeURIComponent(cfg.cloudName)}/raw/upload/${encodedId}?t=${Date.now()}`;
  try {
    const res = await fetch(fallbackUrl, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (isValidStoreStateObject(data)) {
        return { publicId: candidateId, version: 0, state: data };
      }
    }
  } catch {
    // Ignore and let caller try next candidate
  }

  return null;
}

export async function readStoreStateFromCloudinary(cfg: CloudinaryConfig): Promise<StoreState> {
  const fullPublicId = getConfigPublicId(cfg);
  const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');

  // Check both full-path public_id (Fixed Folder Mode / new uploads) and root store-state.json (Dynamic Folder Mode)
  const candidates = Array.from(new Set([fullPublicId, CONFIG_RAW_ID]));
  const matches: { publicId: string; version: number; state: StoreState }[] = [];

  const candidateResults = await Promise.all(
    candidates.map((candidateId) => fetchStoreStateCandidate(cfg, candidateId, basic)),
  );
  for (const hit of candidateResults) {
    if (hit) matches.push(hit);
  }

  // Fallback: list raw resources to locate store-state.json if stored under an unexpected folder/prefix
  if (matches.length === 0) {
    try {
      const listRes = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/resources/raw?type=upload&max_results=50`,
        {
          headers: { Authorization: `Basic ${basic}` },
          cache: 'no-store',
        },
      );
      if (listRes.ok) {
        const listData = (await listRes.json()) as {
          resources?: { public_id?: string; version?: number; secure_url?: string }[];
        };
        const rawMatches = (Array.isArray(listData.resources) ? listData.resources : []).filter(
          (r) => {
            const id = String(r.public_id || '').trim();
            return id === CONFIG_RAW_ID || id.endsWith(`/${CONFIG_RAW_ID}`);
          },
        );
        for (const r of rawMatches) {
          const url =
            typeof r.secure_url === 'string' && r.secure_url.startsWith('https://')
              ? r.secure_url
              : '';
          if (!url) continue;
          try {
            const dataRes = await fetch(url, { cache: 'no-store' });
            if (dataRes.ok) {
              const data = await dataRes.json();
              if (isValidStoreStateObject(data)) {
                matches.push({
                  publicId: String(r.public_id || '').trim() || CONFIG_RAW_ID,
                  version: typeof r.version === 'number' ? r.version : 0,
                  state: data,
                });
              }
            }
          } catch {
            // Try next matching raw resource
          }
        }
      }
    } catch {
      // Ignore listing failure and fall back to cache if available
    }
  }

  if (matches.length === 0) {
    return rawConfigCache?.state ?? {};
  }

  matches.sort((a, b) => {
    const timeDiff = getStateTimestamp(b.state) - getStateTimestamp(a.state);
    if (timeDiff !== 0) return timeDiff;
    if (b.version !== a.version) return b.version - a.version;
    return a.publicId === fullPublicId ? -1 : b.publicId === fullPublicId ? 1 : 0;
  });

  const best = matches[0];
  if (best.version > 0) {
    rawConfigCache = best;
  }
  return best.state;
}

export async function writeStoreStateToCloudinary(
  next: StoreState,
  cfg: CloudinaryConfig,
): Promise<StoreState> {
  const stamped: StoreState = { ...next, updatedAtMs: Date.now() };
  const publicId = getConfigPublicId(cfg);
  const timestamp = String(Math.floor(Date.now() / 1000));
  // Omit separate `folder` param and pass full `public_id` so Fixed & Dynamic Folder Mode store at the exact same path
  const signature = signCloudinaryParams(
    {
      invalidate: 'true',
      overwrite: 'true',
      public_id: publicId,
      timestamp,
    },
    cfg.apiSecret,
  );
  const jsonBase64 = Buffer.from(JSON.stringify(stamped), 'utf8').toString('base64');
  const dataUri = `data:application/json;base64,${jsonBase64}`;

  const form = new URLSearchParams();
  form.set('file', dataUri);
  form.set('api_key', cfg.apiKey);
  form.set('timestamp', timestamp);
  form.set('public_id', publicId);
  form.set('overwrite', 'true');
  form.set('invalidate', 'true');
  form.set('signature', signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/raw/upload`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(extractCloudinaryErrorMessage(text, res.status, cfg));
  }
  try {
    const uploaded = (await res.json()) as { public_id?: string; version?: number };
    const storedId =
      typeof uploaded.public_id === 'string' && uploaded.public_id.trim()
        ? uploaded.public_id.trim()
        : publicId;
    if (typeof uploaded.version === 'number' && uploaded.version > 0) {
      rawConfigCache = { publicId: storedId, version: uploaded.version, state: stamped };
    } else {
      rawConfigCache = null;
    }
  } catch {
    rawConfigCache = null;
  }
  return stamped;
}

export async function listCloudinaryFolderAssets(cfg: CloudinaryConfig): Promise<StoredMediaAsset[]> {
  const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');
  const mapResources = (
    resources: {
      public_id?: string;
      secure_url?: string;
      created_at?: string;
      display_name?: string;
      asset_folder?: string;
    }[],
  ): StoredMediaAsset[] =>
    resources
      .filter((r) => typeof r.secure_url === 'string' && r.secure_url.startsWith('https://'))
      .map((r) => {
        const publicId = String(r.public_id || '');
        const assetFolder = String(r.asset_folder || '');
        const labelSource = r.display_name || publicId.split('/').pop() || 'Cloudinary Image';
        const safeId =
          `cld_${publicId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `cld_${Date.now()}`;
        return {
          id: safeId,
          label: String(labelSource).replace(/[_-]+/g, ' ').slice(0, 120),
          url: String(r.secure_url),
          category:
            publicId.includes('/sellers/') || assetFolder.includes('/sellers')
              ? 'Sellers'
              : 'Banners',
          createdAtMs: r.created_at ? Date.parse(r.created_at) || Date.now() : Date.now(),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/resources/image?type=upload&prefix=${encodeURIComponent(`${cfg.folder}/`)}&max_results=100`;
  const res = await fetch(endpoint, { headers: { Authorization: `Basic ${basic}` }, cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(extractCloudinaryErrorMessage(text, res.status, cfg));
  }
  const data = (await res.json()) as {
    resources?: {
      public_id?: string;
      secure_url?: string;
      created_at?: string;
      display_name?: string;
      asset_folder?: string;
    }[];
  };
  const prefixItems = mapResources(Array.isArray(data.resources) ? data.resources : []);
  if (prefixItems.length > 0) return prefixItems;

  // Dynamic Folder Mode fallback: check recently uploaded assets placed in cfg.folder via asset_folder
  const fallbackRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/resources/image?type=upload&max_results=100`,
    { headers: { Authorization: `Basic ${basic}` }, cache: 'no-store' },
  );
  if (!fallbackRes.ok) return [];
  const fallbackData = (await fallbackRes.json()) as {
    resources?: {
      public_id?: string;
      secure_url?: string;
      created_at?: string;
      display_name?: string;
      asset_folder?: string;
    }[];
  };
  const matched = (Array.isArray(fallbackData.resources) ? fallbackData.resources : []).filter(
    (r) => {
      const publicId = String(r.public_id || '');
      const assetFolder = String(r.asset_folder || '');
      return (
        publicId.startsWith(`${cfg.folder}/`) ||
        assetFolder === cfg.folder ||
        assetFolder.startsWith(`${cfg.folder}/`)
      );
    },
  );
  return mapResources(matched);
}

export function isSafeImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('data:image/')) return DATA_URL_RE.test(trimmed);
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function materializeImageUrl(
  rawUrl: unknown,
  subfolder: string,
  cfg: CloudinaryConfig,
): Promise<string> {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    const saved = await uploadImageDataUrlToCloudinary(trimmed, subfolder, cfg);
    return saved.url;
  }
  return isSafeImageUrl(trimmed) ? trimmed : '';
}

export function collectReferencedImageUrls(state: StoreState): Set<string> {
  const refs = new Set<string>();
  const add = (url: unknown) => {
    if (typeof url === 'string' && url.trim()) refs.add(url.trim());
  };
  if (Array.isArray(state.media)) state.media.forEach((m) => add(m.url));
  if (Array.isArray(state.banners)) state.banners.forEach((b) => add(b.image));
  if (Array.isArray(state.products)) {
    state.products.forEach((p) => {
      add(p.image);
      if (Array.isArray(p.images)) p.images.forEach(add);
    });
  }
  return refs;
}

export async function sanitizeMediaItem(
  raw: unknown,
  cfg: CloudinaryConfig,
): Promise<StoredMediaAsset | null> {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const url = await materializeImageUrl(obj.url, 'library', cfg);
  if (!url) return null;
  const safeId =
    String(obj.id || `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 120) || `img-${Date.now()}`;
  return {
    id: safeId,
    label: String(obj.label || 'Uploaded Image').slice(0, 120),
    url,
    ...(obj.category ? { category: String(obj.category).slice(0, 60) } : {}),
    createdAtMs: typeof obj.createdAtMs === 'number' ? obj.createdAtMs : Date.now(),
  };
}

export async function sanitizeBannerItem(
  raw: unknown,
  cfg: CloudinaryConfig,
): Promise<Record<string, unknown> | null> {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const safeId =
    String(obj.id || `slide-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) ||
    `slide-${Date.now()}`;
  return {
    id: safeId,
    eyebrow: String(obj.eyebrow || '').slice(0, 120),
    title: String(obj.title || '').slice(0, 200),
    subtitle: String(obj.subtitle || '').slice(0, 500),
    ctaLabel: String(obj.ctaLabel || 'Shop Now').slice(0, 80),
    filterCategory: String(obj.filterCategory || 'All').slice(0, 80),
    ...(typeof obj.onlyFlash === 'boolean' ? { onlyFlash: obj.onlyFlash } : {}),
    image: await materializeImageUrl(obj.image, 'banners', cfg),
    accentBg: String(obj.accentBg || 'from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent').slice(
      0,
      160,
    ),
  };
}

export async function sanitizeProductItem(
  raw: unknown,
  cfg: CloudinaryConfig,
): Promise<Record<string, unknown> | null> {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const safeId =
    String(obj.id || `prod-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) ||
    `prod-${Date.now()}`;
  const rawImages = Array.isArray(obj.images)
    ? (
        await Promise.all(
          obj.images.slice(0, 20).map((u) => materializeImageUrl(u, 'products', cfg)),
        )
      ).filter(Boolean)
    : [];
  const primaryImage = (await materializeImageUrl(obj.image, 'products', cfg)) || rawImages[0] || '';
  const mergedImages = Array.from(new Set([primaryImage, ...rawImages].filter(Boolean)));
  const product: Record<string, unknown> = {
    id: safeId,
    name: String(obj.name || 'Untitled Product').slice(0, 160),
    brand: String(obj.brand || 'UGASHOPA').slice(0, 100),
    category: String(obj.category || 'Clothes').slice(0, 80),
    price: Math.max(0, Number(obj.price || 0)),
    image: primaryImage,
    description: String(obj.description || '').slice(0, 4000),
    specs: Array.isArray(obj.specs) ? obj.specs.slice(0, 30) : [],
    rating: typeof obj.rating === 'number' ? Math.min(5, Math.max(0, obj.rating)) : 4.8,
    reviewCount: typeof obj.reviewCount === 'number' ? Math.max(0, obj.reviewCount) : 0,
    stock: Math.max(0, Number(obj.stock || 0)),
    initialStock: Math.max(0, Number(obj.initialStock || obj.stock || 0)),
    isFlashSale: Boolean(obj.isFlashSale),
    isOfficialStore: obj.isOfficialStore !== undefined ? Boolean(obj.isOfficialStore) : true,
    isExpress: Boolean(obj.isExpress),
  };
  if (obj.audience === 'Ladies' || obj.audience === 'Men' || obj.audience === 'Unisex') {
    product.audience = obj.audience;
  }
  if (typeof obj.discountPercent === 'number' && obj.discountPercent >= 0) {
    product.discountPercent = obj.discountPercent;
  }
  if (mergedImages.length > 0) product.images = mergedImages;
  if (Array.isArray(obj.variants) && obj.variants.length > 0) {
    product.variants = obj.variants.slice(0, 25);
  }
  return product;
}

export { MAX_DATA_ITEMS };

// --- Firebase Auth RS256 ID Token Verification (Auth only — zero Firebase Storage!) ---
interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}
let certCache: CertCache = { certs: {}, expiresAtMs: 0 };

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  if (Date.now() < certCache.expiresAtMs && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!res.ok) throw new Error(`Auth cert fetch failed (${res.status})`);
  const cc = res.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const ttlSec = match ? Math.min(3600, Math.max(300, Number(match[1]))) : 1800;
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expiresAtMs: Date.now() + ttlSec * 1000 };
  return certs;
}

function decodeBase64Url(input: string): Buffer {
  const norm = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  return Buffer.from(norm + pad, 'base64');
}

export async function verifyBearerUser(
  req: ApiRequest,
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch) return null;
  const token = bearerMatch[1].trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8'));
    payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    payload.aud !== FIREBASE_PROJECT_ID ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 60
  ) {
    return null;
  }

  const certs = await getGoogleSecureTokenCerts();
  const cert = certs[header.kid];
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  if (!verifier.verify(cert, decodeBase64Url(parts[2]))) return null;

  return {
    uid: payload.sub,
    email: String(payload.email || ''),
    emailVerified: payload.email_verified === true,
  };
}

export async function isAuthorizedAdmin(req: ApiRequest): Promise<boolean> {
  try {
    const user = await verifyBearerUser(req);
    return Boolean(user && user.email.toLowerCase() === ADMIN_EMAIL && user.emailVerified);
  } catch {
    return false;
  }
}

export async function requireAdmin(req: ApiRequest, res: ApiResponse): Promise<boolean> {
  try {
    const user = await verifyBearerUser(req);
    if (!user) {
      sendJson(res, 401, { error: 'Admin sign-in required.' });
      return false;
    }
    if (user.email.toLowerCase() !== ADMIN_EMAIL || !user.emailVerified) {
      sendJson(res, 403, { error: 'Only the verified store admin can perform this action.' });
      return false;
    }
    return true;
  } catch {
    sendJson(res, 401, { error: 'Could not verify admin session.' });
    return false;
  }
}

export async function requireSignedInUser(req: ApiRequest, res: ApiResponse): Promise<boolean> {
  try {
    const user = await verifyBearerUser(req);
    if (!user) {
      sendJson(res, 401, { error: 'Please sign in to upload images.' });
      return false;
    }
    return true;
  } catch {
    sendJson(res, 401, { error: 'Could not verify session.' });
    return false;
  }
}
