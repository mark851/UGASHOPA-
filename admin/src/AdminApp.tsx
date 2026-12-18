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
  setDoc,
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
} from './data/catalog';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  isFirestoreQuotaExceeded,
  isFirestoreQuotaOrUnavailableError,
  noteFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import { fitProductDocUnderLimit, recompressDataUrl } from './lib/imageUtils';
import {
  DEFAULT_SETTINGS,
  parseSellerListingDoc,
  parseStoreBannerDoc,
  parseStoreMediaDoc,
  parseStoreProductDoc,
  readStoreConfigCache,
  sanitizeFirestoreId,
  stripUndefined,
  toMillis,
  writeStoreConfigCache,
} from './lib/storeUtils';
import {
  DeliveryMethod,
  MediaAsset,
  Order,
  OrderStatus,
  PaymentMethod,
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

function buildProductPayload(product: Product, sortOrder: number, updatedBy: string) {
  const safeId = sanitizeFirestoreId(product.id, 'prod');
  const raw: Record<string, unknown> = {
    id: safeId,
    sortOrder,
    name: String(product.name || 'Untitled Product').slice(0, 160),
    brand: String(product.brand || 'UGASHOPA').slice(0, 100),
    category: String(product.category || 'Clothes').slice(0, 80),
    price: Number(product.price || 0),
    image: String(product.image || ''),
    description: String(product.description || '').slice(0, 4000),
    specs: Array.isArray(product.specs) ? product.specs.slice(0, 30) : [],
    rating: typeof product.rating === 'number' ? Math.min(5, Math.max(0, product.rating)) : 4.8,
    reviewCount: typeof product.reviewCount === 'number' ? Math.max(0, product.reviewCount) : 0,
    stock: Math.max(0, Number(product.stock || 0)),
    initialStock: Math.max(0, Number(product.initialStock || product.stock || 0)),
    isFlashSale: Boolean(product.isFlashSale),
    isOfficialStore: product.isOfficialStore !== undefined ? Boolean(product.isOfficialStore) : true,
    isExpress: Boolean(product.isExpress),
  };
  if (product.audience === 'Ladies' || product.audience === 'Men' || product.audience === 'Unisex') {
    raw.audience = product.audience;
  }
  if (typeof product.discountPercent === 'number' && product.discountPercent >= 0) {
    raw.discountPercent = product.discountPercent;
  }
  if (Array.isArray(product.images)) {
    raw.images = product.images.map(String).filter(Boolean).slice(0, 20);
  }
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    raw.variants = product.variants.slice(0, 25);
  }

  const fingerprint = JSON.stringify(stripUndefined(raw));
  return {
    safeId,
    fingerprint,
    docData: {
      ...stripUndefined(raw),
      updatedBy: updatedBy.slice(0, 160),
      updatedAt: serverTimestamp(),
    },
  };
}

function buildBannerPayload(slide: HeroSlide, sortOrder: number, updatedBy: string) {
  const safeId = sanitizeFirestoreId(slide.id, 'slide');
  const raw: Record<string, unknown> = {
    id: safeId,
    sortOrder,
    eyebrow: String(slide.eyebrow || '').slice(0, 120),
    title: String(slide.title || '').slice(0, 200),
    subtitle: String(slide.subtitle || '').slice(0, 500),
    ctaLabel: String(slide.ctaLabel || 'Shop Now').slice(0, 80),
    filterCategory: String(slide.filterCategory || 'All').slice(0, 80),
    image: String(slide.image || ''),
    accentBg: String(slide.accentBg || 'from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent').slice(0, 160),
  };
  if (typeof slide.onlyFlash === 'boolean') {
    raw.onlyFlash = slide.onlyFlash;
  }
  const fingerprint = JSON.stringify(stripUndefined(raw));
  return {
    safeId,
    fingerprint,
    docData: {
      ...stripUndefined(raw),
      updatedBy: updatedBy.slice(0, 160),
      updatedAt: serverTimestamp(),
    },
  };
}

