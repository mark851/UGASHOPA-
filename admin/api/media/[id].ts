import {
  applyCors,
  type ApiRequest,
  type ApiResponse,
  collectReferencedImageUrls,
  destroyCloudinaryAssetByUrl,
  getCloudinaryConfig,
  readStoreStateFromCloudinary,
  requireAdmin,
  runWithTimeout,
  sendJson,
  writeStoreStateToCloudinary,
} from '../_cloudinary.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'DELETE, POST, OPTIONS')) return;
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!(await requireAdmin(req, res))) return;
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    sendJson(res, 503, { error: 'Cloudinary is not configured yet.' });
    return;
  }
  const rawId = req.query?.id;
  const id = Array.isArray(rawId) ? rawId[0] : String(rawId || '');
  if (!id) {
    sendJson(res, 400, { error: 'Image ID is required.' });
    return;
  }
  try {
    const current = await readStoreStateFromCloudinary(cfg);
    const existingMedia = Array.isArray(current.media) ? current.media : [];
    const removed = existingMedia.filter((m) => m.id === id);
    const nextMedia = existingMedia.filter((m) => m.id !== id);
    const saved = await writeStoreStateToCloudinary(
      { ...current, media: nextMedia, mediaCleared: nextMedia.length === 0 },
      cfg,
    );
    const refs = collectReferencedImageUrls(saved);
    const toDestroy = removed.filter(
      (m) => !refs.has(m.url) && m.url.startsWith('https://res.cloudinary.com/'),
    );
    if (toDestroy.length > 0) {
      await runWithTimeout(
        Promise.allSettled(toDestroy.map((m) => destroyCloudinaryAssetByUrl(m.url, cfg))),
        1500,
      );
    }
    sendJson(res, 200, {
      ok: true,
      media: saved.media || [],
      mediaCleared: Boolean(saved.mediaCleared),
    });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to delete image.',
    });
  }
}
