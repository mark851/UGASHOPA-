import {
  applyCors,
  ApiRequest,
  ApiResponse,
  collectReferencedImageUrls,
  destroyCloudinaryAssetByUrl,
  getCloudinaryConfig,
  MAX_DATA_ITEMS,
  readJsonBody,
  readStoreStateFromCloudinary,
  requireAdmin,
  sanitizeBannerItem,
  sanitizeMediaItem,
  sanitizeProductItem,
  sendJson,
  StoreState,
  writeStoreStateToCloudinary,
} from './_cloudinary';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'GET, PUT, OPTIONS')) return;

  const cfg = getCloudinaryConfig();

  if (req.method === 'GET') {
    if (!cfg) {
      sendJson(res, 200, {});
      return;
    }
    const state = await readStoreStateFromCloudinary(cfg);
    sendJson(res, 200, state);
    return;
  }

  if (req.method === 'PUT') {
    if (!(await requireAdmin(req, res))) return;
    if (!cfg) {
      sendJson(res, 503, {
        error:
          'Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Vercel Environment Variables.',
      });
      return;
    }
    try {
      const body = await readJsonBody(req);
      const current = await readStoreStateFromCloudinary(cfg);
      const next: StoreState = { ...current };

      if (Array.isArray(body.media)) {
        const sanitized = await Promise.all(
          body.media.slice(0, MAX_DATA_ITEMS).map((m) => sanitizeMediaItem(m, cfg)),
        );
        next.media = sanitized.filter((item): item is NonNullable<typeof item> => item !== null);
        next.mediaCleared =
          typeof body.mediaCleared === 'boolean' ? body.mediaCleared : next.media.length === 0;
      } else if (typeof body.mediaCleared === 'boolean') {
        next.mediaCleared = body.mediaCleared;
        if (body.mediaCleared) next.media = [];
      }

      if (Array.isArray(body.banners)) {
        const sanitized = await Promise.all(
          body.banners.slice(0, 40).map((b) => sanitizeBannerItem(b, cfg)),
        );
        next.banners = sanitized.filter((item): item is NonNullable<typeof item> => item !== null);
        next.bannersCleared =
          typeof body.bannersCleared === 'boolean'
            ? body.bannersCleared
            : next.banners.length === 0;
      } else if (typeof body.bannersCleared === 'boolean') {
        next.bannersCleared = body.bannersCleared;
        if (body.bannersCleared) next.banners = [];
      }

      if (Array.isArray(body.products)) {
        const sanitized = await Promise.all(
          body.products.slice(0, MAX_DATA_ITEMS).map((p) => sanitizeProductItem(p, cfg)),
        );
        next.products = sanitized.filter((item): item is NonNullable<typeof item> => item !== null);
        next.productsCleared =
          typeof body.productsCleared === 'boolean'
            ? body.productsCleared
            : next.products.length === 0;
      } else if (typeof body.productsCleared === 'boolean') {
        next.productsCleared = body.productsCleared;
        if (body.productsCleared) next.products = [];
      }

      if (Array.isArray(body.vouchers)) next.vouchers = body.vouchers.slice(0, 60);
      if (body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)) {
        next.settings = body.settings as Record<string, unknown>;
      }

      const prevRefs = collectReferencedImageUrls(current);
      const saved = await writeStoreStateToCloudinary(next, cfg);
      const nextRefs = collectReferencedImageUrls(saved);
      await Promise.allSettled(
        Array.from(prevRefs)
          .filter((url) => !nextRefs.has(url) && url.startsWith('https://res.cloudinary.com/'))
          .map((url) => destroyCloudinaryAssetByUrl(url, cfg)),
      );
      sendJson(res, 200, saved);
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Failed to save storefront configuration.',
      });
    }
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
