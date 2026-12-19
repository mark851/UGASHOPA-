import {
  applyCors,
  type ApiRequest,
  type ApiResponse,
  getCloudinaryConfig,
  listCloudinaryFolderAssets,
  MAX_DATA_ITEMS,
  readStoreStateFromCloudinary,
  requireAdmin,
  sendJson,
  writeStoreStateToCloudinary,
} from '../_cloudinary.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'GET, OPTIONS')) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!(await requireAdmin(req, res))) return;
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    sendJson(res, 503, {
      error:
        'Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Vercel Environment Variables.',
    });
    return;
  }
  try {
    const assets = await listCloudinaryFolderAssets(cfg);
    const current = await readStoreStateFromCloudinary(cfg);
    const existing = Array.isArray(current.media) ? current.media : [];
    const seenUrls = new Set(existing.map((m) => m.url));
    const merged = [...existing, ...assets.filter((a) => !seenUrls.has(a.url))].slice(
      0,
      MAX_DATA_ITEMS,
    );
    const saved = await writeStoreStateToCloudinary(
      { ...current, media: merged, mediaCleared: merged.length === 0 },
      cfg,
    );
    sendJson(res, 200, { media: saved.media || [], importedCount: merged.length - existing.length });
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : 'Failed to sync images from Cloudinary.',
    });
  }
}
