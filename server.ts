import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_STATE_FILE = path.resolve(DATA_DIR, 'store-state.json');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const ADMIN_EMAIL = 'makabalasamuel0@gmail.com';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_DATA_ITEMS = 300;
const SAFE_FILENAME_RE = /^[a-f0-9-]+\.(jpg|png|webp|gif)$/;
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

const ANDROID_FILES: Record<string, { src: string; contentType: string; filename: string }> = {
  '/downloads/ugashopa.apk': {
    src: 'src/ugashopa.apk',
    contentType: 'application/vnd.android.package-archive',
    filename: 'ugashopa.apk',
  },
  '/downloads/ugashopa.aab': {
    src: 'src/ugashopa.aab',
    contentType: 'application/octet-stream',
    filename: 'ugashopa.aab',
  },
};

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// --- Cloudinary Configuration (server-side only via process.env) ---
interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

interface CloudinaryDiagnostics {
  configured: boolean;
  provider: 'cloudinary' | 'local';
  missing: string[];
  wrongPrefixKeys: string[];
  malformedUrl: boolean;
}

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

function getCloudinaryConfig(): CloudinaryConfig | null {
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

function getCloudinaryDiagnostics(): CloudinaryDiagnostics {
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

async function verifyCloudinaryConnection(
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
    // Strip optional transformation/version segments until v<digits>/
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

async function uploadBufferToCloudinary(
  buf: Buffer,
  ext: 'jpg' | 'png' | 'webp' | 'gif',
  subfolder: string,
  cfg: CloudinaryConfig,
): Promise<{ url: string; filename: string; size: number; provider: 'cloudinary'; publicId: string }> {
  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
  const safeSubfolder = subfolder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '');
  const targetFolder = safeSubfolder ? `${cfg.folder}/${safeSubfolder}` : cfg.folder;
  const fullPublicId = `${targetFolder}/${hash}`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  // Omit separate `folder` param and pass full `public_id` so Fixed & Dynamic Folder Mode store at the exact same path
  const paramsToSign: Record<string, string> = {
    overwrite: 'true',
    public_id: fullPublicId,
    timestamp,
  };
  const signature = signCloudinaryParams(paramsToSign, cfg.apiSecret);
  const dataUri = `data:${EXT_TO_MIME[ext]};base64,${buf.toString('base64')}`;

  const form = new URLSearchParams();
  form.set('file', dataUri);
  form.set('api_key', cfg.apiKey);
  form.set('timestamp', timestamp);
  form.set('public_id', fullPublicId);
  form.set('overwrite', 'true');
  form.set('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(extractCloudinaryErrorMessage(text, res.status, cfg));
  }

  const data = (await res.json()) as { secure_url?: string; public_id?: string; bytes?: number };
  if (!data.secure_url || !data.secure_url.startsWith('https://')) {
    throw new Error('Cloudinary did not return a secure image URL.');
  }

  return {
    url: data.secure_url,
    filename: `${hash}.${ext}`,
    size: typeof data.bytes === 'number' ? data.bytes : buf.length,
    provider: 'cloudinary',
    publicId: data.public_id || fullPublicId,
  };
}

async function destroyCloudinaryAssetByUrl(url: string, cfg: CloudinaryConfig): Promise<void> {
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
    await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
  } catch {
    // Ignore transient Cloudinary delete failures
  }
}

async function listCloudinaryFolderAssets(cfg: CloudinaryConfig): Promise<StoredMediaAsset[]> {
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
          `cld_${publicId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) ||
          `cld_${Date.now()}`;
        const category =
          publicId.includes('/sellers/') || assetFolder.includes('/sellers') ? 'Sellers' : 'Banners';
        return {
          id: safeId,
          label: String(labelSource).replace(/[_-]+/g, ' ').slice(0, 120),
          url: String(r.secure_url),
          category,
          createdAtMs: r.created_at ? Date.parse(r.created_at) || Date.now() : Date.now(),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/resources/image?type=upload&prefix=${encodeURIComponent(`${cfg.folder}/`)}&max_results=100`;
  const res = await fetch(endpoint, {
    headers: { Authorization: `Basic ${basic}` },
    cache: 'no-store',
  });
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

// --- Firebase Auth RS256 ID Token Verification (Auth only — zero Firebase Storage!) ---
let firebaseProjectId = 'gen-lang-client-0494510816';
try {
  const cfgPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (parsed.projectId) {
      firebaseProjectId = parsed.projectId;
    }
  }
} catch {
  // Use default project ID when config file is absent
}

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
  if (!res.ok) {
    throw new Error(`Failed to fetch public auth certificates (${res.status})`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(3600, Math.max(300, Number(maxAgeMatch[1]))) : 1800;
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expiresAtMs: Date.now() + ttlSec * 1000 };
  return certs;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

interface VerifiedUserClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseToken(token: string): Promise<VerifiedUserClaims | null> {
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

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.iss !== `https://securetoken.google.com/${firebaseProjectId}` ||
    payload.aud !== firebaseProjectId ||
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

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token || null;
}

async function isAuthorizedAdmin(req: Request): Promise<boolean> {
  const token = extractBearerToken(req);
  if (!token) return false;
  try {
    const claims = await verifyFirebaseToken(token);
    return Boolean(claims && claims.email.toLowerCase() === ADMIN_EMAIL && claims.emailVerified);
  } catch {
    return false;
  }
}

async function requireSignedInUser(req: Request, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to upload images.' });
    return;
  }
  try {
    const claims = await verifyFirebaseToken(token);
    if (!claims) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'Could not verify your session. Please sign in again.' });
  }
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin sign-in required to upload or update images.' });
    return;
  }
  try {
    const claims = await verifyFirebaseToken(token);
    if (!claims || claims.email.toLowerCase() !== ADMIN_EMAIL || !claims.emailVerified) {
      res.status(403).json({ error: 'Only the verified store admin can perform this action.' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'Could not verify admin session. Please sign in again.' });
  }
}

