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

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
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

interface VerifiedAdminClaims {
  uid: string;
  email: string;
}

async function verifyFirebaseAdminToken(token: string): Promise<VerifiedAdminClaims | null> {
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
  const validSig = verifier.verify(cert, decodeBase64Url(parts[2]));
  if (!validSig) return null;

  if (payload.email !== ADMIN_EMAIL || payload.email_verified !== true) {
    return null;
  }

  return { uid: payload.sub, email: payload.email };
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin sign-in required to upload or update images.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing admin token.' });
    return;
  }
  try {
    const claims = await verifyFirebaseAdminToken(token);
    if (!claims) {
      res.status(403).json({ error: 'Only the verified store admin can perform this action.' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'Could not verify admin session. Please sign in again.' });
  }
}

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38
  ) {
    return 'gif';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function saveImageDataUrlToDisk(dataUrl: string): { url: string; filename: string; size: number } {
  const match = dataUrl.trim().match(DATA_URL_RE);
  if (!match) {
    throw new Error('Only JPEG, PNG, WebP, or GIF images are allowed.');
  }
  const declaredExt = MIME_TO_EXT[match[1].toLowerCase()];
  const base64Body = match[2];
  const buf = Buffer.from(base64Body, 'base64');
  if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }
  const detectedExt = detectImageExtension(buf);
  if (!detectedExt) {
    throw new Error('Uploaded file does not match a valid image format.');
  }
  const ext = detectedExt || declaredExt;
  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
  const filename = `${hash}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  if (!fs.existsSync(targetPath)) {
    fs.writeFileSync(targetPath, buf);
  }
  return { url: `/uploads/${filename}`, filename, size: buf.length };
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

function materializeImageUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    return saveImageDataUrlToDisk(trimmed).url;
  }
  return isSafeImageUrl(trimmed) ? trimmed : '';
}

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

function readStoreState(): StoreState {
  try {
    if (!fs.existsSync(STORE_STATE_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(STORE_STATE_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as StoreState) : {};
  } catch {
    return {};
  }
}

function writeStoreState(next: StoreState): StoreState {
  const stamped: StoreState = { ...next, updatedAtMs: Date.now() };
  const tmpFile = `${STORE_STATE_FILE}.tmp`;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(tmpFile, JSON.stringify(stamped, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_STATE_FILE);
  return stamped;
}

function collectReferencedUploadFilenames(state: StoreState): Set<string> {
  const refs = new Set<string>();
  const addUrl = (url: unknown) => {
    if (typeof url !== 'string') return;
    if (url.startsWith('/uploads/')) {
      const name = url.slice('/uploads/'.length);
      if (SAFE_FILENAME_RE.test(name)) refs.add(name);
    }
  };
  if (Array.isArray(state.media)) {
    state.media.forEach((m) => addUrl(m.url));
  }
  if (Array.isArray(state.banners)) {
    state.banners.forEach((b) => addUrl(b.image));
  }
  if (Array.isArray(state.products)) {
    state.products.forEach((p) => {
      addUrl(p.image);
      if (Array.isArray(p.images)) p.images.forEach(addUrl);
    });
  }
  return refs;
}

function deleteUploadFileIfUnreferenced(filename: string, state: StoreState) {
  if (!SAFE_FILENAME_RE.test(filename)) return;
  const refs = collectReferencedUploadFilenames(state);
  if (refs.has(filename)) return;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) return;
  if (fs.existsSync(targetPath)) {
    try {
      fs.unlinkSync(targetPath);
    } catch {
      // Ignore cleanup failure
    }
  }
}

function sanitizeMediaItem(raw: unknown): StoredMediaAsset | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const url = materializeImageUrl(obj.url);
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

function sanitizeBannerItem(raw: unknown): StoredBanner | null {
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
    image: materializeImageUrl(obj.image),
    accentBg: String(obj.accentBg || 'from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent').slice(
      0,
      160,
    ),
  };
}

function sanitizeProductItem(raw: unknown): StoredProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const safeId =
    String(obj.id || `prod-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) ||
    `prod-${Date.now()}`;
  const rawImages = Array.isArray(obj.images)
    ? obj.images.slice(0, 20).map(materializeImageUrl).filter(Boolean)
    : [];
  const primaryImage = materializeImageUrl(obj.image) || rawImages[0] || '';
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

  // Serve real uploaded images safely from data/uploads/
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
    res.setHeader('Content-Type', EXT_TO_CONTENT_TYPE[ext] || 'application/octet-stream');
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

  // Direct image upload endpoint (no Firebase Storage / Firestore)
  app.post('/api/uploads', express.json({ limit: '10mb' }), requireAdmin, (req, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      if (!dataUrl) {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }
      const saved = saveImageDataUrlToDisk(dataUrl);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save uploaded image.',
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

  // Storefront config (banners, products, image library, vouchers, settings) — zero Firebase dependency
  app.get('/api/store-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(readStoreState());
  });

  app.put('/api/store-config', express.json({ limit: '16mb' }), requireAdmin, (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const current = readStoreState();
      const next: StoreState = { ...current };

      if (Array.isArray(body.media)) {
        next.media = body.media
          .slice(0, MAX_DATA_ITEMS)
          .map(sanitizeMediaItem)
          .filter((item): item is StoredMediaAsset => item !== null);
        next.mediaCleared =
          typeof body.mediaCleared === 'boolean' ? body.mediaCleared : next.media.length === 0;
      } else if (typeof body.mediaCleared === 'boolean') {
        next.mediaCleared = body.mediaCleared;
        if (body.mediaCleared) next.media = [];
      }

      if (Array.isArray(body.banners)) {
        next.banners = body.banners
          .slice(0, 40)
          .map(sanitizeBannerItem)
          .filter((item): item is StoredBanner => item !== null);
        next.bannersCleared =
          typeof body.bannersCleared === 'boolean' ? body.bannersCleared : next.banners.length === 0;
      } else if (typeof body.bannersCleared === 'boolean') {
        next.bannersCleared = body.bannersCleared;
        if (body.bannersCleared) next.banners = [];
      }

      if (Array.isArray(body.products)) {
        next.products = body.products
          .slice(0, MAX_DATA_ITEMS)
          .map(sanitizeProductItem)
          .filter((item): item is StoredProduct => item !== null);
        next.productsCleared =
          typeof body.productsCleared === 'boolean'
            ? body.productsCleared
            : next.products.length === 0;
      } else if (typeof body.productsCleared === 'boolean') {
        next.productsCleared = body.productsCleared;
        if (body.productsCleared) next.products = [];
      }

      if (Array.isArray(body.vouchers)) {
        next.vouchers = body.vouchers.slice(0, 60);
      }

      if (body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)) {
        next.settings = body.settings as Record<string, unknown>;
      }

      const prevRefs = collectReferencedUploadFilenames(current);
      const saved = writeStoreState(next);
      const nextRefs = collectReferencedUploadFilenames(saved);
      prevRefs.forEach((filename) => {
        if (!nextRefs.has(filename)) {
          deleteUploadFileIfUnreferenced(filename, saved);
        }
      });

      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save storefront configuration.',
      });
    }
  });

  app.post('/api/media', express.json({ limit: '10mb' }), requireAdmin, (req, res) => {
    try {
      const current = readStoreState();
      const existingMedia = Array.isArray(current.media) ? current.media : [];
      const sanitized = sanitizeMediaItem({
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
      const saved = writeStoreState({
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

  app.delete('/api/media/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    const current = readStoreState();
    const existingMedia = Array.isArray(current.media) ? current.media : [];
    const removed = existingMedia.filter((m) => m.id === id);
    const nextMedia = existingMedia.filter((m) => m.id !== id);
    const saved = writeStoreState({
      ...current,
      media: nextMedia,
      mediaCleared: nextMedia.length === 0,
    });
    removed.forEach((m) => {
      if (m.url.startsWith('/uploads/')) {
        deleteUploadFileIfUnreferenced(m.url.slice('/uploads/'.length), saved);
      }
    });
    res.json({ ok: true, media: saved.media || [], mediaCleared: Boolean(saved.mediaCleared) });
  });

  app.delete('/api/media', requireAdmin, (_req, res) => {
    const current = readStoreState();
    const existingMedia = Array.isArray(current.media) ? current.media : [];
    const saved = writeStoreState({
      ...current,
      media: [],
      mediaCleared: true,
    });
    existingMedia.forEach((m) => {
      if (m.url.startsWith('/uploads/')) {
        deleteUploadFileIfUnreferenced(m.url.slice('/uploads/'.length), saved);
      }
    });
    res.json({ ok: true, media: [], mediaCleared: true });
  });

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
    console.log(`UGASHOPA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start UGASHOPA server:', err);
  process.exit(1);
});
