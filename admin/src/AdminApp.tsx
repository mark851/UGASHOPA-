import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { AdminPortal } from './components/AdminPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  DEFAULT_MEDIA_LIBRARY,
  HERO_SLIDES,
  HeroSlide,
  PRODUCTS,
  SEEDED_REVIEWS,
  VOUCHERS,
} from './lib/catalog';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  isFirestoreQuotaExceeded,
  noteFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import { recompressDataUrl } from './lib/imageUtils';
import { readLocalStoreConfig } from './lib/localStoreDb';
import {
  addServerMediaAssetResult,
  clearServerMediaLibraryResult,
  deleteServerMediaAssetResult,
  fetchImageStorageStatus,
  fetchServerStoreConfig,
  type ImageStorageStatus,
  saveServerStoreConfigResult,
  syncCloudinaryLibrary,
  uploadImageToServer,
  uploadImageToServerResult,
} from './lib/mediaApi';
import {
  DEFAULT_SETTINGS,
  parseSellerListingDoc,
  readStoreConfigCache,
  sanitizeFirestoreId,
  toMillis,
  writeStoreConfigCache,
} from './lib/storeUtils';
import {
  MediaAsset,
  Order,
  OrderStatus,
  Product,
  ProductReview,
  PromoVoucher,
  SellerListing,
  SellerListingStatus,
  StoreSettings,
} from './types';

async function runInChunks<T>(items: T[], chunkSize: number, fn: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += chunkSize) {
    await Promise.all(items.slice(i, i + chunkSize).map(fn));
  }
}

