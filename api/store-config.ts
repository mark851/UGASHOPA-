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
  runWithTimeout,
  sanitizeBannerItem,
  sanitizeMediaItem,
  sanitizeProductItem,
  sendJson,
  type StoreState,
  writeStoreStateToCloudinary,
} from './_cloudinary.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'GET, PUT, POST, PATCH, DELETE, OPTIONS')) return;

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

  if (req.method === 'PUT' || req.method === 'POST' || req.method === 'PATCH') {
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

      if (body.deleteProductId && typeof body.deleteProductId === 'string') {
        const targetId = body.deleteProductId.trim();
        const existingProducts = Array.isArray(current.products) ? current.products : [];
        next.products = existingProducts.filter((p) => String(p.id || '') !== targetId);
        next.productsCleared = next.products.length === 0;
      } else if (body.upsertProduct && typeof body.upsertProduct === 'object' && !Array.isArray(body.upsertProduct)) {
        const cleanItem = await sanitizeProductItem(body.upsertProduct, cfg);
        if (cleanItem) {
          const existingProducts = Array.isArray(current.products) ? current.products : [];
          const exists = existingProducts.some((p) => String(p.id || '') === String(cleanItem.id));
          next.products = exists
            ? existingProducts.map((p) => (String(p.id || '') === String(cleanItem.id) ? cleanItem : p))
            : [cleanItem, ...existingProducts].slice(0, MAX_DATA_ITEMS);
          next.productsCleared = false;
        }
      } else if (Array.isArray(body.products)) {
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

      if (Array.isArray(body.vouchers)) next.vouchers = body.vouchers.slice(0, 60);
      if (body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)) {
        next.settings = body.settings as Record<string, unknown>;
      }

      const prevRefs = collectReferencedImageUrls(current);
      const saved = await writeStoreStateToCloudinary(next, cfg);
      const nextRefs = collectReferencedImageUrls(saved);
      const staleUrls = Array.from(prevRefs).filter(
        (url) => !nextRefs.has(url) && url.startsWith('https://res.cloudinary.com/'),
      );
      if (staleUrls.length > 0) {
        await runWithTimeout(
          Promise.allSettled(staleUrls.map((url) => destroyCloudinaryAssetByUrl(url, cfg))),
          1500,
        );
      }
      sendJson(res, 200, saved);
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Failed to save storefront configuration.',
      });
    }
    return;
  }

  if (req.method === 'DELETE') {
    if (!(await requireAdmin(req, res))) return;
    if (!cfg) {
      sendJson(res, 503, { error: 'Cloudinary is not configured yet.' });
      return;
    }
    try {
      const body = await readJsonBody(req);
      const rawProductId = req.query?.productId ?? body.productId;
      const productId = Array.isArray(rawProductId)
        ? String(rawProductId[0] || '').trim()
        : String(rawProductId || '').trim();
      if (!productId) {
        sendJson(res, 400, { error: 'productId is required.' });
        return;
      }
      const current = await readStoreStateFromCloudinary(cfg);
      const existingProducts = Array.isArray(current.products) ? current.products : [];
      const nextProducts = existingProducts.filter((p) => String(p.id || '') !== productId);
      const prevRefs = collectReferencedImageUrls(current);
      const saved = await writeStoreStateToCloudinary(
        { ...current, products: nextProducts, productsCleared: nextProducts.length === 0 },
        cfg,
      );
      const nextRefs = collectReferencedImageUrls(saved);
      const staleUrls = Array.from(prevRefs).filter(
        (url) => !nextRefs.has(url) && url.startsWith('https://res.cloudinary.com/'),
      );
      if (staleUrls.length > 0) {
        await runWithTimeout(
          Promise.allSettled(staleUrls.map((url) => destroyCloudinaryAssetByUrl(url, cfg))),
          1500,
        );
      }
      sendJson(res, 200, saved);
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Failed to delete product.',
      });
    }
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