function buildMediaPayload(asset: MediaAsset, updatedBy: string) {
  const safeId = sanitizeFirestoreId(asset.id, 'img');
  const raw: Record<string, unknown> = {
    id: safeId,
    label: String(asset.label || 'Uploaded Image').slice(0, 120),
    url: String(asset.url || ''),
  };
  if (asset.category) {
    raw.category = String(asset.category).slice(0, 60);
  }
  if (typeof asset.createdAtMs === 'number') {
    raw.createdAtMs = asset.createdAtMs;
  }
  const fingerprint = JSON.stringify(stripUndefined(raw));
  return {
    safeId,
    fingerprint,
    docData: {
      ...stripUndefined(raw),
      updatedBy: updatedBy.slice(0, 160),
      updatedAt: serverTimestamp(),
    },
  };
}

export default function AdminApp() {
  const [initialCache] = useState(() => readStoreConfigCache());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const hasCachedProducts = Boolean(initialCache?.products && initialCache.products.length > 0);
  const hasCachedBanners = Boolean(initialCache?.banners && initialCache.banners.length > 0);
  const [configLoaded, setConfigLoaded] = useState<boolean>(
    () => hasCachedProducts && hasCachedBanners,
  );

  const [products, setProducts] = useState<Product[]>(() =>
    hasCachedProducts ? initialCache!.products! : [],
  );
  const [bannerSlides, setBannerSlides] = useState<HeroSlide[]>(() =>
    hasCachedBanners ? initialCache!.banners! : [],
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

  const storeProductDocsRef = useRef<Map<string, string>>(new Map());
  const storeBannerDocsRef = useRef<Map<string, string>>(new Map());
  const storeMediaDocsRef = useRef<Map<string, string>>(new Map());
  const legacyNeedsMarkerRef = useRef({ products: true, banners: true, media: true });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const [connectionChecked, setConnectionChecked] = useState(false);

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

  // Load Storefront catalog, banners, media, and settings via direct getDocs
  useEffect(() => {
    let active = true;

    const applyFallbackCatalog = () => {
      setBannerSlides((prev) =>
        prev.length > 0
          ? prev
          : initialCache?.banners && initialCache.banners.length > 0
            ? initialCache.banners
            : HERO_SLIDES,
      );
      setProducts((prev) =>
        prev.length > 0
          ? prev
          : initialCache?.products && initialCache.products.length > 0
            ? initialCache.products
            : PRODUCTS,
      );
      setMediaLibrary((prev) => {
        if (initialCache?.mediaCleared) return [];
        if (prev.length > 0) return prev;
        if (Array.isArray(initialCache?.media) && initialCache!.media.length > 0) {
          return initialCache!.media;
        }
        return DEFAULT_MEDIA_LIBRARY;
      });
      setConfigLoaded(true);
    };

    const loadAdminCatalog = async () => {
      if (isFirestoreQuotaExceeded()) {
        applyFallbackCatalog();
        return;
      }
      const [configRes, productsRes, bannersRes, mediaRes] = await Promise.allSettled([
        getDocs(query(collection(db, 'storeConfig'), limit(10))),
        getDocs(query(collection(db, 'storeProducts'), limit(200))),
        getDocs(query(collection(db, 'storeBanners'), limit(30))),
        getDocs(query(collection(db, 'storeMedia'), limit(200))),
      ]);

      if (!active) return;

      let legacyProducts: Product[] | undefined;
      let legacyBanners: HeroSlide[] | undefined;
      let legacyMedia: MediaAsset[] | undefined;
      let nextVouchers: PromoVoucher[] | undefined;
      let nextSettings: StoreSettings | undefined;
      let legacyServerChecked = false;
      let anyFailed = false;

      if (configRes.status === 'fulfilled') {
        const snap = configRes.value;
        legacyServerChecked = !snap.metadata.fromCache;
        const docMap = new Map<string, Record<string, unknown>>();
        snap.docs.forEach((d) => docMap.set(d.id, d.data() as Record<string, unknown>));

        const bannersData = docMap.get('banners');
        legacyBanners =
          bannersData && Array.isArray(bannersData.items)
            ? (bannersData.items as HeroSlide[])
            : undefined;
        legacyNeedsMarkerRef.current.banners = !legacyBanners || legacyBanners.length > 0;

        const productsData = docMap.get('products');
        legacyProducts =
          productsData && Array.isArray(productsData.items)
            ? (productsData.items as Product[])
            : undefined;
        legacyNeedsMarkerRef.current.products = !legacyProducts || legacyProducts.length > 0;

        const mediaData = docMap.get('media');
        legacyMedia =
          mediaData && Array.isArray(mediaData.items)
            ? (mediaData.items as MediaAsset[])
            : undefined;
        legacyNeedsMarkerRef.current.media = !legacyMedia || legacyMedia.length > 0;

        const vouchersData = docMap.get('vouchers');
        nextVouchers =
          vouchersData && Array.isArray(vouchersData.items)
            ? (vouchersData.items as PromoVoucher[]).filter((v) => v.discountType === 'percent')
            : legacyServerChecked
              ? VOUCHERS
              : undefined;

        const settingsData = docMap.get('settings');
        nextSettings =
          settingsData && settingsData.settings && typeof settingsData.settings === 'object'
            ? { ...DEFAULT_SETTINGS, ...(settingsData.settings as Partial<StoreSettings>) }
            : undefined;
      } else {
        anyFailed = true;
        noteFirestoreError(configRes.reason, OperationType.LIST, 'storeConfig');
      }

      let collectionProducts: Product[] = [];
      if (productsRes.status === 'fulfilled') {
        const nextFingerprints = new Map<string, string>();
        collectionProducts = productsRes.value.docs
          .map((d) => {
            const p = parseStoreProductDoc(d.id, d.data() as Record<string, unknown>);
            const { safeId, fingerprint } = buildProductPayload(p, p.sortOrder, ADMIN_EMAIL);
            nextFingerprints.set(safeId, fingerprint);
            return p;
          })
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(({ sortOrder: _sort, ...rest }) => rest);
        storeProductDocsRef.current = nextFingerprints;
      } else {
        anyFailed = true;
        noteFirestoreError(productsRes.reason, OperationType.LIST, 'storeProducts');
      }

      let collectionBanners: HeroSlide[] = [];
      if (bannersRes.status === 'fulfilled') {
        const nextFingerprints = new Map<string, string>();
        collectionBanners = bannersRes.value.docs
          .map((d) => {
            const s = parseStoreBannerDoc(d.id, d.data() as Record<string, unknown>);
            const { safeId, fingerprint } = buildBannerPayload(s, s.sortOrder, ADMIN_EMAIL);
            nextFingerprints.set(safeId, fingerprint);
            return s;
          })
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(({ sortOrder: _sort, ...rest }) => rest);
        storeBannerDocsRef.current = nextFingerprints;
      } else {
        anyFailed = true;
        noteFirestoreError(bannersRes.reason, OperationType.LIST, 'storeBanners');
      }

      let collectionMedia: MediaAsset[] = [];
      if (mediaRes.status === 'fulfilled') {
        const nextFingerprints = new Map<string, string>();
        collectionMedia = mediaRes.value.docs
          .map((d) => {
            const m = parseStoreMediaDoc(d.id, d.data() as Record<string, unknown>);
            const { safeId, fingerprint } = buildMediaPayload(m, ADMIN_EMAIL);
            nextFingerprints.set(safeId, fingerprint);
            return m;
          })
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        storeMediaDocsRef.current = nextFingerprints;
      } else {
        anyFailed = true;
        noteFirestoreError(mediaRes.reason, OperationType.LIST, 'storeMedia');
      }

      const nextBanners =
        collectionBanners.length > 0
          ? collectionBanners
          : legacyBanners && legacyBanners.length > 0
            ? legacyBanners
            : initialCache?.banners && initialCache.banners.length > 0
              ? initialCache.banners
              : HERO_SLIDES;

      const nextProducts =
        collectionProducts.length > 0
          ? collectionProducts
          : legacyProducts && legacyProducts.length > 0
            ? legacyProducts
            : initialCache?.products && initialCache.products.length > 0
              ? initialCache.products
              : PRODUCTS;

      const nextMedia =
        collectionMedia.length > 0
          ? collectionMedia
          : legacyMedia && legacyMedia.length > 0
            ? legacyMedia
            : initialCache?.mediaCleared || (legacyServerChecked && !anyFailed && mediaRes.status === 'fulfilled')
              ? []
              : initialCache?.media && initialCache.media.length > 0
                ? initialCache.media
                : DEFAULT_MEDIA_LIBRARY;

      setBannerSlides(nextBanners);
      setProducts(nextProducts);
      setMediaLibrary(nextMedia);
      if (nextVouchers) setVouchers(nextVouchers);
      if (nextSettings) setStoreSettings(nextSettings);

      if (!anyFailed && (legacyServerChecked || collectionProducts.length > 0 || collectionBanners.length > 0)) {
        writeStoreConfigCache({
          banners: nextBanners,
          products: nextProducts,
          media: nextMedia,
          mediaCleared: nextMedia.length === 0,
          ...(nextVouchers ? { vouchers: nextVouchers } : {}),
          ...(nextSettings ? { settings: nextSettings } : {}),
        });
      }
      setConfigLoaded(true);
    };

    loadAdminCatalog().catch(() => applyFallbackCatalog());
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

  // Admin-only live subscriptions for all orders & seller listings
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
      unsubOrders();
      unsubListings();
    };
  }, [authReady, connectionChecked, user]);

  const allReviews = useMemo(() => {
    const combined = [...cloudReviews, ...SEEDED_REVIEWS];
    return combined.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [cloudReviews]);

  const clearLegacyConfigMarker = async (
    configId: 'products' | 'banners' | 'media',
    updatedBy: string,
  ) => {
    if (!legacyNeedsMarkerRef.current[configId]) return;
    try {
      await setDoc(doc(db, 'storeConfig', configId), {
        id: configId,
        items: [],
        updatedBy: updatedBy.slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      legacyNeedsMarkerRef.current[configId] = false;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `storeConfig/${configId}`);
    }
  };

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

  const syncProductsToFirestore = async (next: Product[], successMsg: string) => {
    if (!user) return;
    const updatedBy = user.email || ADMIN_EMAIL;
    const fitted = await Promise.all(next.map((item) => fitProductDocUnderLimit(item)));
    const prepared = fitted.map((item, idx) => {
      const built = buildProductPayload(item, idx, updatedBy);
      return { item: { ...item, id: built.safeId }, ...built };
    });

    const existingMap = storeProductDocsRef.current;
    const nextIds = new Set(prepared.map((p) => p.safeId));
    const toWrite = prepared.filter((p) => existingMap.get(p.safeId) !== p.fingerprint);
    const toDelete = Array.from(existingMap.keys()).filter((id) => !nextIds.has(id));

    try {
      await runInChunks(toWrite, 5, async (entry) => {
        await setDoc(doc(db, 'storeProducts', entry.safeId), entry.docData);
      });
      await runInChunks(toDelete, 10, async (id) => {
        await deleteDoc(doc(db, 'storeProducts', id));
      });
      await clearLegacyConfigMarker('products', updatedBy);

      const nextMap = new Map<string, string>();
      prepared.forEach((p) => nextMap.set(p.safeId, p.fingerprint));
      storeProductDocsRef.current = nextMap;

      const cleanList = prepared.map((p) => p.item);
      setProducts(cleanList);
      writeStoreConfigCache({ products: cleanList });
      showToast(successMsg);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeProducts');
    }
  };

  const handleSaveProducts = async (next: Product[]) => {
    await syncProductsToFirestore(next, 'Catalog saved to store');
  };

  const handleResetCatalog = async () => {
    await syncProductsToFirestore(PRODUCTS, 'Default catalog restored');
  };

  const handleUpdateSellerStatus = async (
    listingId: string,
    status: SellerListingStatus,
    reviewNote?: string,
  ) => {
    if (!user) return;
    const path = `sellerListings/${listingId}`;
    try {
      const updatePayload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (status === 'approved') {
        updatePayload.reviewNote = '';
      } else if (reviewNote !== undefined) {
        updatePayload.reviewNote = reviewNote.trim().slice(0, 400);
      }
      await updateDoc(doc(db, 'sellerListings', listingId), updatePayload);
      showToast(
        status === 'approved'
          ? 'Product approved and published live!'
          : status === 'rejected'
            ? 'Listing rejected with feedback'
            : `Seller listing marked ${status}`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleBulkApprovePending = async () => {
    if (!user) return;
    const pending = sellerListings.filter((l) => l.status === 'pending');
    if (pending.length === 0) return;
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
      handleFirestoreError(err, OperationType.UPDATE, 'sellerListings');
    }
  };

  const handleDeleteSellerListing = async (listingId: string) => {
    if (!user) return;
    const path = `sellerListings/${listingId}`;
    try {
      await deleteDoc(doc(db, 'sellerListings', listingId));
      showToast('Seller listing deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleUpdateSellerListingImage = async (listingId: string, image: string) => {
    if (!user) return;
    const path = `sellerListings/${listingId}`;
    try {
      const safeImage = image ? await recompressDataUrl(image, 1080, 0.78, 820000) : '';
      await updateDoc(doc(db, 'sellerListings', listingId), {
        image: safeImage,
        updatedAt: serverTimestamp(),
      });
      showToast(safeImage ? 'Seller listing image updated' : 'Seller listing image removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const syncBannersToFirestore = async (next: HeroSlide[], successMsg: string) => {
    if (!user) return;
    const updatedBy = user.email || ADMIN_EMAIL;
    const prepared = await Promise.all(
      next.map(async (slide, idx) => {
        const safeImg = slide.image
          ? await recompressDataUrl(slide.image, 1280, 0.8, 860000)
          : '';
        const cleanSlide = { ...slide, image: safeImg };
        const built = buildBannerPayload(cleanSlide, idx, updatedBy);
        return { slide: { ...cleanSlide, id: built.safeId }, ...built };
      }),
    );

    const existingMap = storeBannerDocsRef.current;
    const nextIds = new Set(prepared.map((b) => b.safeId));
    const toWrite = prepared.filter((b) => existingMap.get(b.safeId) !== b.fingerprint);
    const toDelete = Array.from(existingMap.keys()).filter((id) => !nextIds.has(id));

    try {
      await runInChunks(toWrite, 5, async (entry) => {
        await setDoc(doc(db, 'storeBanners', entry.safeId), entry.docData);
      });
      await runInChunks(toDelete, 10, async (id) => {
        await deleteDoc(doc(db, 'storeBanners', id));
      });
      await clearLegacyConfigMarker('banners', updatedBy);

      const nextMap = new Map<string, string>();
      prepared.forEach((b) => nextMap.set(b.safeId, b.fingerprint));
      storeBannerDocsRef.current = nextMap;

      const cleanList = prepared.map((b) => b.slide);
      setBannerSlides(cleanList);
      writeStoreConfigCache({ banners: cleanList });
      showToast(successMsg);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeBanners');
    }
  };

  const handleSaveSlides = async (next: HeroSlide[]) => {
    await syncBannersToFirestore(next, 'Hero banners published');
  };

  const handleResetSlides = async () => {
    await syncBannersToFirestore(HERO_SLIDES, 'Default banners restored');
  };

  const handleSaveVouchers = async (next: PromoVoucher[]) => {
    if (!user) return;
    const path = 'storeConfig/vouchers';
    const sanitized = stripUndefined(next);
    try {
      await setDoc(doc(db, 'storeConfig', 'vouchers'), {
        id: 'vouchers',
        items: sanitized,
        updatedBy: (user.email || ADMIN_EMAIL).slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      setVouchers(next);
      writeStoreConfigCache({ vouchers: next });
      showToast('Vouchers updated');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const syncMediaToFirestore = async (next: MediaAsset[], successMsg: string) => {
    const updatedBy = user?.email || ADMIN_EMAIL;
    const prepared = await Promise.all(
      next.map(async (asset) => {
        const safeUrl = await recompressDataUrl(asset.url, 1080, 0.8, 860000);
        const cleanAsset = { ...asset, url: safeUrl };
        const built = buildMediaPayload(cleanAsset, updatedBy);
        return { asset: { ...cleanAsset, id: built.safeId }, ...built };
      }),
    );

    const cleanList = prepared.map((m) => m.asset);
    const applyLocal = (msg: string) => {
      setMediaLibrary(cleanList);
      writeStoreConfigCache({ media: cleanList, mediaCleared: cleanList.length === 0 });
      showToast(msg);
    };

    if (!user || isFirestoreQuotaExceeded()) {
      applyLocal(user ? `${successMsg} (saved locally)` : successMsg);
      return;
    }

    const existingMap = storeMediaDocsRef.current;
    const nextIds = new Set(prepared.map((m) => m.safeId));
    const toWrite = prepared.filter((m) => existingMap.get(m.safeId) !== m.fingerprint);
    const toDelete = Array.from(existingMap.keys()).filter((id) => !nextIds.has(id));

    try {
      await runInChunks(toWrite, 5, async (entry) => {
        await setDoc(doc(db, 'storeMedia', entry.safeId), entry.docData);
      });
      await runInChunks(toDelete, 10, async (id) => {
        await deleteDoc(doc(db, 'storeMedia', id));
      });
      if (legacyNeedsMarkerRef.current.media) {
        await clearLegacyConfigMarker('media', updatedBy);
      }

      const nextMap = new Map<string, string>();
      prepared.forEach((m) => nextMap.set(m.safeId, m.fingerprint));
      storeMediaDocsRef.current = nextMap;

      applyLocal(successMsg);
    } catch (err) {
      if (isFirestoreQuotaOrUnavailableError(err)) {
        noteFirestoreError(err, OperationType.WRITE, 'storeMedia');
        applyLocal(`${successMsg} (saved locally — cloud sync paused)`);
        return;
      }
      handleFirestoreError(err, OperationType.WRITE, 'storeMedia');
    }
  };

  const handleSaveMediaLibrary = async (next: MediaAsset[]) => {
    await syncMediaToFirestore(next, 'Image library updated');
  };

  const handleResetMediaLibrary = async () => {
    await syncMediaToFirestore(DEFAULT_MEDIA_LIBRARY, 'Default images restored');
  };

  const handleClearMediaLibrary = async () => {
    const updatedBy = user?.email || ADMIN_EMAIL;
    const idsToDelete = Array.from(
      new Set([...storeMediaDocsRef.current.keys(), ...mediaLibrary.map((m) => sanitizeFirestoreId(m.id, 'img'))]),
    );

    const applyCleared = (msg: string) => {
      storeMediaDocsRef.current.clear();
      setMediaLibrary([]);
      writeStoreConfigCache({ media: [], mediaCleared: true });
      showToast(msg);
    };

    if (!user || isFirestoreQuotaExceeded()) {
      applyCleared(user ? 'All images deleted locally (cloud sync paused)' : 'Image library cleared');
      return;
    }

    try {
      await runInChunks(idsToDelete, 10, async (id) => {
        await deleteDoc(doc(db, 'storeMedia', id));
      });
      if (legacyNeedsMarkerRef.current.media) {
        await clearLegacyConfigMarker('media', updatedBy);
      }
      applyCleared('All storefront images deleted — ready to upload yours');
    } catch (err) {
      if (isFirestoreQuotaOrUnavailableError(err)) {
        noteFirestoreError(err, OperationType.DELETE, 'storeMedia');
        applyCleared('All images deleted locally (cloud sync paused)');
        return;
      }
      handleFirestoreError(err, OperationType.DELETE, 'storeMedia');
    }
  };

  const handleAddMediaAsset = async (asset: Omit<MediaAsset, 'id' | 'createdAtMs'>) => {
    const cleanUrl = asset.url.trim();
    if (!cleanUrl) return;
    if (mediaLibrary.some((m) => m.url === cleanUrl)) return;

    const safeUrl = await recompressDataUrl(cleanUrl, 1080, 0.8, 860000);
    const nextAsset: MediaAsset = {
      id: sanitizeFirestoreId(`img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, 'img'),
      label: (asset.label.trim() || 'Uploaded Image').slice(0, 120),
      url: safeUrl,
      category: asset.category || 'Banners',
      createdAtMs: Date.now(),
    };

    const applyLocalAdd = (msg: string) => {
      setMediaLibrary((prev) => {
        const next = [nextAsset, ...prev.filter((m) => m.id !== nextAsset.id)];
        writeStoreConfigCache({ media: next, mediaCleared: false });
        return next;
      });
      showToast(msg);
    };

    if (!user || isFirestoreQuotaExceeded()) {
      applyLocalAdd(user ? 'Image added locally (cloud sync paused)' : 'Image added to library');
      return;
    }

    const updatedBy = user.email || ADMIN_EMAIL;
    const { safeId, fingerprint, docData } = buildMediaPayload(nextAsset, updatedBy);
    try {
      await setDoc(doc(db, 'storeMedia', safeId), docData);
      if (legacyNeedsMarkerRef.current.media) {
        await clearLegacyConfigMarker('media', updatedBy);
      }
      storeMediaDocsRef.current.set(safeId, fingerprint);
      applyLocalAdd('Image added to library');
    } catch (err) {
      if (isFirestoreQuotaOrUnavailableError(err)) {
        noteFirestoreError(err, OperationType.WRITE, `storeMedia/${safeId}`);
        applyLocalAdd('Image added locally (cloud sync paused)');
        return;
      }
      handleFirestoreError(err, OperationType.WRITE, `storeMedia/${safeId}`);
    }
  };

  const handleDeleteMediaAsset = async (id: string) => {
    const safeId = sanitizeFirestoreId(id, 'img');
    const applyLocalDelete = (msg: string) => {
      storeMediaDocsRef.current.delete(id);
      storeMediaDocsRef.current.delete(safeId);
      setMediaLibrary((prev) => {
        const next = prev.filter((m) => m.id !== id && m.id !== safeId);
        writeStoreConfigCache({ media: next, mediaCleared: next.length === 0 });
        return next;
      });
      showToast(msg);
    };

    if (!user || isFirestoreQuotaExceeded()) {
      applyLocalDelete(user ? 'Image deleted locally (cloud sync paused)' : 'Image deleted from library');
      return;
    }

    try {
      if (storeMediaDocsRef.current.has(safeId)) {
        await deleteDoc(doc(db, 'storeMedia', safeId));
      } else if (storeMediaDocsRef.current.has(id)) {
        await deleteDoc(doc(db, 'storeMedia', id));
      } else {
        await deleteDoc(doc(db, 'storeMedia', safeId));
      }
      if (legacyNeedsMarkerRef.current.media) {
        await clearLegacyConfigMarker('media', user.email || ADMIN_EMAIL);
      }
      applyLocalDelete('Image deleted from library');
    } catch (err) {
      if (isFirestoreQuotaOrUnavailableError(err)) {
        noteFirestoreError(err, OperationType.DELETE, `storeMedia/${safeId}`);
        applyLocalDelete('Image deleted locally (cloud sync paused)');
        return;
      }
      handleFirestoreError(err, OperationType.DELETE, `storeMedia/${safeId}`);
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

  const handleSaveSettings = async (next: StoreSettings) => {
    if (!user) return;
    setStoreSettings(next);
    const path = 'storeConfig/settings';
    try {
      await setDoc(doc(db, 'storeConfig', 'settings'), {
        id: 'settings',
        settings: stripUndefined(next),
        updatedBy: (user.email || ADMIN_EMAIL).slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      writeStoreConfigCache({ settings: next });
      showToast('Store settings saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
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
