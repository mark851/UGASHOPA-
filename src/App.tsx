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
  where,
} from 'firebase/firestore';
import { AccountAndOrdersModal } from './components/AccountAndOrdersModal';
import { CartDrawer } from './components/CartDrawer';
import {
  AudienceFilter,
  CatalogSection,
  PriceRangeFilter,
  SortOption,
} from './components/CatalogSection';
import { CheckoutModal } from './components/CheckoutModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlashSalesSection } from './components/FlashSalesSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HelpDrawer } from './components/HelpDrawer';
import { HeroMarketplace } from './components/HeroMarketplace';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductDetailModal } from './components/ProductDetailModal';
import { SellerCenterModal } from './components/SellerCenterModal';
import {
  categoryUsesAudience,
  DEFAULT_MEDIA_LIBRARY,
  HERO_SLIDES,
  HeroSlide,
  PRODUCTS,
  SEEDED_REVIEWS,
  VOUCHERS,
} from './lib/catalog';
import {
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
import { readLocalStoreConfig, subscribeStoreConfigUpdates } from './lib/localStoreDb';
import {
  fetchImageStorageStatus,
  fetchServerStoreConfig,
  uploadSellerImageToServer,
} from './lib/mediaApi';
import {
  DEFAULT_SETTINGS,
  parseSellerListingDoc,
  readStoreConfigCache,
  sellerListingToProduct,
  StoreConfigCache,
  stripUndefined,
  toMillis,
  writeStoreConfigCache,
} from './lib/storeUtils';
import {
  AccountTab,
  CartItem,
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
  UserAddress,
} from './types';

export default function App() {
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

  // Storefront Config synced live from Firestore / IndexedDB (never resurrects deleted banners/products/images)
  const [products, setProducts] = useState<Product[]>(() =>
    initialCache?.productsCleared ? [] : (hasCachedProducts ? initialCache!.products! : []),
  );
  const [bannerSlides, setBannerSlides] = useState<HeroSlide[]>(() =>
    initialCache?.bannersCleared ? [] : (hasCachedBanners ? initialCache!.banners! : []),
  );
  const [vouchers, setVouchers] = useState<PromoVoucher[]>(() =>
    (initialCache?.vouchers && initialCache.vouchers.length > 0 ? initialCache.vouchers : VOUCHERS).filter(
      (v) => v.discountType === 'percent',
    ),
  );
  const [mediaLibrary, setMediaLibrary] = useState<MediaAsset[]>(() =>
    initialCache?.mediaCleared ? [] : (initialCache?.media ?? []),
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => initialCache?.settings ?? DEFAULT_SETTINGS);

  // Client Seller Marketplace state synced from Firestore /sellerListings
  const [approvedSellerListings, setApprovedSellerListings] = useState<SellerListing[]>([]);
  const [mySellerListings, setMySellerListings] = useState<SellerListing[]>([]);

  // Catalog filters & state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('All');
  const [companyFilter, setCompanyFilter] = useState<string>('All');
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>('all');
  const [onlyExpress, setOnlyExpress] = useState(false);
  const [onlyOfficial, setOnlyOfficial] = useState(false);
  const [onlySellerListings, setOnlySellerListings] = useState(false);
  const [onlyFlash, setOnlyFlash] = useState(false);
  const [minRatingFourHalf, setMinRatingFourHalf] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  // Persistent customer commerce state
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('dorah_jumia_cart') || '[]');
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('dorah_jumia_wishlist') || '[]');
    } catch {
      return [];
    }
  });
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('dorah_jumia_recent') || '[]');
    } catch {
      return [];
    }
  });
  const [guestOrders, setGuestOrders] = useState<Order[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('dorah_jumia_guest_orders') || '[]');
    } catch {
      return [];
    }
  });

  const [cloudOrders, setCloudOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [cloudReviews, setCloudReviews] = useState<ProductReview[]>([]);
  const [appliedVoucher, setAppliedVoucher] = useState<PromoVoucher | null>(null);
  const [bannerSlideIndex, setBannerSlideIndex] = useState(0);

  // Customer Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<AccountTab>('orders');
  const [helpOpen, setHelpOpen] = useState(false);
  const [sellerCenterOpen, setSellerCenterOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const cloudinaryConfiguredRef = useRef<boolean | null>(null);
  const lastServerUpdatedRef = useRef<number>(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2400);
  };

  // Sync localStorage
  useEffect(() => {
    localStorage.setItem('dorah_jumia_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem('dorah_jumia_wishlist', JSON.stringify(wishlistIds));
    }
  }, [wishlistIds, user]);

  useEffect(() => {
    localStorage.setItem('dorah_jumia_recent', JSON.stringify(recentlyViewedIds));
  }, [recentlyViewedIds]);

  useEffect(() => {
    localStorage.setItem('dorah_jumia_guest_orders', JSON.stringify(guestOrders));
  }, [guestOrders]);

  // Startup connection test & Auth listener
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

  // Load Storefront catalog, banners, image library, vouchers, and settings from our own server API + IndexedDB + live Admin tab sync (zero Firebase Firestore!)
  useEffect(() => {
    let active = true;

    const applyConfigPatch = (patch: Partial<StoreConfigCache>) => {
      if (!patch || typeof patch !== 'object') return;
      if (patch.bannersCleared) {
        setBannerSlides([]);
      } else if (Array.isArray(patch.banners)) {
        setBannerSlides(patch.banners);
      }
      if (patch.productsCleared) {
        setProducts([]);
      } else if (Array.isArray(patch.products)) {
        setProducts(patch.products);
      }
      if (patch.mediaCleared) {
        setMediaLibrary([]);
      } else if (Array.isArray(patch.media)) {
        setMediaLibrary(patch.media);
      }
      if (Array.isArray(patch.vouchers)) {
        setVouchers(patch.vouchers.filter((v) => v.discountType === 'percent'));
      }
      if (patch.settings) {
        setStoreSettings({ ...DEFAULT_SETTINGS, ...patch.settings });
      }
      if (
        patch.banners !== undefined ||
        patch.bannersCleared ||
        patch.products !== undefined ||
        patch.productsCleared
      ) {
        setConfigLoaded(true);
      }
    };

    const unsubLocalSync = subscribeStoreConfigUpdates((patch) => {
      if (!active) return;
      applyConfigPatch(patch);
    });

    let inFlight = false;

    const loadStorefront = async (includeIdb = false) => {
      if (inFlight) return;
      inFlight = true;
      try {
        const [idbCache, serverState] = await Promise.all([
          includeIdb ? readLocalStoreConfig() : Promise.resolve(null),
          fetchServerStoreConfig(),
        ]);
        if (!active) return;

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

        // Skip redundant re-renders during background polling if server state timestamp is unchanged
        if (
          !includeIdb &&
          hasServer &&
          serverState &&
          typeof serverState.updatedAtMs === 'number' &&
          serverState.updatedAtMs > 0 &&
          serverState.updatedAtMs === lastServerUpdatedRef.current
        ) {
          return;
        }

        if (hasServer && serverState && typeof serverState.updatedAtMs === 'number') {
          lastServerUpdatedRef.current = serverState.updatedAtMs;
        }

        const localMerged = includeIdb ? { ...(initialCache || {}), ...(idbCache || {}) } : {};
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
        if (!includeIdb && !hasServer) return;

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

        if (includeIdb || serverState?.banners !== undefined || serverState?.bannersCleared) {
          setBannerSlides(nextBanners);
        }
        if (includeIdb || serverState?.products !== undefined || serverState?.productsCleared) {
          setProducts(nextProducts);
        }
        if (includeIdb || serverState?.media !== undefined || serverState?.mediaCleared) {
          setMediaLibrary(nextMedia);
        }

        if (Array.isArray(source.vouchers) && source.vouchers.length > 0) {
          setVouchers(source.vouchers.filter((v) => v.discountType === 'percent'));
        }
        if (source.settings) {
          setStoreSettings({ ...DEFAULT_SETTINGS, ...source.settings });
        }

        if (hasServer && serverState) {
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
      } finally {
        inFlight = false;
      }
    };

    void loadStorefront(true);
    void fetchImageStorageStatus().then((status) => {
      if (active && status) {
        cloudinaryConfiguredRef.current = status.configured;
      }
    });

    const handleRefresh = () => {
      if (document.visibilityState === 'visible') {
        void loadStorefront(false);
      }
    };
    const pollTimer = window.setInterval(handleRefresh, 10000);
    document.addEventListener('visibilitychange', handleRefresh);
    window.addEventListener('focus', handleRefresh);

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      unsubLocalSync();
      document.removeEventListener('visibilitychange', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
    };
  }, [initialCache]);

  // Live subscription to Approved Public Client Seller Listings
  useEffect(() => {
    if (!authReady || !connectionChecked || isFirestoreQuotaExceeded()) return;
    const q = query(
      collection(db, 'sellerListings'),
      where('status', '==', 'approved'),
      limit(60),
    );
    const unsubApproved = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => parseSellerListingDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setApprovedSellerListings(list);
      },
      (err) => {
        noteFirestoreError(err, OperationType.LIST, 'sellerListings');
      },
    );
    return unsubApproved;
  }, [authReady, connectionChecked]);

  // Load public product reviews
  useEffect(() => {
    if (!authReady || !connectionChecked || isFirestoreQuotaExceeded()) return;
    let active = true;
    const loadReviews = async () => {
      try {
        const q = query(collection(db, 'reviews'), limit(50));
        const snap = await getDocs(q);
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

  // Sync private customer profile, wishlist, addresses, orders, and own seller listings when signed in
  useEffect(() => {
    if (!authReady || !connectionChecked || !user || isFirestoreQuotaExceeded()) {
      if (!user) {
        setCloudOrders([]);
        setAddresses([]);
        setMySellerListings([]);
      }
      return;
    }

    const uid = user.uid;

    const syncProfile = async () => {
      const profilePath = `users/${uid}/profile/main`;
      try {
        await setDoc(
          doc(db, 'users', uid, 'profile', 'main'),
          {
            uid,
            displayName: (user.displayName || 'Customer').slice(0, 100),
            ...(user.email ? { email: user.email.slice(0, 160) } : {}),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch (err) {
        noteFirestoreError(err, OperationType.WRITE, profilePath);
      }
    };

    const loadWishlist = async () => {
      const path = `users/${uid}/wishlist`;
      try {
        const q = query(collection(db, 'users', uid, 'wishlist'), where('ownerId', '==', uid), limit(50));
        const snap = await getDocs(q);
        setWishlistIds(snap.docs.map((d) => d.id));
      } catch (err) {
        noteFirestoreError(err, OperationType.LIST, path);
      }
    };

    const loadAddresses = async () => {
      const path = `users/${uid}/addresses`;
      try {
        const q = query(collection(db, 'users', uid, 'addresses'), where('ownerId', '==', uid), limit(25));
        const snap = await getDocs(q);
        const list: UserAddress[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || uid),
            fullName: String(data.fullName || ''),
            phone: String(data.phone || ''),
            city: String(data.city || 'Kampala'),
            street: String(data.street || ''),
            landmark: data.landmark ? String(data.landmark) : undefined,
            isDefault: Boolean(data.isDefault),
          };
        });
        setAddresses(list);
      } catch (err) {
        noteFirestoreError(err, OperationType.LIST, path);
      }
    };

    syncProfile();
    loadWishlist();
    loadAddresses();

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('ownerId', '==', uid), limit(40)),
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
        setCloudOrders(list);
      },
      (err) => {
        noteFirestoreError(err, OperationType.LIST, 'orders');
      },
    );

    const unsubMyListings = onSnapshot(
      query(collection(db, 'sellerListings'), where('sellerId', '==', uid), limit(40)),
      (snap) => {
        const list = snap.docs
          .map((d) => parseSellerListingDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMySellerListings(list);
      },
      (err) => {
        noteFirestoreError(err, OperationType.LIST, 'sellerListings');
      },
    );

    return () => {
      unsubOrders();
      unsubMyListings();
    };
  }, [authReady, connectionChecked, user]);

  // Combined Marketplace Catalog (Official Store + Approved Client Seller Listings)
  const allMarketplaceProducts = useMemo(() => {
    const sellerProducts = approvedSellerListings
      .filter((l) => l.stock > 0)
      .map(sellerListingToProduct);
    return [...products, ...sellerProducts];
  }, [products, approvedSellerListings]);

  // Combined Reviews & Orders
  const allReviews = useMemo(() => {
    const combined = [...cloudReviews, ...SEEDED_REVIEWS];
    return combined.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [cloudReviews]);

  const activeOrders = useMemo(() => {
    if (!user) return guestOrders;
    const seen = new Set(cloudOrders.map((o) => o.id));
    const localOnly = guestOrders.filter((o) => o.ownerId === user.uid && !seen.has(o.id));
    return [...localOnly, ...cloudOrders].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [user, cloudOrders, guestOrders]);

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allMarketplaceProducts.filter((p) => {
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (audienceFilter !== 'All' && (activeCategory === 'All' || categoryUsesAudience(activeCategory))) {
        if (!categoryUsesAudience(p.category)) return false;
        if (!p.audience || (p.audience !== audienceFilter && p.audience !== 'Unisex')) return false;
      }
      if (companyFilter !== 'All') {
        const target = companyFilter.toLowerCase();
        const hayBrand = `${p.brand || ''} ${p.name || ''}`.toLowerCase();
        const tokens = target.split(/[\/,]+/).map((t) => t.trim()).filter(Boolean);
        const matchesBrand =
          hayBrand.includes(target) ||
          tokens.some((t) => t.length >= 2 && hayBrand.includes(t));
        if (!matchesBrand) return false;
      }
      if (onlyExpress && !p.isExpress) return false;
      if (onlyOfficial && !p.isOfficialStore) return false;
      if (onlySellerListings && !p.isSellerListing) return false;
      if (onlyFlash && !p.isFlashSale) return false;
      if (minRatingFourHalf && p.rating < 4.5) return false;
      if (priceRange === 'under50' && p.price >= 50000) return false;
      if (priceRange === '50to120' && (p.price < 50000 || p.price > 120000)) return false;
      if (priceRange === 'over120' && p.price <= 120000) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.brand} ${p.audience || ''} ${p.sellerName || ''} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    switch (sortBy) {
      case 'price-asc':
        return [...list].sort((a, b) => a.price - b.price);
      case 'price-desc':
        return [...list].sort((a, b) => b.price - a.price);
      case 'rating':
        return [...list].sort((a, b) => b.rating - a.rating);
      case 'discount':
        return [...list].sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0));
      default:
        return [...list].sort((a, b) => b.reviewCount - a.reviewCount);
    }
  }, [
    allMarketplaceProducts,
    searchQuery,
    activeCategory,
    audienceFilter,
    companyFilter,
    priceRange,
    onlyExpress,
    onlyOfficial,
    onlySellerListings,
    onlyFlash,
    minRatingFourHalf,
    sortBy,
  ]);

  const scrollToCatalog = () => {
    window.setTimeout(() => {
      document.getElementById('marketplace-catalog')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setActiveCategory('All');
    setAudienceFilter('All');
    setCompanyFilter('All');
    setPriceRange('all');
    setOnlyExpress(false);
    setOnlyOfficial(false);
    setOnlySellerListings(false);
    setOnlyFlash(false);
    setMinRatingFourHalf(false);
    setSortBy('popular');
  };

  const handleSelectCategory = (category: string, flash?: boolean) => {
    setActiveCategory(category);
    setCompanyFilter('All');
    if (category !== 'All' && !categoryUsesAudience(category)) {
      setAudienceFilter('All');
    }
    if (flash !== undefined) setOnlyFlash(flash);
    else setOnlyFlash(false);
    scrollToCatalog();
  };

  const handleSelectAudience = (audience: AudienceFilter) => {
    handleClearFilters();
    setAudienceFilter(audience);
    scrollToCatalog();
  };

  const handleQuickFilter = (
    preset: 'flash' | 'official' | 'under50' | 'express' | 'bridal' | 'kits' | 'custom' | 'vouchers',
  ) => {
    if (preset === 'vouchers') {
      setAccountTab('vouchers');
      setAccountOpen(true);
      return;
    }
    handleClearFilters();
    if (preset === 'flash') setOnlyFlash(true);
    if (preset === 'official') setOnlyOfficial(true);
    if (preset === 'express') setOnlyExpress(true);
    if (preset === 'under50') setPriceRange('under50');
    if (preset === 'bridal') setActiveCategory('Pearl Beads');
    if (preset === 'kits') setActiveCategory('Acrylic Beads');
    if (preset === 'custom') setActiveCategory('Custom Orders');
    scrollToCatalog();
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setRecentlyViewedIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6));
  };

  const handleAddToCart = (product: Product, qty = 1, variantLabel?: string) => {
    const resolvedVariant = variantLabel || product.variants?.[0]?.label;
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.variantLabel === resolvedVariant,
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + qty };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          image: product.image,
          price: product.price,
          variantLabel: resolvedVariant,
          qty,
          ...(product.sellerId ? { sellerId: product.sellerId } : {}),
          ...(product.sellerName ? { sellerName: product.sellerName } : {}),
          ...(product.sellerPhone ? { sellerPhone: product.sellerPhone } : {}),
        },
      ];
    });
    showToast(`Added "${product.name}" to cart`);
  };

  const handleUpdateCartQtyByProduct = (productId: string, delta: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === productId);
      if (idx === -1) return prev;
      const nextQty = prev[idx].qty + delta;
      if (nextQty < 1) return prev.filter((_, i) => i !== idx);
      const copy = [...prev];
      copy[idx] = { ...copy[idx], qty: nextQty };
      return copy;
    });
  };

  const handleUpdateCartQtyExact = (
    productId: string,
    variantLabel: string | undefined,
    delta: number,
  ) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.variantLabel === variantLabel
            ? { ...item, qty: item.qty + delta }
            : item,
        )
        .filter((item) => item.qty > 0),
    );
  };

  const handleRemoveCartItem = (productId: string, variantLabel?: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.variantLabel === variantLabel)),
    );
  };

  const handleToggleWishlist = async (productId: string) => {
    const isSaved = wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      isSaved ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
    showToast(isSaved ? 'Removed from Saved Items' : 'Saved to your wishlist');

    if (user) {
      const path = `users/${user.uid}/wishlist/${productId}`;
      try {
        if (isSaved) {
          await deleteDoc(doc(db, 'users', user.uid, 'wishlist', productId));
        } else {
          await setDoc(doc(db, 'users', user.uid, 'wishlist', productId), {
            productId,
            ownerId: user.uid,
            addedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }
  };

  const handleApplyVoucher = (rawCode: string): { ok: boolean; message: string } => {
    const code = rawCode.trim().toUpperCase();
    const voucher = vouchers.find((v) => v.code === code);
    if (!voucher) return { ok: false, message: 'Invalid voucher code.' };
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    if (subtotal < voucher.minSubtotal) {
      return {
        ok: false,
        message: `${voucher.code} requires minimum UGX ${voucher.minSubtotal.toLocaleString('en-US')}.`,
      };
    }
    setAppliedVoucher(voucher);
    showToast(`Voucher ${voucher.code} applied`);
    return { ok: true, message: `${voucher.code} applied!` };
  };

  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    deliveryCity: string;
    deliveryMethod: DeliveryMethod;
    addressSummary: string;
    paymentMethod: PaymentMethod;
    deliveryFee: number;
    discountAmount: number;
    subtotal: number;
    total: number;
    saveAddress: boolean;
    street: string;
    landmark: string;
  }): Promise<Order> => {
    const orderId = `ord_${Date.now()}`;
    const orderNumber = `UG-${Math.floor(1000 + Math.random() * 9000)}`;
    const items = cart.slice(0, 25).map((item) => ({
      productId: item.productId,
      name: item.name,
      image: item.image,
      price: item.price,
      variantLabel: item.variantLabel || 'Standard',
      qty: item.qty,
      ...(item.sellerId ? { sellerId: item.sellerId } : {}),
      ...(item.sellerName ? { sellerName: item.sellerName } : {}),
      ...(item.sellerPhone ? { sellerPhone: item.sellerPhone } : {}),
    }));

    const createdOrder: Order = {
      id: orderId,
      orderNumber,
      ownerId: user ? user.uid : 'guest',
      customerName: payload.customerName.slice(0, 100),
      customerPhone: payload.customerPhone.slice(0, 30),
      deliveryCity: payload.deliveryCity.slice(0, 60),
      deliveryMethod: payload.deliveryMethod,
      addressSummary: payload.addressSummary.slice(0, 250),
      paymentMethod: payload.paymentMethod,
      ...(appliedVoucher ? { promoCode: appliedVoucher.code } : {}),
      subtotal: payload.subtotal,
      deliveryFee: payload.deliveryFee,
      discountAmount: payload.discountAmount,
      total: payload.total,
      status: 'placed',
      items,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };

    if (user) {
      const orderPath = `orders/${orderId}`;
      try {
        await setDoc(doc(db, 'orders', orderId), {
          id: orderId,
          orderNumber,
          ownerId: user.uid,
          customerName: createdOrder.customerName,
          customerPhone: createdOrder.customerPhone,
          deliveryCity: createdOrder.deliveryCity,
          deliveryMethod: payload.deliveryMethod,
          addressSummary: createdOrder.addressSummary,
          paymentMethod: payload.paymentMethod,
          ...(appliedVoucher ? { promoCode: appliedVoucher.code } : {}),
          subtotal: payload.subtotal,
          deliveryFee: payload.deliveryFee,
          discountAmount: payload.discountAmount,
          total: payload.total,
          status: 'placed',
          items,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (payload.saveAddress) {
          const addrId = `addr_${Date.now()}`;
          await setDoc(doc(db, 'users', user.uid, 'addresses', addrId), {
            id: addrId,
            ownerId: user.uid,
            fullName: payload.customerName.slice(0, 100),
            phone: payload.customerPhone.slice(0, 30),
            city: payload.deliveryCity.slice(0, 60),
            street: payload.street.slice(0, 200),
            ...(payload.landmark ? { landmark: payload.landmark.slice(0, 150) } : {}),
            isDefault: addresses.length === 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setAddresses((prev) => [
            ...prev,
            {
              id: addrId,
              ownerId: user.uid,
              fullName: payload.customerName,
              phone: payload.customerPhone,
              city: payload.deliveryCity,
              street: payload.street,
              landmark: payload.landmark || undefined,
              isDefault: addresses.length === 0,
            },
          ]);
        }
      } catch (err) {
        if (isFirestoreQuotaOrUnavailableError(err)) {
          setGuestOrders((prev) => [createdOrder, ...prev]);
          setCart([]);
          setAppliedVoucher(null);
          showToast(`Order #${orderNumber} saved locally — confirm with seller on WhatsApp`);
          return createdOrder;
        }
        handleFirestoreError(err, OperationType.CREATE, orderPath);
      }
    } else {
      setGuestOrders((prev) => [createdOrder, ...prev]);
    }

    setCart([]);
    setAppliedVoucher(null);
    showToast(`Order #${orderNumber} placed — confirm with seller on WhatsApp`);
    return createdOrder;
  };

  const handleCancelOrder = async (orderId: string) => {
    if (user) {
      const path = `orders/${orderId}`;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        showToast('Order cancelled');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      setGuestOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o)),
      );
      showToast('Order cancelled');
    }
  };

  const handleAddAddress = async (addr: Omit<UserAddress, 'id' | 'ownerId'>) => {
    if (!user) return;
    const addrId = `addr_${Date.now()}`;
    const path = `users/${user.uid}/addresses/${addrId}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'addresses', addrId), {
        id: addrId,
        ownerId: user.uid,
        fullName: addr.fullName.slice(0, 100),
        phone: addr.phone.slice(0, 30),
        city: addr.city.slice(0, 60),
        street: addr.street.slice(0, 200),
        ...(addr.landmark ? { landmark: addr.landmark.slice(0, 150) } : {}),
        isDefault: addr.isDefault,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAddresses((prev) => [...prev, { ...addr, id: addrId, ownerId: user.uid }]);
      showToast('Address saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    if (!user) return;
    const path = `users/${user.uid}/addresses/${addrId}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'addresses', addrId));
      setAddresses((prev) => prev.filter((a) => a.id !== addrId));
      showToast('Address deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSubmitReview = async (
    productId: string,
    rating: number,
    title: string,
    comment: string,
  ) => {
    if (!user) return;
    const reviewId = `rev_${Date.now()}`;
    const path = `reviews/${reviewId}`;
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        id: reviewId,
        productId,
        authorId: user.uid,
        authorName: (user.displayName || 'Customer').slice(0, 80),
        rating,
        title: title.slice(0, 100),
        comment: comment.slice(0, 800),
        verifiedPurchase: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCloudReviews((prev) => [
        {
          id: reviewId,
          productId,
          authorId: user.uid,
          authorName: user.displayName || 'Customer',
          rating,
          title,
          comment,
          verifiedPurchase: true,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
      showToast('Thank you for your review!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  // --- Client Seller Center Handlers ---
  const handleSaveSellerListing = async (
    payload: Omit<SellerListing, 'id' | 'sellerId' | 'createdAtMs' | 'updatedAtMs'>,
    existingId?: string,
  ) => {
    if (!user) return;
    const listingId = existingId || `sell_${Date.now()}`;
    const path = `sellerListings/${listingId}`;
    const rawCleanImages = Array.from(
      new Set([payload.image, ...(payload.images || [])].map((u) => u.trim()).filter(Boolean)),
    ).slice(0, 5);
    const hasInlineImages = rawCleanImages.some((img) => img.startsWith('data:image/'));
    let cleanImages = rawCleanImages;
    if (hasInlineImages && cloudinaryConfiguredRef.current !== false) {
      const idToken = await user.getIdToken().catch(() => undefined);
      cleanImages = await Promise.all(
        rawCleanImages.map(async (img) => {
          if (!img.startsWith('data:image/')) return img;
          const uploadedUrl = await uploadSellerImageToServer(img, payload.name, idToken, 6000);
          return uploadedUrl || img;
        }),
      );
    }
    const cleanVariants = (payload.variants || [])
      .filter((v) => v.label.trim().length > 0)
      .slice(0, 12)
      .map((v, idx) => ({
        id: (v.id || `var_${idx}_${Date.now()}`).slice(0, 40),
        label: v.label.trim().slice(0, 40),
        swatch: (v.swatch || '#282828').slice(0, 20),
      }));

    const safeSellerName = payload.sellerName.trim().slice(0, 80);
    const safeName = payload.name.trim().slice(0, 120);
    const safeBrand = (payload.brand.trim() || safeSellerName || 'Independent Seller').slice(0, 80);
    const safeDescription = payload.description.trim().slice(0, 1000);
    const coverImage = cleanImages[0] || payload.image;
    const storedImages =
      coverImage && coverImage.startsWith('data:image/')
        ? cleanImages.slice(1)
        : cleanImages;
    const listingFields = stripUndefined({
      sellerName: safeSellerName.length >= 2 ? safeSellerName : 'Seller Shop',
      sellerPhone: (payload.sellerPhone || '').trim().slice(0, 30),
      name: safeName,
      brand: safeBrand,
      category: payload.category.trim().slice(0, 60),
      audience: categoryUsesAudience(payload.category.trim()) ? payload.audience : 'Unisex',
      price: Math.round(payload.price),
      image: coverImage,
      images: storedImages,
      description: safeDescription,
      material: (payload.material || '').trim().slice(0, 100),
      deliveryOption: (payload.deliveryOption || '').trim().slice(0, 80),
      negotiable: Boolean(payload.negotiable),
      variants: cleanVariants,
      stock: Math.max(0, Math.min(10000, Math.round(payload.stock))),
      condition: payload.condition,
      city: payload.city.trim().slice(0, 60),
      status: 'pending' as SellerListingStatus,
    });

    try {
      if (existingId) {
        await updateDoc(doc(db, 'sellerListings', listingId), {
          ...listingFields,
          updatedAt: serverTimestamp(),
        });
        showToast('Listing updated and sent for admin review');
      } else {
        await setDoc(doc(db, 'sellerListings', listingId), {
          id: listingId,
          sellerId: user.uid,
          ...listingFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Submitted! Your product is under review until approved by Admin.');
      }
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      throw err;
    }
  };

  const handleUpdateSellerStock = async (listingId: string, nextStock: number) => {
    if (!user) return;
    const safeStock = Math.max(0, Math.min(10000, Math.round(nextStock)));
    const path = `sellerListings/${listingId}`;
    try {
      await updateDoc(doc(db, 'sellerListings', listingId), {
        stock: safeStock,
        updatedAt: serverTimestamp(),
      });
      showToast(`Stock updated to ${safeStock}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleToggleSellerPause = async (listing: SellerListing) => {
    if (!user) return;
    const nextStatus: SellerListingStatus = listing.status === 'paused' ? 'approved' : 'paused';
    const path = `sellerListings/${listing.id}`;
    try {
      await updateDoc(doc(db, 'sellerListings', listing.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(nextStatus === 'paused' ? 'Listing paused' : 'Listing is live again');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteSellerListing = async (listingId: string) => {
    if (!user) return;
    const path = `sellerListings/${listingId}`;
    try {
      await deleteDoc(doc(db, 'sellerListings', listingId));
      showToast('Listing deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in successfully');
    } catch (err) {
      console.error('Sign in failed:', err);
      showToast('Sign-in popup closed or cancelled');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out');
  };

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const wishlistProducts = allMarketplaceProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F1F1F2] text-[#282828]">
        {!storeSettings.storeOpen && (
          <div className="bg-red-600 text-white text-xs font-semibold text-center py-2 px-4">
            Store notice: UGASHOPA is temporarily pausing same-day dispatch. Pre-orders remain open.
          </div>
        )}

        <Header
          user={user}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={() => scrollToCatalog()}
          products={allMarketplaceProducts}
          onSelectProduct={handleSelectProduct}
          cartCount={cartCount}
          wishlistCount={wishlistIds.length}
          onOpenCart={() => setCartOpen(true)}
          onOpenAccount={(tab) => {
            setAccountTab(tab);
            setAccountOpen(true);
          }}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenSellerCenter={() => setSellerCenterOpen(true)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onResetHome={() => {
            handleClearFilters();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          announcementText={storeSettings.announcementText}
        />

        <main className="flex-1">
          <HeroMarketplace
            slides={bannerSlides}
            isLoading={!configLoaded}
            slideIndex={bannerSlideIndex}
            onChangeSlideIndex={setBannerSlideIndex}
            activeCategory={activeCategory}
            onSelectCategory={handleSelectCategory}
            onSelectAudience={handleSelectAudience}
            onQuickFilter={handleQuickFilter}
            onOpenSellerCenter={() => setSellerCenterOpen(true)}
            onTrackOrderClick={() => {
              setAccountTab('orders');
              setAccountOpen(true);
            }}
            whatsappNumber={storeSettings.whatsappNumber}
          />

          <FlashSalesSection
            products={allMarketplaceProducts}
            isLoading={!configLoaded}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(product) => handleAddToCart(product)}
            onSeeAllFlash={() => {
              handleClearFilters();
              setOnlyFlash(true);
              scrollToCatalog();
            }}
          />

          <CatalogSection
            products={filteredProducts}
            allProducts={allMarketplaceProducts}
            isLoading={!configLoaded}
            activeCategory={activeCategory}
            onSelectCategory={(cat) => {
              setActiveCategory(cat);
              setCompanyFilter('All');
              if (cat !== 'All' && !categoryUsesAudience(cat)) {
                setAudienceFilter('All');
              }
            }}
            audienceFilter={audienceFilter}
            onAudienceChange={setAudienceFilter}
            companyFilter={companyFilter}
            onCompanyChange={setCompanyFilter}
            priceRange={priceRange}
            onPriceRangeChange={setPriceRange}
            onlyExpress={onlyExpress}
            onToggleExpress={() => setOnlyExpress((v) => !v)}
            onlyOfficial={onlyOfficial}
            onToggleOfficial={() => setOnlyOfficial((v) => !v)}
            onlySellerListings={onlySellerListings}
            onToggleSellerListings={() => setOnlySellerListings((v) => !v)}
            onlyFlash={onlyFlash}
            onToggleFlash={() => setOnlyFlash((v) => !v)}
            minRatingFourHalf={minRatingFourHalf}
            onToggleMinRating={() => setMinRatingFourHalf((v) => !v)}
            sortBy={sortBy}
            onSortChange={setSortBy}
            searchQuery={searchQuery}
            onClearAllFilters={handleClearFilters}
            cart={cart}
            wishlistIds={wishlistIds}
            recentlyViewedIds={recentlyViewedIds}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(product) => handleAddToCart(product)}
            onUpdateCartQty={handleUpdateCartQtyByProduct}
            onToggleWishlist={handleToggleWishlist}
          />
        </main>

        <Footer
          onSelectCategory={(cat) => handleSelectCategory(cat)}
          onOpenAccount={(tab) => {
            setAccountTab(tab);
            setAccountOpen(true);
          }}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenSellerCenter={() => setSellerCenterOpen(true)}
        />

        <MobileBottomNav
          cartCount={cartCount}
          wishlistCount={wishlistIds.length}
          onHome={() => {
            handleClearFilters();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onDeals={() => handleQuickFilter('flash')}
          onOpenCart={() => setCartOpen(true)}
          onOpenWishlist={() => {
            setAccountTab('wishlist');
            setAccountOpen(true);
          }}
          onOpenAccount={() => {
            setAccountTab('orders');
            setAccountOpen(true);
          }}
        />

        <ProductDetailModal
          product={selectedProduct}
          user={user}
          reviews={allReviews}
          whatsappNumber={storeSettings.whatsappNumber}
          isWishlisted={selectedProduct ? wishlistIds.includes(selectedProduct.id) : false}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={(p, q, variant) => handleAddToCart(p, q, variant)}
          onBuyNow={(p, q, variant) => {
            handleAddToCart(p, q, variant);
            setSelectedProduct(null);
            setCheckoutOpen(true);
          }}
          onToggleWishlist={handleToggleWishlist}
          onSubmitReview={handleSubmitReview}
          onSignIn={handleSignIn}
        />

        <CartDrawer
          open={cartOpen}
          cart={cart}
          appliedVoucher={appliedVoucher}
          vouchers={vouchers}
          whatsappNumber={storeSettings.whatsappNumber}
          onClose={() => setCartOpen(false)}
          onUpdateQty={handleUpdateCartQtyExact}
          onRemoveItem={handleRemoveCartItem}
          onApplyVoucher={handleApplyVoucher}
          onRemoveVoucher={() => setAppliedVoucher(null)}
          onProceedToCheckout={() => {
            setCartOpen(false);
            setCheckoutOpen(true);
          }}
        />

        <CheckoutModal
          open={checkoutOpen}
          user={user}
          cart={cart}
          savedAddresses={addresses}
          appliedVoucher={appliedVoucher}
          whatsappNumber={storeSettings.whatsappNumber}
          onClose={() => setCheckoutOpen(false)}
          onSignIn={handleSignIn}
          onPlaceOrder={handlePlaceOrder}
          onViewOrders={() => {
            setCheckoutOpen(false);
            setAccountTab('orders');
            setAccountOpen(true);
          }}
        />

        <AccountAndOrdersModal
          open={accountOpen}
          activeTab={accountTab}
          onChangeTab={setAccountTab}
          user={user}
          orders={activeOrders}
          wishlistProducts={wishlistProducts}
          addresses={addresses}
          vouchers={vouchers}
          whatsappNumber={storeSettings.whatsappNumber}
          onClose={() => setAccountOpen(false)}
          onSignIn={handleSignIn}
          onAddToCart={(p) => handleAddToCart(p)}
          onToggleWishlist={handleToggleWishlist}
          onCancelOrder={handleCancelOrder}
          onAddAddress={handleAddAddress}
          onDeleteAddress={handleDeleteAddress}
          onApplyVoucherFromHub={(code) => {
            const res = handleApplyVoucher(code);
            if (!res.ok) showToast(res.message);
            else {
              setAccountOpen(false);
              setCartOpen(true);
            }
          }}
        />

        <HelpDrawer
          open={helpOpen}
          orders={activeOrders}
          whatsappNumber={storeSettings.whatsappNumber}
          onClose={() => setHelpOpen(false)}
          onOpenAccountOrders={() => {
            setAccountTab('orders');
            setAccountOpen(true);
          }}
        />

        <SellerCenterModal
          open={sellerCenterOpen}
          user={user}
          myListings={mySellerListings}
          mediaLibrary={mediaLibrary}
          requireApproval={true}
          onClose={() => setSellerCenterOpen(false)}
          onSignIn={handleSignIn}
          onSaveListing={handleSaveSellerListing}
          onUpdateStock={handleUpdateSellerStock}
          onTogglePause={handleToggleSellerPause}
          onDeleteListing={handleDeleteSellerListing}
        />

        {toastMsg && (
          <div className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[#282828] text-white text-xs font-medium px-4 py-2.5 rounded shadow-lg whitespace-nowrap">
            {toastMsg}
          </div>
        )}
        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
