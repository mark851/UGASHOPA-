import {
  applyCors,
  type ApiRequest,
  type ApiResponse,
  collectReferencedImageUrls,
  destroyCloudinaryAssetByUrl,
  getCloudinaryConfig,
  MAX_DATA_ITEMS,
  readJsonBody,
  readStoreStateFromCloudinary,
  requireAdmin,
  sanitizeMediaItem,
  sendJson,
  writeStoreStateToCloudinary,
} from './_cloudinary.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'POST, DELETE, OPTIONS')) return;
  if (!(await requireAdmin(req, res))) return;
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    sendJson(res, 503, {
      error:
        'Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Vercel Environment Variables.',
    });
    return;
  }

  const overrideMethod =
    String(req.headers['x-http-method-override'] || '').trim().toUpperCase();
  const bodyForMethod = req.method === 'POST' ? await readJsonBody(req) : {};
  const effectiveMethod =
    req.method === 'POST' &&
    (overrideMethod === 'DELETE' || String(bodyForMethod._method || '').toUpperCase() === 'DELETE')
      ? 'DELETE'
      : req.method;

  if (effectiveMethod === 'POST') {
    try {
      const body = bodyForMethod;
      const current = await readStoreStateFromCloudinary(cfg);
      const existingMedia = Array.isArray(current.media) ? current.media : [];
      const sanitized = await sanitizeMediaItem(
        {
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: body.label,
          url: body.url,
          category: body.category || 'Banners',
          createdAtMs: Date.now(),
        },
        cfg,
      );
      if (!sanitized) {
        sendJson(res, 400, { error: 'A valid image file or URL is required.' });
        return;
      }
      const nextMedia = [sanitized, ...existingMedia.filter((m) => m.url !== sanitized.url)].slice(
        0,
        MAX_DATA_ITEMS,
      );
      const saved = await writeStoreStateToCloudinary(
        { ...current, media: nextMedia, mediaCleared: false },
        cfg,
      );
      sendJson(res, 201, { asset: sanitized, media: saved.media || [] });
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Failed to add image to library.',
      });
    }
    return;
  }

  if (effectiveMethod === 'DELETE') {
    try {
      const current = await readStoreStateFromCloudinary(cfg);
      const existingMedia = Array.isArray(current.media) ? current.media : [];
      const saved = await writeStoreStateToCloudinary(
        { ...current, media: [], mediaCleared: true },
        cfg,
      );
      const refs = collectReferencedImageUrls(saved);
      await Promise.allSettled(
        existingMedia
          .filter((m) => !refs.has(m.url) && m.url.startsWith('https://res.cloudinary.com/'))
          .map((m) => destroyCloudinaryAssetByUrl(m.url, cfg)),
      );
      sendJson(res, 200, { ok: true, media: [], mediaCleared: true });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Failed to clear image library.',
      });
    }
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