// --- Image Validation & Storage Helpers (Cloudinary primary, local disk fallback) ---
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

function parseValidatedImageDataUrl(dataUrl: string): { buf: Buffer; ext: 'jpg' | 'png' | 'webp' | 'gif' } {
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
  return { buf, ext: detectedExt || declaredExt };
}

async function storeImageDataUrl(
  dataUrl: string,
  subfolder = '',
): Promise<{ url: string; filename: string; size: number; provider: 'cloudinary' | 'local' }> {
  const { buf, ext } = parseValidatedImageDataUrl(dataUrl);
  const cloudinaryCfg = getCloudinaryConfig();
  if (cloudinaryCfg) {
    const uploaded = await uploadBufferToCloudinary(buf, ext, subfolder, cloudinaryCfg);
    return {
      url: uploaded.url,
      filename: uploaded.filename,
      size: uploaded.size,
      provider: 'cloudinary',
    };
  }

  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
  const filename = `${hash}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  if (!fs.existsSync(targetPath)) {
    fs.writeFileSync(targetPath, buf);
  }
  return { url: `/uploads/${filename}`, filename, size: buf.length, provider: 'local' };
}

function isSafeImageUrl(url: unknown): url is string {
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

async function materializeImageUrl(rawUrl: unknown, subfolder = ''): Promise<string> {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    const saved = await storeImageDataUrl(trimmed, subfolder);
    return saved.url;
  }
  return isSafeImageUrl(trimmed) ? trimmed : '';
}

// --- Store State Persistence ---
interface StoredMediaAsset {
  id: string;
  label: string;
  url: string;
  category?: string;
  createdAtMs?: number;
}

interface StoredBanner {
  id: string;
  image?: string;
  [key: string]: unknown;
}

interface StoredProduct {
  id: string;
  image?: string;
  images?: string[];
  [key: string]: unknown;
}

interface StoreState {
  banners?: StoredBanner[];
  bannersCleared?: boolean;
  products?: StoredProduct[];
  productsCleared?: boolean;
  media?: StoredMediaAsset[];
  mediaCleared?: boolean;
  vouchers?: unknown[];
  settings?: Record<string, unknown>;
  updatedAtMs?: number;
}

const CONFIG_RAW_ID = 'store-state.json';

interface RawConfigCache {
  publicId: string;
  version: number;
  state: StoreState;
}
let rawConfigCache: RawConfigCache | null = null;

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs = 1500): Promise<T | undefined> {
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

async function fetchStoreStateCandidate(
  cfg: CloudinaryConfig,
  candidateId: string,
  basic: string,
): Promise<{ publicId: string; version: number; state: StoreState } | null> {
  const encodedId = encodePublicIdPath(candidateId);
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

  const url = `https://res.cloudinary.com/${encodeURIComponent(cfg.cloudName)}/raw/upload/${encodedId}?t=${Date.now()}`;
  try {
    const res = await fetch(url, { cache: 'no-store' });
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

async function readStoreState(): Promise<StoreState> {
  const cfg = getCloudinaryConfig();
  if (cfg) {
    const fullPublicId = `${cfg.folder}/config/${CONFIG_RAW_ID}`;
    const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');
    const candidates = Array.from(new Set([fullPublicId, CONFIG_RAW_ID]));
    const matches: { publicId: string; version: number; state: StoreState }[] = [];

    const candidateResults = await Promise.all(
      candidates.map((candidateId) => fetchStoreStateCandidate(cfg, candidateId, basic)),
    );
    for (const hit of candidateResults) {
      if (hit) matches.push(hit);
    }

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
        // Ignore listing failure and fall back to cache
      }
    }

    if (matches.length > 0) {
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

    return rawConfigCache?.state ?? {};
  }
  try {
    if (!fs.existsSync(STORE_STATE_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(STORE_STATE_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as StoreState) : {};
  } catch {
    return {};
  }
}

async function writeStoreState(next: StoreState): Promise<StoreState> {
  const stamped: StoreState = { ...next, updatedAtMs: Date.now() };
  const cfg = getCloudinaryConfig();
  if (cfg) {
    const publicId = `${cfg.folder}/config/${CONFIG_RAW_ID}`;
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
    const form = new URLSearchParams();
    form.set('file', `data:application/json;base64,${jsonBase64}`);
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

  const tmpFile = `${STORE_STATE_FILE}.tmp`;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(tmpFile, JSON.stringify(stamped, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_STATE_FILE);
  return stamped;
}

function collectReferencedImageUrls(state: StoreState): Set<string> {
  const refs = new Set<string>();
  const addUrl = (url: unknown) => {
    if (typeof url === 'string' && url.trim()) refs.add(url.trim());
  };
  if (Array.isArray(state.media)) state.media.forEach((m) => addUrl(m.url));
  if (Array.isArray(state.banners)) state.banners.forEach((b) => addUrl(b.image));
  if (Array.isArray(state.products)) {
    state.products.forEach((p) => {
      addUrl(p.image);
      if (Array.isArray(p.images)) p.images.forEach(addUrl);
    });
  }
  return refs;
}

async function deleteImageUrlIfUnreferenced(url: string, state: StoreState) {
  const refs = collectReferencedImageUrls(state);
  if (refs.has(url)) return;

  if (url.startsWith('/uploads/')) {
    const filename = url.slice('/uploads/'.length);
    if (!SAFE_FILENAME_RE.test(filename)) return;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) return;
    if (fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch {
        // Ignore cleanup failure
      }
    }
    return;
  }

  const cloudinaryCfg = getCloudinaryConfig();
  if (cloudinaryCfg && url.startsWith('https://res.cloudinary.com/')) {
    await destroyCloudinaryAssetByUrl(url, cloudinaryCfg);
  }
}

async function sanitizeMediaItem(raw: unknown): Promise<StoredMediaAsset | null> {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const url = await materializeImageUrl(obj.url, 'library');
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

async function sanitizeBannerItem(raw: unknown): Promise<StoredBanner | null> {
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
    image: await materializeImageUrl(obj.image, 'banners'),
    accentBg: String(obj.accentBg || 'from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent').slice(
      0,
      160,
    ),
  };
}

async function sanitizeProductItem(raw: unknown): Promise<StoredProduct | null> {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const safeId =
    String(obj.id || `prod-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) ||
    `prod-${Date.now()}`;
  const rawImages = Array.isArray(obj.images)
    ? (
        await Promise.all(obj.images.slice(0, 20).map((u) => materializeImageUrl(u, 'products')))
      ).filter(Boolean)
    : [];
  const primaryImage = (await materializeImageUrl(obj.image, 'products')) || rawImages[0] || '';
  const mergedImages = Array.from(new Set([primaryImage, ...rawImages].filter(Boolean)));
  const product: StoredProduct = {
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
  if (mergedImages.length > 0) {
    product.images = mergedImages;
  }
  if (Array.isArray(obj.variants) && obj.variants.length > 0) {
    product.variants = obj.variants.slice(0, 25);
  }
  return product;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);

  // Public storage status + admin-only live Cloudinary /ping verification (exposes NO secrets or cloud names)
  app.get('/api/cloudinary/status', async (req, res) => {
    const diagnostics = getCloudinaryDiagnostics();
    res.setHeader('Cache-Control', 'no-store');
    if (String(req.query.verify || '').trim() === '1') {
      const cfg = getCloudinaryConfig();
      if (!cfg) {
        res.json({ ...diagnostics, verified: false });
        return;
      }
      if (!(await isAuthorizedAdmin(req))) {
        res.json(diagnostics);
        return;
      }
      const ping = await verifyCloudinaryConnection(cfg);
      res.json({
        ...diagnostics,
        verified: ping.verified,
        authStatus: ping.authStatus,
        ...(ping.error ? { error: ping.error } : {}),
      });
      return;
    }
    res.json(diagnostics);
  });

  // Admin: sync/list existing images directly from Cloudinary folder
  app.get('/api/cloudinary/resources', requireAdmin, async (_req, res) => {
    const cfg = getCloudinaryConfig();
    if (!cfg) {
      res.status(503).json({
        error: 'Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Settings -> Secrets.',
      });
      return;
    }
    try {
      const assets = await listCloudinaryFolderAssets(cfg);
      const current = await readStoreState();
      const existing = Array.isArray(current.media) ? current.media : [];
      const seenUrls = new Set(existing.map((m) => m.url));
      const merged = [
        ...existing,
        ...assets.filter((a) => !seenUrls.has(a.url)),
      ].slice(0, MAX_DATA_ITEMS);
      const saved = await writeStoreState({
        ...current,
        media: merged,
        mediaCleared: merged.length === 0,
      });
      res.json({ media: saved.media || [], importedCount: merged.length - existing.length });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to sync images from Cloudinary.',
      });
    }
  });

  // Serve local fallback uploaded images safely when Cloudinary is not configured yet
  app.get('/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!SAFE_FILENAME_RE.test(filename)) {
      res.status(400).end('Invalid image filename');
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).end('Image not found');
      return;
    }
    const ext = filename.split('.').pop() || 'jpg';
    res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    fs.createReadStream(filePath).pipe(res);
  });

  // Serve Android APK & AAB binaries
  Object.entries(ANDROID_FILES).forEach(([route, entry]) => {
    app.get(route, (req, res) => {
      const filePath = path.resolve(ROOT_DIR, entry.src);
      if (!fs.existsSync(filePath)) {
        res.status(404).type('text/plain').send('File not found');
        return;
      }
      const stat = fs.statSync(filePath);
      res.setHeader('Content-Type', entry.contentType);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
      res.setHeader('Cache-Control', 'no-cache');
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    });
  });

  // Admin image upload -> Cloudinary (falls back to local disk until Cloudinary secrets are configured)
  app.post('/api/uploads', express.json({ limit: '10mb' }), requireAdmin, async (req, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      const rawFolder = String(req.body?.folder || 'library');
      const subfolder = ['library', 'banners', 'products', 'sellers'].includes(rawFolder)
        ? rawFolder
        : 'library';
      if (!dataUrl) {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }
      const saved = await storeImageDataUrl(dataUrl, subfolder);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to upload image.',
      });
    }
  });

  // Customer Website Seller Center image upload -> Cloudinary (authenticated shoppers/sellers; zero Firebase Storage)
  app.post('/api/uploads/seller', express.json({ limit: '10mb' }), requireSignedInUser, async (req, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      if (!dataUrl) {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }
      const saved = await storeImageDataUrl(dataUrl, 'sellers');
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to upload seller image.',
      });
    }
  });

  app.delete('/api/uploads/:filename', requireAdmin, (req, res) => {
    const filename = String(req.params.filename || '');
    if (!SAFE_FILENAME_RE.test(filename)) {
      res.status(400).json({ error: 'Invalid image filename.' });
      return;
    }
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid path.' });
      return;
    }
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    res.json({ ok: true });
  });

  // Storefront config (banners, products, image library, vouchers, settings)
  app.get('/api/store-config', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await readStoreState());
  });

  const handleSaveStoreConfig = async (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const current = await readStoreState();
      const next: StoreState = { ...current };

      if (body.deleteProductId && typeof body.deleteProductId === 'string') {
        const targetId = body.deleteProductId.trim();
        const existingProducts = Array.isArray(current.products) ? current.products : [];
        next.products = existingProducts.filter((p) => String(p.id || '') !== targetId);
        next.productsCleared = next.products.length === 0;
      } else if (body.upsertProduct && typeof body.upsertProduct === 'object' && !Array.isArray(body.upsertProduct)) {
        const cleanItem = await sanitizeProductItem(body.upsertProduct);
        if (cleanItem) {
          const existingProducts = Array.isArray(current.products) ? current.products : [];
          const exists = existingProducts.some((p) => String(p.id || '') === String(cleanItem.id));
          next.products = exists
            ? existingProducts.map((p) => (String(p.id || '') === String(cleanItem.id) ? cleanItem : p))
            : [cleanItem, ...existingProducts].slice(0, MAX_DATA_ITEMS);
          next.productsCleared = false;
        }
      } else if (Array.isArray(body.products)) {
        const sanitized = await Promise.all(body.products.slice(0, MAX_DATA_ITEMS).map(sanitizeProductItem));
        next.products = sanitized.filter((item): item is StoredProduct => item !== null);
        next.productsCleared =
          typeof body.productsCleared === 'boolean'
            ? body.productsCleared
            : next.products.length === 0;
      } else if (typeof body.productsCleared === 'boolean') {
        next.productsCleared = body.productsCleared;
        if (body.productsCleared) next.products = [];
      }

      if (Array.isArray(body.media)) {
        const sanitized = await Promise.all(body.media.slice(0, MAX_DATA_ITEMS).map(sanitizeMediaItem));
        next.media = sanitized.filter((item): item is StoredMediaAsset => item !== null);
        next.mediaCleared =
          typeof body.mediaCleared === 'boolean' ? body.mediaCleared : next.media.length === 0;
      } else if (typeof body.mediaCleared === 'boolean') {
        next.mediaCleared = body.mediaCleared;
        if (body.mediaCleared) next.media = [];
      }

      if (Array.isArray(body.banners)) {
        const sanitized = await Promise.all(body.banners.slice(0, 40).map(sanitizeBannerItem));
        next.banners = sanitized.filter((item): item is StoredBanner => item !== null);
        next.bannersCleared =
          typeof body.bannersCleared === 'boolean' ? body.bannersCleared : next.banners.length === 0;
      } else if (typeof body.bannersCleared === 'boolean') {
        next.bannersCleared = body.bannersCleared;
        if (body.bannersCleared) next.banners = [];
      }

      if (Array.isArray(body.vouchers)) {
        next.vouchers = body.vouchers.slice(0, 60);
      }

      if (body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)) {
        next.settings = body.settings as Record<string, unknown>;
      }

      const prevRefs = collectReferencedImageUrls(current);
      const saved = await writeStoreState(next);
      const nextRefs = collectReferencedImageUrls(saved);
      const staleUrls = Array.from(prevRefs).filter((url) => !nextRefs.has(url));
      if (staleUrls.length > 0) {
        await runWithTimeout(
          Promise.allSettled(staleUrls.map((url) => deleteImageUrlIfUnreferenced(url, saved))),
          1500,
        );
      }

      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save storefront configuration.',
      });
    }
  };

  app.put('/api/store-config', express.json({ limit: '16mb' }), requireAdmin, handleSaveStoreConfig);
  app.post('/api/store-config', express.json({ limit: '16mb' }), requireAdmin, handleSaveStoreConfig);
  app.patch('/api/store-config', express.json({ limit: '16mb' }), requireAdmin, handleSaveStoreConfig);

  app.delete('/api/store-config', express.json({ limit: '1mb' }), requireAdmin, async (req, res) => {
    try {
      const productId = String(req.query.productId || req.body?.productId || '').trim();
      if (!productId) {
        res.status(400).json({ error: 'productId is required.' });
        return;
      }
      const current = await readStoreState();
      const existingProducts = Array.isArray(current.products) ? current.products : [];
      const nextProducts = existingProducts.filter((p) => String(p.id || '') !== productId);
      const prevRefs = collectReferencedImageUrls(current);
      const saved = await writeStoreState({
        ...current,
        products: nextProducts,
        productsCleared: nextProducts.length === 0,
      });
      const nextRefs = collectReferencedImageUrls(saved);
      await Promise.allSettled(
        Array.from(prevRefs)
          .filter((url) => !nextRefs.has(url))
          .map((url) => deleteImageUrlIfUnreferenced(url, saved)),
      );
      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to delete product.',
      });
    }
  });

  const handleClearMediaLibrary = async (_req: Request, res: Response) => {
    const current = await readStoreState();
    const existingMedia = Array.isArray(current.media) ? current.media : [];
    const saved = await writeStoreState({
      ...current,
      media: [],
      mediaCleared: true,
    });
    await Promise.allSettled(existingMedia.map((m) => deleteImageUrlIfUnreferenced(m.url, saved)));
    res.json({ ok: true, media: [], mediaCleared: true });
  };

  app.post('/api/media', express.json({ limit: '10mb' }), requireAdmin, async (req, res) => {
    try {
      const overrideMethod = String(req.headers['x-http-method-override'] || '').trim().toUpperCase();
      if (overrideMethod === 'DELETE' || String(req.body?._method || '').toUpperCase() === 'DELETE') {
        await handleClearMediaLibrary(req, res);
        return;
      }
      const current = await readStoreState();
      const existingMedia = Array.isArray(current.media) ? current.media : [];
      const sanitized = await sanitizeMediaItem({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: req.body?.label,
        url: req.body?.url,
        category: req.body?.category || 'Banners',
        createdAtMs: Date.now(),
      });
      if (!sanitized) {
        res.status(400).json({ error: 'A valid image file or URL is required.' });
        return;
      }
      const nextMedia = [sanitized, ...existingMedia.filter((m) => m.url !== sanitized.url)].slice(
        0,
        MAX_DATA_ITEMS,
      );
      const saved = await writeStoreState({
        ...current,
        media: nextMedia,
        mediaCleared: false,
      });
      res.status(201).json({ asset: sanitized, media: saved.media || [] });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to add image to library.',
      });
    }
  });

  const handleDeleteMediaById = async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const current = await readStoreState();
    const existingMedia = Array.isArray(current.media) ? current.media : [];
    const removed = existingMedia.filter((m) => m.id === id);
    const nextMedia = existingMedia.filter((m) => m.id !== id);
    const saved = await writeStoreState({
      ...current,
      media: nextMedia,
      mediaCleared: nextMedia.length === 0,
    });
    await Promise.allSettled(removed.map((m) => deleteImageUrlIfUnreferenced(m.url, saved)));
    res.json({ ok: true, media: saved.media || [], mediaCleared: Boolean(saved.mediaCleared) });
  };

  app.delete('/api/media/:id', requireAdmin, handleDeleteMediaById);
  app.post('/api/media/:id', requireAdmin, handleDeleteMediaById);

  app.delete('/api/media', requireAdmin, handleClearMediaLibrary);

  // Redirect bare /admin -> /admin/
  app.use((req, res, next) => {
    if (req.path === '/admin' || req.path === '/admin.html') {
      res.redirect(302, '/admin/');
      return;
    }
    next();
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR, { index: 'index.html' }));
    app.get('/admin/*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'admin', 'index.html'));
    });
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const status = getCloudinaryConfig() ? 'Cloudinary' : 'local fallback (add CLOUDINARY_* secrets for Cloudinary)';
    console.log(`UGASHOPA server listening on http://localhost:${PORT} — image storage: ${status}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start UGASHOPA server:', err);
  process.exit(1);
});