export default function AdminApp() {
  const [initialCache] = useState(() => readStoreConfigCache());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const hasCachedProducts = Boolean(
    initialCache?.productsCleared || (initialCache?.products && initialCache.products.length > 0),
  );
  const hasCachedBanners = Boolean(
    initialCache?.bannersCleared || (initialCache?.banners && initialCache.banners.length > 0),
  );
  const [configLoaded, setConfigLoaded] = useState<boolean>(
    () => hasCachedProducts && hasCachedBanners,
  );

  const [products, setProducts] = useState<Product[]>(() =>
    initialCache?.productsCleared ? [] : hasCachedProducts ? initialCache!.products! : [],
  );
  const [bannerSlides, setBannerSlides] = useState<HeroSlide[]>(() =>
    initialCache?.bannersCleared ? [] : hasCachedBanners ? initialCache!.banners! : [],
  );
  const [vouchers, setVouchers] = useState<PromoVoucher[]>(() =>
    (initialCache?.vouchers && initialCache.vouchers.length > 0 ? initialCache.vouchers : VOUCHERS).filter(
      (v) => v.discountType === 'percent',
    ),
  );
  const [mediaLibrary, setMediaLibrary] = useState<MediaAsset[]>(() =>
    initialCache?.mediaCleared ? [] : (initialCache?.media ?? []),
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    () => initialCache?.settings ?? DEFAULT_SETTINGS,
  );

  const [orders, setOrders] = useState<Order[]>([]);
  const [sellerListings, setSellerListings] = useState<SellerListing[]>([]);
  const [cloudReviews, setCloudReviews] = useState<ProductReview[]>([]);
  const [toastMsg, setToastMsg] = useState('');
  const [connectionChecked, setConnectionChecked] = useState(false);
  const [cloudinaryStatus, setCloudinaryStatus] = useState<ImageStorageStatus | null>(null);
  const [checkingCloudinary, setCheckingCloudinary] = useState(false);
  const cloudinaryConfigured = cloudinaryStatus ? cloudinaryStatus.configured : null;
  const serverHasProductsRef = useRef(false);
  const serverHasBannersRef = useRef(false);
  const serverHasMediaRef = useRef(false);
  const uploadedUrlCacheRef = useRef<Map<string, string>>(new Map());

  const showToast = (msg: string, durationMs = 3000) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, durationMs);
  };

  const getAdminIdToken = async (): Promise<string | undefined> => {
    if (!user) return undefined;
    try {
      return await user.getIdToken();
    } catch {
      return undefined;
    }
  };

  useEffect(() => {
    let active = true;
    testConnection().finally(() => {
      if (active) setConnectionChecked(true);
    });
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Load banners, products, image library, vouchers, and settings from our own server API + IndexedDB (zero Firebase Firestore!)
  useEffect(() => {
    let active = true;

    const loadAdminCatalog = async () => {
      const [idbCache, serverState, storageStatus] = await Promise.all([
        readLocalStoreConfig(),
        fetchServerStoreConfig(),
        fetchImageStorageStatus(),
      ]);
      if (!active) return;
      if (storageStatus) {
        setCloudinaryStatus(storageStatus);
      }

      const localMerged = { ...(initialCache || {}), ...(idbCache || {}) };
      const hasServer = Boolean(
        serverState &&
          (serverState.banners !== undefined ||
            serverState.bannersCleared ||
            serverState.products !== undefined ||
            serverState.productsCleared ||
            serverState.media !== undefined ||
            serverState.mediaCleared ||
            serverState.vouchers !== undefined ||
            serverState.settings !== undefined),
      );
      const source = hasServer
        ? {
            ...localMerged,
            ...serverState,
            ...(serverState?.products !== undefined || serverState?.productsCleared
              ? { productsCleared: Boolean(serverState.productsCleared) }
              : {}),
            ...(serverState?.banners !== undefined || serverState?.bannersCleared
              ? { bannersCleared: Boolean(serverState.bannersCleared) }
              : {}),
            ...(serverState?.media !== undefined || serverState?.mediaCleared
              ? { mediaCleared: Boolean(serverState.mediaCleared) }
              : {}),
          }
        : localMerged;

      const nextBanners = source.bannersCleared
        ? []
        : Array.isArray(source.banners) && source.banners.length > 0
          ? source.banners
          : HERO_SLIDES;

      const nextProducts = source.productsCleared
        ? []
        : Array.isArray(source.products) && source.products.length > 0
          ? source.products
          : PRODUCTS;

      const nextMedia = source.mediaCleared
        ? []
        : Array.isArray(source.media) && source.media.length > 0
          ? source.media
          : DEFAULT_MEDIA_LIBRARY;

      setBannerSlides(nextBanners);
      setProducts(nextProducts);
      setMediaLibrary(nextMedia);

      if (Array.isArray(source.vouchers) && source.vouchers.length > 0) {
        setVouchers(source.vouchers.filter((v) => v.discountType === 'percent'));
      }
      if (source.settings) {
        setStoreSettings({ ...DEFAULT_SETTINGS, ...source.settings });
      }

      if (hasServer && serverState) {
        if (Array.isArray(serverState.products) || serverState.productsCleared) {
          serverHasProductsRef.current = true;
        }
        if (Array.isArray(serverState.banners) || serverState.bannersCleared) {
          serverHasBannersRef.current = true;
        }
        if (Array.isArray(serverState.media) || serverState.mediaCleared) {
          serverHasMediaRef.current = true;
        }
        writeStoreConfigCache({
          ...(serverState.banners !== undefined || serverState.bannersCleared
            ? { banners: nextBanners, bannersCleared: Boolean(serverState.bannersCleared) }
            : {}),
          ...(serverState.products !== undefined || serverState.productsCleared
            ? { products: nextProducts, productsCleared: Boolean(serverState.productsCleared) }
            : {}),
          ...(serverState.media !== undefined || serverState.mediaCleared
            ? { media: nextMedia, mediaCleared: Boolean(serverState.mediaCleared) }
            : {}),
          ...(Array.isArray(serverState.vouchers)
            ? { vouchers: serverState.vouchers.filter((v) => v.discountType === 'percent') }
            : {}),
          ...(serverState.settings ? { settings: { ...DEFAULT_SETTINGS, ...serverState.settings } } : {}),
        });
      }

      setConfigLoaded(true);
    };

    void loadAdminCatalog();
    return () => {
      active = false;
    };
  }, [initialCache]);

  // Load public product reviews for moderation
  useEffect(() => {
    if (!authReady || !connectionChecked || isFirestoreQuotaExceeded()) return;
    let active = true;
    const loadReviews = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'reviews'), limit(50)));
        if (!active) return;
        const rows: ProductReview[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            productId: String(data.productId || ''),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Customer'),
            rating: Number(data.rating || 5),
            title: String(data.title || ''),
            comment: String(data.comment || ''),
            verifiedPurchase: Boolean(data.verifiedPurchase),
            createdAtMs: toMillis(data.createdAt),
          };
        });
        setCloudReviews(rows);
      } catch (err) {
        noteFirestoreError(err, OperationType.LIST, 'reviews');
      }
    };
    loadReviews();
    return () => {
      active = false;
    };
  }, [authReady, connectionChecked]);

  // Admin-only live subscriptions for orders & seller listings
  useEffect(() => {
    if (!authReady || !connectionChecked || !user || isFirestoreQuotaExceeded()) {
      setOrders([]);
      setSellerListings([]);
      return;
    }

    const isAdmin = Boolean(user.email === ADMIN_EMAIL && user.emailVerified);
    if (!isAdmin) {
      setOrders([]);
      setSellerListings([]);
      return;
    }

    let statusActive = true;
    void user
      .getIdToken()
      .then((token) => fetchImageStorageStatus(token, true))
      .then((status) => {
        if (statusActive) setCloudinaryStatus(status);
      })
      .catch(() => {});

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), limit(60)),
      (snap) => {
        const list: Order[] = snap.docs
          .map((d): Order => {
            const data = d.data();
            return {
              id: d.id,
              orderNumber: String(data.orderNumber || d.id),
              ownerId: String(data.ownerId || ''),
              customerName: String(data.customerName || ''),
              customerPhone: String(data.customerPhone || ''),
              deliveryCity: String(data.deliveryCity || ''),
              deliveryMethod: data.deliveryMethod === 'taxi' ? 'taxi' : 'boda',
              addressSummary: String(data.addressSummary || ''),
              paymentMethod: data.paymentMethod === 'cod' ? 'cod' : 'card_whatsapp',
              promoCode: data.promoCode ? String(data.promoCode) : undefined,
              subtotal: Number(data.subtotal || 0),
              deliveryFee: Number(data.deliveryFee || 0),
              discountAmount: Number(data.discountAmount || 0),
              total: Number(data.total || 0),
              status: (data.status as OrderStatus) || 'placed',
              items: Array.isArray(data.items) ? data.items : [],
              createdAtMs: toMillis(data.createdAt),
              updatedAtMs: toMillis(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOrders(list);
      },
      (err) => {
        noteFirestoreError(err, OperationType.LIST, 'orders');
      },
    );

    const unsubListings = onSnapshot(
      query(collection(db, 'sellerListings'), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => parseSellerListingDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setSellerListings(list);
      },
      (err) => {
        noteFirestoreError(err, OperationType.LIST, 'sellerListings');
      },
    );

    return () => {
      statusActive = false;
      unsubOrders();
      unsubListings();
    };
  }, [authReady, connectionChecked, user]);

  const allReviews = useMemo(() => {
    const combined = [...cloudReviews, ...SEEDED_REVIEWS];
    return combined.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [cloudReviews]);

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!user) return;
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(`Order updated to ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  // --- Image, Banner, Product, Voucher, Settings handlers (NO Firebase Firestore!) ---

  const estimatePayloadBytes = (value: unknown): number => {
    try {
      return new TextEncoder().encode(JSON.stringify(value)).length;
    } catch {
      return 0;
    }
  };

  const resolveUploadedImageUrlStrict = async (
    rawUrl: string,
    filename: string | undefined,
    token: string | undefined,
    folder: 'library' | 'banners' | 'products' | 'sellers' = 'library',
  ): Promise<{ url: string; error?: string; isDataUrlRemaining: boolean }> => {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) return { url: '', isDataUrlRemaining: false };
    if (!trimmed.startsWith('data:image/')) {
      return { url: trimmed, isDataUrlRemaining: false };
    }
    const cached = uploadedUrlCacheRef.current.get(trimmed);
    if (cached) {
      return { url: cached, isDataUrlRemaining: false };
    }
    // Keep every individual upload well under Vercel's 4.5 MB request body limit
    const compact = await recompressDataUrl(trimmed, 1200, 0.8, 620000);
    const cachedCompact = uploadedUrlCacheRef.current.get(compact);
    if (cachedCompact) {
      uploadedUrlCacheRef.current.set(trimmed, cachedCompact);
      return { url: cachedCompact, isDataUrlRemaining: false };
    }
    const res = await uploadImageToServerResult(compact, filename, token, folder);
    if (res.url && !res.url.startsWith('data:image/')) {
      uploadedUrlCacheRef.current.set(trimmed, res.url);
      uploadedUrlCacheRef.current.set(compact, res.url);
      return { url: res.url, isDataUrlRemaining: false };
    }
    return {
      url: compact,
      error: res.error || 'Could not upload image to Cloudinary.',
      isDataUrlRemaining: true,
    };
  };

  const resolveProductImagesStrict = async (
    item: Product,
    token?: string,
  ): Promise<{ product: Product; failedError?: string }> => {
    let failedError: string | undefined;
    let primary = '';
    if (item.image) {
      const res = await resolveUploadedImageUrlStrict(item.image, item.name, token, 'products');
      if (res.isDataUrlRemaining) {
        failedError = failedError || res.error;
      } else {
        primary = res.url;
      }
    }
    const gallery: string[] = [];
    if (Array.isArray(item.images)) {
      for (const url of item.images) {
        if (!url) continue;
        const res = await resolveUploadedImageUrlStrict(url, item.name, token, 'products');
        if (res.isDataUrlRemaining) {
          failedError = failedError || res.error;
        } else if (res.url) {
          gallery.push(res.url);
        }
      }
    }
    const mergedGallery = Array.from(new Set([primary, ...gallery].filter(Boolean)));
    const resolvedPrimary = primary || mergedGallery[0] || '';
    return {
      product: {
        ...item,
        id: sanitizeFirestoreId(item.id, 'prod'),
        image: resolvedPrimary,
        ...(Array.isArray(item.images) ? { images: mergedGallery } : {}),
      },
      failedError,
    };
  };

  const resolveAllProductsStrict = async (
    list: Product[],
    token?: string,
  ): Promise<{ products: Product[]; failedError?: string }> => {
    const resolved: Product[] = [];
    let failedError: string | undefined;
    for (let i = 0; i < list.length; i += 3) {
      const batch = list.slice(i, i + 3);
      const batchResults = await Promise.all(
        batch.map((item) => resolveProductImagesStrict(item, token)),
      );
      for (const r of batchResults) {
        resolved.push(r.product);
        if (!failedError && r.failedError) failedError = r.failedError;
      }
    }
    return { products: resolved, failedError };
  };

  // Never send a JSON body larger than ~2.2 MB to Vercel's 4.5 MB serverless limit
  const saveProductsSafely = async (
    list: Product[],
    token?: string,
  ): Promise<{ data: typeof list | null; error?: string }> => {
    const MAX_PATCH_BYTES = 2_200_000;
    const fullPayload = { products: list, productsCleared: list.length === 0 };
    if (list.length === 0 || estimatePayloadBytes(fullPayload) <= MAX_PATCH_BYTES) {
      const res = await saveServerStoreConfigResult(fullPayload, token);
      if (!res.data) return { data: null, error: res.error };
      serverHasProductsRef.current = true;
      return { data: Array.isArray(res.data.products) ? res.data.products : list };
    }

    // Chunk oversized catalogs: seed initial batch, then upsert remaining items individually
    const seedBatch: Product[] = [];
    let seedBytes = 64;
    let idx = 0;
    while (idx < list.length) {
      const itemBytes = estimatePayloadBytes(list[idx]) + 2;
      if (seedBatch.length > 0 && seedBytes + itemBytes > MAX_PATCH_BYTES) break;
      seedBatch.push(list[idx]);
      seedBytes += itemBytes;
      idx += 1;
    }

    let lastRes = await saveServerStoreConfigResult(
      { products: seedBatch, productsCleared: false },
      token,
    );
    if (!lastRes.data) return { data: null, error: lastRes.error };
    serverHasProductsRef.current = true;

    for (; idx < list.length; idx += 1) {
      lastRes = await saveServerStoreConfigResult({ upsertProduct: list[idx] }, token);
      if (!lastRes.data) return { data: null, error: lastRes.error };
    }
    return { data: Array.isArray(lastRes.data.products) ? lastRes.data.products : list };
  };

  const syncProducts = async (next: Product[], successMsg: string) => {
    setProducts(next);
    writeStoreConfigCache({ products: next, productsCleared: next.length === 0 });

    const token = await getAdminIdToken();
    const { products: resolved, failedError } = await resolveAllProductsStrict(next, token);
    if (failedError) {
      showToast(`Saved locally only — ${failedError}`, 6000);
      return;
    }

    const saveResult = await saveProductsSafely(resolved, token);
    if (!saveResult.data) {
      showToast(
        `Saved locally only — ${saveResult.error || 'could not sync to Cloudinary'}`,
        6000,
      );
      return;
    }

    setProducts(saveResult.data);
    writeStoreConfigCache({
      products: saveResult.data,
      productsCleared: saveResult.data.length === 0,
    });
    showToast(successMsg);
  };

  const handleUpsertProduct = async (product: Product, isNew = false) => {
    const cleanId = sanitizeFirestoreId(product.id, 'prod');
    const optimisticProduct: Product = { ...product, id: cleanId };
    const optimisticNext = isNew
      ? [optimisticProduct, ...products.filter((p) => p.id !== cleanId)]
      : products.some((p) => p.id === cleanId)
        ? products.map((p) => (p.id === cleanId ? optimisticProduct : p))
        : [optimisticProduct, ...products];

    setProducts(optimisticNext);
    writeStoreConfigCache({
      products: optimisticNext,
      productsCleared: optimisticNext.length === 0,
    });

    const token = await getAdminIdToken();
    const { product: cleanProduct, failedError } = await resolveProductImagesStrict(
      optimisticProduct,
      token,
    );
    if (failedError) {
      showToast(`Saved locally only — ${failedError}`, 6000);
      return;
    }

    let finalList: Product[];
    if (serverHasProductsRef.current) {
      const saveResult = await saveServerStoreConfigResult({ upsertProduct: cleanProduct }, token);
      if (!saveResult.data) {
        showToast(
          `Saved locally only — ${saveResult.error || 'could not sync to Cloudinary'}`,
          6000,
        );
        return;
      }
      serverHasProductsRef.current = true;
      finalList = Array.isArray(saveResult.data.products)
        ? saveResult.data.products
        : optimisticNext.map((p) => (p.id === cleanId ? cleanProduct : p));
    } else {
      // Upload any cached base64 images on other products individually first so we never hit HTTP 413
      const nextToSeed = optimisticNext.map((p) => (p.id === cleanId ? cleanProduct : p));
      const { products: resolvedAll, failedError: seedImgError } = await resolveAllProductsStrict(
        nextToSeed,
        token,
      );
      if (seedImgError) {
        // Still publish the edited product itself if another old local item had a bad image
        const singleRes = await saveServerStoreConfigResult({ upsertProduct: cleanProduct }, token);
        if (!singleRes.data) {
          showToast(
            `Saved locally only — ${singleRes.error || seedImgError}`,
            6000,
          );
          return;
        }
        serverHasProductsRef.current = true;
        finalList = Array.isArray(singleRes.data.products)
          ? singleRes.data.products
          : optimisticNext.map((p) => (p.id === cleanId ? cleanProduct : p));
      } else {
        const seedRes = await saveProductsSafely(resolvedAll, token);
        if (!seedRes.data) {
          showToast(
            `Saved locally only — ${seedRes.error || 'could not sync to Cloudinary'}`,
            6000,
          );
          return;
        }
        finalList = seedRes.data;
      }
    }

    setProducts(finalList);
    writeStoreConfigCache({ products: finalList, productsCleared: finalList.length === 0 });
    showToast(isNew ? 'Product added & published' : 'Product saved & synced');
  };

  const handleDeleteProduct = async (productId: string) => {
    const cleanId = sanitizeFirestoreId(productId, 'prod');
    const optimisticNext = products.filter((p) => p.id !== productId && p.id !== cleanId);
    setProducts(optimisticNext);
    writeStoreConfigCache({
      products: optimisticNext,
      productsCleared: optimisticNext.length === 0,
    });

    const token = await getAdminIdToken();
    if (serverHasProductsRef.current) {
      const saveResult = await saveServerStoreConfigResult({ deleteProductId: productId }, token);
      if (!saveResult.data) {
        showToast(
          `Deleted locally only — ${saveResult.error || 'could not sync to Cloudinary'}`,
          6000,
        );
        return;
      }
      serverHasProductsRef.current = true;
      const finalList = Array.isArray(saveResult.data.products)
        ? saveResult.data.products
        : optimisticNext;
      setProducts(finalList);
      writeStoreConfigCache({ products: finalList, productsCleared: finalList.length === 0 });
      showToast('Product deleted');
      return;
    }

    // Even before serverHasProductsRef is set, upload any base64 images first instead of triggering HTTP 413
    const { products: resolved, failedError } = await resolveAllProductsStrict(optimisticNext, token);
    if (failedError) {
      const fallbackDel = await saveServerStoreConfigResult({ deleteProductId: productId }, token);
      if (!fallbackDel.data) {
        showToast(`Deleted locally only — ${fallbackDel.error || failedError}`, 6000);
        return;
      }
      serverHasProductsRef.current = true;
      const finalList = Array.isArray(fallbackDel.data.products)
        ? fallbackDel.data.products
        : optimisticNext;
      setProducts(finalList);
      writeStoreConfigCache({ products: finalList, productsCleared: finalList.length === 0 });
      showToast('Product deleted');
      return;
    }

    const saveResult = await saveProductsSafely(resolved, token);
    if (!saveResult.data) {
      showToast(
        `Deleted locally only — ${saveResult.error || 'could not sync to Cloudinary'}`,
        6000,
      );
      return;
    }
    setProducts(saveResult.data);
    writeStoreConfigCache({
      products: saveResult.data,
      productsCleared: saveResult.data.length === 0,
    });
    showToast('Product deleted');
  };

  const handleSaveProducts = async (next: Product[]) => {
    await syncProducts(next, 'Catalog updated');
  };

  const handleResetCatalog = async () => {
    await syncProducts(PRODUCTS, 'Default catalog restored');
  };

  const syncBanners = async (
    next: HeroSlide[],
    successMsg: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    setBannerSlides(next);
    writeStoreConfigCache({ banners: next, bannersCleared: next.length === 0 });

    const token = await getAdminIdToken();
    const resolved: HeroSlide[] = [];
    let failedError: string | undefined;
    for (const slide of next) {
      const safeId = sanitizeFirestoreId(slide.id, 'slide');
      if (!slide.image) {
        resolved.push({ ...slide, id: safeId, image: '' });
        continue;
      }
      const res = await resolveUploadedImageUrlStrict(slide.image, slide.title, token, 'banners');
      if (res.isDataUrlRemaining) {
        failedError = failedError || res.error || 'Could not upload banner image.';
        resolved.push({ ...slide, id: safeId });
      } else {
        resolved.push({ ...slide, id: safeId, image: res.url });
      }
    }
    if (failedError) {
      const message = `Saved locally only — ${failedError}`;
      showToast(message, 6000);
      return { ok: false, error: message };
    }

    const saveResult = await saveServerStoreConfigResult(
      { banners: resolved, bannersCleared: resolved.length === 0 },
      token,
    );
    const saved = saveResult.data;
    if (!saved) {
      const message = `Saved locally only — ${saveResult.error || 'could not sync to Cloudinary'}`;
      showToast(message, 6000);
      return { ok: false, error: message };
    }

    serverHasBannersRef.current = true;
    const finalList = Array.isArray(saved.banners) ? saved.banners : resolved;

    setBannerSlides(finalList);
    writeStoreConfigCache({ banners: finalList, bannersCleared: finalList.length === 0 });
    showToast(successMsg);
    return { ok: true };
  };

  const handleSaveSlides = async (
    next: HeroSlide[],
  ): Promise<{ ok: boolean; error?: string }> => {
    return await syncBanners(next, 'Hero banners published');
  };

  const handleResetSlides = async (): Promise<{ ok: boolean; error?: string }> => {
    return await syncBanners(HERO_SLIDES, 'Default banners restored');
  };

  const handleSaveVouchers = async (next: PromoVoucher[]) => {
    setVouchers(next);
    writeStoreConfigCache({ vouchers: next });
    const token = await getAdminIdToken();
    const saveResult = await saveServerStoreConfigResult({ vouchers: next }, token);
    const saved = saveResult.data;
    const finalList = Array.isArray(saved?.vouchers)
      ? saved.vouchers.filter((v) => v.discountType === 'percent')
      : next;
    setVouchers(finalList);
    writeStoreConfigCache({ vouchers: finalList });
    showToast(
      saved
        ? 'Vouchers updated'
        : `Saved locally only — ${saveResult.error || 'could not sync to Cloudinary'}`,
      saved ? 3000 : 6000,
    );
  };

  const syncMedia = async (next: MediaAsset[], successMsg: string) => {
    setMediaLibrary(next);
    writeStoreConfigCache({ media: next, mediaCleared: next.length === 0 });

    const token = await getAdminIdToken();
    const resolved: MediaAsset[] = [];
    let failedError: string | undefined;
    for (let i = 0; i < next.length; i += 3) {
      const batch = next.slice(i, i + 3);
      const batchResults = await Promise.all(
        batch.map(async (asset) => {
          const res = await resolveUploadedImageUrlStrict(asset.url, asset.label, token, 'library');
          if (res.isDataUrlRemaining) {
            return { asset: null, error: res.error };
          }
          return {
            asset: {
              ...asset,
              id: sanitizeFirestoreId(asset.id, 'img'),
              url: res.url,
            },
          };
        }),
      );
      for (const r of batchResults) {
        if (r.asset && r.asset.url) resolved.push(r.asset);
        else if (!failedError && r.error) failedError = r.error;
      }
    }
    if (failedError) {
      showToast(`Saved locally only — ${failedError}`, 6000);
      return;
    }

    const saveResult = await saveServerStoreConfigResult(
      { media: resolved, mediaCleared: resolved.length === 0 },
      token,
    );
    const saved = saveResult.data;
    if (saved) {
      serverHasMediaRef.current = true;
    }
    const finalList = Array.isArray(saved?.media) ? saved.media : resolved;

    setMediaLibrary(finalList);
    writeStoreConfigCache({ media: finalList, mediaCleared: finalList.length === 0 });
    showToast(
      saved
        ? successMsg
        : `Saved locally only — ${saveResult.error || 'could not sync to Cloudinary'}`,
      saved ? 3000 : 6000,
    );
  };

  const handleSaveMediaLibrary = async (next: MediaAsset[]) => {
    await syncMedia(next, 'Image library updated');
  };

  const handleResetMediaLibrary = async () => {
    await syncMedia(DEFAULT_MEDIA_LIBRARY, 'Default images restored');
  };

  const handleClearMediaLibrary = async () => {
    setMediaLibrary([]);
    writeStoreConfigCache({ media: [], mediaCleared: true });
    const token = await getAdminIdToken();
    const res = await clearServerMediaLibraryResult(token);
    if (res.ok) {
      serverHasMediaRef.current = true;
    }
    showToast(
      res.ok
        ? 'All storefront images deleted — ready to upload yours'
        : `Deleted locally only — ${res.error || 'could not sync to Cloudinary'}`,
      res.ok ? 3000 : 6000,
    );
  };

  const handleAddMediaAsset = async (
    asset: Omit<MediaAsset, 'id' | 'createdAtMs'>,
  ): Promise<string> => {
    const cleanUrl = asset.url.trim();
    if (!cleanUrl) return '';
    const existing = mediaLibrary.find((m) => m.url === cleanUrl);
    if (existing) return existing.url;

    const safeUrl = cleanUrl.startsWith('data:image/')
      ? await recompressDataUrl(cleanUrl, 1200, 0.8, 620000)
      : cleanUrl;

    const token = await getAdminIdToken();
    const label = (asset.label.trim() || 'Uploaded Image').slice(0, 120);
    const category = asset.category || 'Banners';

    // Upload image bytes to /api/uploads first so POST /api/media only carries a tiny HTTPS URL
    const uploaded = await resolveUploadedImageUrlStrict(safeUrl, label, token, 'library');
    const targetUrl = uploaded.isDataUrlRemaining ? safeUrl : uploaded.url;

    const tempId = sanitizeFirestoreId(
      `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      'img',
    );
    const optimisticAsset: MediaAsset = {
      id: tempId,
      label,
      url: targetUrl,
      category,
      createdAtMs: Date.now(),
    };
    const optimisticNext = [optimisticAsset, ...mediaLibrary];
    setMediaLibrary(optimisticNext);
    writeStoreConfigCache({ media: optimisticNext, mediaCleared: false });

    if (uploaded.isDataUrlRemaining) {
      showToast(`Image saved locally only — ${uploaded.error || 'upload failed'}`, 6000);
      return safeUrl;
    }

    const serverRes = await addServerMediaAssetResult(
      {
        label,
        url: targetUrl,
        category,
      },
      token,
    );

    if (serverRes.data) {
      serverHasMediaRef.current = true;
      setMediaLibrary(serverRes.data.media);
      writeStoreConfigCache({ media: serverRes.data.media, mediaCleared: false });
      showToast(
        cloudinaryConfigured
          ? 'Image uploaded to Cloudinary'
          : 'Image uploaded to storefront library',
      );
      return serverRes.data.asset.url || targetUrl;
    }

    showToast(
      `Image uploaded, but library sync failed — ${serverRes.error || 'please retry'}`,
      6000,
    );
    return targetUrl;
  };

  const handleDeleteMediaAsset = async (id: string) => {
    const safeId = sanitizeFirestoreId(id, 'img');
    const next = mediaLibrary.filter((m) => m.id !== id && m.id !== safeId);
    if (next.length === 0) {
      await handleClearMediaLibrary();
      return;
    }
    setMediaLibrary(next);
    writeStoreConfigCache({ media: next, mediaCleared: false });

    if (serverHasMediaRef.current) {
      const token = await getAdminIdToken();
      const res = await deleteServerMediaAssetResult(id, token);
      if (res.data) {
        setMediaLibrary(res.data.media);
        writeStoreConfigCache({ media: res.data.media, mediaCleared: res.data.mediaCleared });
        showToast('Image deleted from library');
        return;
      }
      if (res.error) {
        showToast(`Deleted locally only — ${res.error}`, 6000);
        return;
      }
    }
    await syncMedia(next, 'Image deleted from library');
  };

  const handleSyncCloudinary = async () => {
    const token = await getAdminIdToken();
    const res = await syncCloudinaryLibrary(token);
    if (!res.ok) {
      showToast(res.error || 'Could not sync from Cloudinary', 6000);
      return;
    }
    serverHasMediaRef.current = true;
    const nextMedia = res.media || [];
    setMediaLibrary(nextMedia);
    writeStoreConfigCache({ media: nextMedia, mediaCleared: nextMedia.length === 0 });
    showToast(
      res.importedCount && res.importedCount > 0
        ? `Imported ${res.importedCount} image${res.importedCount === 1 ? '' : 's'} from Cloudinary`
        : 'Library is already synced with Cloudinary',
    );
  };

  const handleRecheckCloudinary = async () => {
    setCheckingCloudinary(true);
    try {
      const token = await getAdminIdToken();
      const status = await fetchImageStorageStatus(token, Boolean(token));
      setCloudinaryStatus(status);
      if (status.configured && status.verified !== false) {
        showToast('Cloudinary connection verified');
      } else if (status.error) {
        showToast(status.error, 6000);
      } else if (status.missing && status.missing.length > 0) {
        showToast(`Missing env var: ${status.missing.join(', ')}`, 6000);
      }
    } finally {
      setCheckingCloudinary(false);
    }
  };

  const handleSaveSettings = async (
    next: StoreSettings,
  ): Promise<{ ok: boolean; error?: string }> => {
    setStoreSettings(next);
    writeStoreConfigCache({ settings: next });
    const token = await getAdminIdToken();
    const saveResult = await saveServerStoreConfigResult({ settings: next }, token);
    const saved = saveResult.data;
    if (!saved) {
      const message = `Saved locally only — ${saveResult.error || 'could not sync to Cloudinary'}`;
      showToast(message, 6000);
      return { ok: false, error: message };
    }
    const finalSettings = saved.settings ? { ...DEFAULT_SETTINGS, ...saved.settings } : next;
    setStoreSettings(finalSettings);
    writeStoreConfigCache({ settings: finalSettings });
    showToast('Store settings saved');
    return { ok: true };
  };

  // --- Client Seller Listing Moderation (Firestore records, optimistic updates for instant feel!) ---

  const handleUpdateSellerStatus = async (
    listingId: string,
    status: SellerListingStatus,
    reviewNote?: string,
  ) => {
    if (!user) return;
    const path = `sellerListings/${listingId}`;
    const trimmedNote =
      status === 'approved'
        ? ''
        : reviewNote !== undefined
          ? reviewNote.trim().slice(0, 400)
          : undefined;
    const prevSnapshot = sellerListings;
    setSellerListings((prev) =>
      prev.map((item) =>
        item.id === listingId
          ? {
              ...item,
              status,
              ...(trimmedNote !== undefined ? { reviewNote: trimmedNote } : {}),
              updatedAtMs: Date.now(),
            }
          : item,
      ),
    );
    try {
      const updatePayload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (trimmedNote !== undefined) {
        updatePayload.reviewNote = trimmedNote;
      }
      await updateDoc(doc(db, 'sellerListings', listingId), updatePayload);
      showToast(
        status === 'approved'
          ? 'Product approved and published live!'
          : status === 'rejected'
            ? 'Listing rejected — reason sent to seller'
            : `Seller listing marked ${status}`,
      );
    } catch (err) {
      setSellerListings(prevSnapshot);
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleBulkApprovePending = async () => {
    if (!user) return;
    const pending = sellerListings.filter((l) => l.status === 'pending');
    if (pending.length === 0) return;
    const prevSnapshot = sellerListings;
    setSellerListings((prev) =>
      prev.map((item) =>
        item.status === 'pending'
          ? { ...item, status: 'approved', reviewNote: '', updatedAtMs: Date.now() }
          : item,
      ),
    );
    try {
      await runInChunks(pending, 5, async (item) => {
        await updateDoc(doc(db, 'sellerListings', item.id), {
          status: 'approved',
          reviewNote: '',
          updatedAt: serverTimestamp(),
        });
      });
      showToast(`Approved ${pending.length} pending product${pending.length === 1 ? '' : 's'}!`);
    } catch (err) {
      setSellerListings(prevSnapshot);
      handleFirestoreError(err, OperationType.UPDATE, 'sellerListings');
    }
  };

  const handleDeleteSellerListing = async (listingId: string) => {
    if (!user) return;
    const path = `sellerListings/${listingId}`;
    const prevSnapshot = sellerListings;
    setSellerListings((prev) => prev.filter((item) => item.id !== listingId));
    try {
      await deleteDoc(doc(db, 'sellerListings', listingId));
      showToast('Seller listing deleted');
    } catch (err) {
      setSellerListings(prevSnapshot);
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleUpdateSellerListingImage = async (listingId: string, image: string) => {
    if (!user) return;
    const path = `sellerListings/${listingId}`;
    try {
      let safeImage = '';
      if (image) {
        const compressed = await recompressDataUrl(image, 1080, 0.8, 820000);
        const token = await getAdminIdToken();
        const uploadedUrl = await uploadImageToServer(compressed, listingId, token, 'sellers');
        safeImage = uploadedUrl || compressed;
      }
      await updateDoc(doc(db, 'sellerListings', listingId), {
        image: safeImage,
        updatedAt: serverTimestamp(),
      });
      showToast(safeImage ? 'Seller listing image updated' : 'Seller listing image removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!user) return;
    const path = `reviews/${reviewId}`;
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
      setCloudReviews((prev) => prev.filter((r) => r.id !== reviewId));
      showToast('Review deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in successfully');
    } catch (err) {
      console.error('Admin sign in failed:', err);
      showToast('Sign-in popup closed or cancelled');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out');
  };

  const handleExitToStorefront = () => {
    const storefrontUrl = import.meta.env.VITE_STOREFRONT_URL || '/';
    window.location.href = storefrontUrl;
  };

  return (
    <ErrorBoundary>
      <AdminPortal
        user={user}
        configLoaded={configLoaded}
        orders={orders}
        products={products}
        sellerListings={sellerListings}
        slides={bannerSlides}
        vouchers={vouchers}
        mediaLibrary={mediaLibrary}
        reviews={allReviews}
        settings={storeSettings}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onExitToStorefront={handleExitToStorefront}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        onSaveProducts={handleSaveProducts}
        onUpsertProduct={handleUpsertProduct}
        onDeleteProduct={handleDeleteProduct}
        onResetCatalog={handleResetCatalog}
        onUpdateSellerListingStatus={handleUpdateSellerStatus}
        onBulkApprovePending={handleBulkApprovePending}
        onDeleteSellerListing={handleDeleteSellerListing}
        onUpdateSellerListingImage={handleUpdateSellerListingImage}
        onSaveSlides={handleSaveSlides}
        onResetSlides={handleResetSlides}
        onSaveVouchers={handleSaveVouchers}
        onSaveMediaLibrary={handleSaveMediaLibrary}
        onResetMediaLibrary={handleResetMediaLibrary}
        onClearMediaLibrary={handleClearMediaLibrary}
        onAddMediaAsset={handleAddMediaAsset}
        onDeleteMediaAsset={handleDeleteMediaAsset}
        onSyncCloudinary={handleSyncCloudinary}
        onRecheckCloudinary={handleRecheckCloudinary}
        checkingCloudinary={checkingCloudinary}
        cloudinaryConfigured={cloudinaryConfigured}
        cloudinaryStatus={cloudinaryStatus}
        onDeleteReview={handleDeleteReview}
        onSaveSettings={handleSaveSettings}
      />
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded shadow-lg whitespace-nowrap">
          {toastMsg}
        </div>
      )}
    </ErrorBoundary>
  );
}
