import { Timestamp } from 'firebase/firestore';
import {
  categoryUsesAudience,
  getCompanyLabelForCategory,
  HeroSlide,
  WHATSAPP_NUMBER,
} from './catalog';
import { broadcastStoreConfigUpdate, saveLocalStoreConfig } from './localStoreDb';
import {
  MediaAsset,
  Product,
  ProductAudience,
  PromoVoucher,
  SellerListing,
  SellerListingStatus,
  StoreSettings,
} from '../types';

export const DEFAULT_SETTINGS: StoreSettings = {
  announcementText: 'Boda & Taxi Delivery Across Uganda · Use code DORAH10 for 10% Off',
  whatsappNumber: WHATSAPP_NUMBER,
  flashSaleHours: 6,
  storeOpen: true,
  requireSellerApproval: true,
};

const STORE_CONFIG_CACHE_KEY = 'dorah_fashions_store_config_v2';
const STORE_MEDIA_CACHE_KEY = 'dorah_fashions_media_cache_v2';

export interface StoreConfigCache {
  banners?: HeroSlide[];
  bannersCleared?: boolean;
  products?: Product[];
  productsCleared?: boolean;
  vouchers?: PromoVoucher[];
  media?: MediaAsset[];
  mediaCleared?: boolean;
  settings?: StoreSettings;
  updatedAtMs?: number;
}

export function readStoreConfigCache(): StoreConfigCache | null {
  try {
    const raw = localStorage.getItem(STORE_CONFIG_CACHE_KEY);
    const mediaRaw = localStorage.getItem(STORE_MEDIA_CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoreConfigCache) : null;
    const media = mediaRaw ? (JSON.parse(mediaRaw) as MediaAsset[]) : undefined;
    if (!parsed && !media) return null;
    return {
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      ...(Array.isArray(media) ? { media } : {}),
    };
  } catch {
    return null;
  }
}

export function writeStoreConfigCache(patch: Partial<StoreConfigCache>): void {
  const stampedPatch: Partial<StoreConfigCache> = { ...patch, updatedAtMs: Date.now() };
  void saveLocalStoreConfig(stampedPatch);
  broadcastStoreConfigUpdate(stampedPatch);

  const { media, ...corePatch } = stampedPatch;
  if (Object.keys(corePatch).length > 0) {
    try {
      const raw = localStorage.getItem(STORE_CONFIG_CACHE_KEY);
      const existing = raw ? (JSON.parse(raw) as StoreConfigCache) : {};
      const merged: StoreConfigCache = { ...existing, ...corePatch };
      localStorage.setItem(STORE_CONFIG_CACHE_KEY, JSON.stringify(merged));
    } catch {
      // IndexedDB holds large image payloads safely even when localStorage exceeds 5MB
    }
  }
  if (media !== undefined) {
    try {
      localStorage.setItem(STORE_MEDIA_CACHE_KEY, JSON.stringify(media));
    } catch {
      try {
        localStorage.removeItem(STORE_MEDIA_CACHE_KEY);
      } catch {
        // Ignore
      }
    }
  }
}

export function sanitizeFirestoreId(rawId: string, prefix = 'item'): string {
  const cleaned = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

export function parseStoreProductDoc(id: string, data: Record<string, unknown>): Product & { sortOrder: number } {
  return {
    id,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
    name: String(data.name || ''),
    brand: String(data.brand || 'UGASHOPA'),
    category: String(data.category || 'Clothes'),
    audience: (data.audience as ProductAudience) || undefined,
    price: Number(data.price || 0),
    discountPercent: typeof data.discountPercent === 'number' ? data.discountPercent : undefined,
    image: String(data.image || ''),
    images: Array.isArray(data.images) ? data.images.map(String).filter(Boolean) : undefined,
    description: String(data.description || ''),
    specs: Array.isArray(data.specs)
      ? (data.specs as { label: string; value: string }[])
      : [],
    variants: Array.isArray(data.variants)
      ? (data.variants as Product['variants'])
      : undefined,
    rating: typeof data.rating === 'number' ? data.rating : 4.8,
    reviewCount: typeof data.reviewCount === 'number' ? data.reviewCount : 0,
    stock: Number(data.stock || 0),
    initialStock: Number(data.initialStock || data.stock || 0),
    isFlashSale: Boolean(data.isFlashSale),
    isOfficialStore: data.isOfficialStore !== undefined ? Boolean(data.isOfficialStore) : true,
    isExpress: Boolean(data.isExpress),
  };
}

export function parseStoreBannerDoc(id: string, data: Record<string, unknown>): HeroSlide & { sortOrder: number } {
  return {
    id,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
    eyebrow: String(data.eyebrow || ''),
    title: String(data.title || ''),
    subtitle: String(data.subtitle || ''),
    ctaLabel: String(data.ctaLabel || 'Shop Now'),
    filterCategory: String(data.filterCategory || 'All'),
    onlyFlash: typeof data.onlyFlash === 'boolean' ? data.onlyFlash : undefined,
    image: String(data.image || ''),
    accentBg: String(data.accentBg || 'from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent'),
  };
}

export function parseStoreMediaDoc(id: string, data: Record<string, unknown>): MediaAsset {
  return {
    id,
    label: String(data.label || 'Image'),
    url: String(data.url || ''),
    category: data.category ? String(data.category) : undefined,
    createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
  };
}

export function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    });
    return out as T;
  }
  return value;
}

export function parseSellerListingDoc(id: string, data: Record<string, unknown>): SellerListing {
  const image = String(data.image || '');
  const rawImages = Array.isArray(data.images) ? data.images.map(String).filter(Boolean) : [];
  const images = Array.from(new Set([image, ...rawImages].filter(Boolean)));
  return {
    id,
    sellerId: String(data.sellerId || ''),
    sellerName: String(data.sellerName || 'Marketplace Seller'),
    sellerPhone: data.sellerPhone ? String(data.sellerPhone) : undefined,
    name: String(data.name || ''),
    brand: String(data.brand || 'Independent Seller'),
    category: String(data.category || 'Clothes'),
    audience: (data.audience as ProductAudience) || 'Unisex',
    price: Number(data.price || 0),
    image: images[0] || '',
    images: images.length > 0 ? images : undefined,
    description: String(data.description || ''),
    material: data.material ? String(data.material) : undefined,
    deliveryOption: data.deliveryOption ? String(data.deliveryOption) : undefined,
    negotiable: Boolean(data.negotiable),
    variants: Array.isArray(data.variants)
      ? (data.variants as Product['variants'])
      : undefined,
    stock: Number(data.stock || 0),
    condition: (data.condition as SellerListing['condition']) || 'Brand New',
    city: String(data.city || 'Kampala'),
    status: (data.status as SellerListingStatus) || 'pending',
    reviewNote: data.reviewNote ? String(data.reviewNote) : undefined,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function sellerListingToProduct(listing: SellerListing): Product {
  const gallery = Array.from(
    new Set([listing.image, ...(listing.images || [])].map((u) => u.trim()).filter(Boolean)),
  );

  const isFashion = categoryUsesAudience(listing.category);
  const specs = [
    { label: 'Seller Shop', value: listing.sellerName },
    { label: 'Condition', value: listing.condition },
    { label: 'Ships From', value: listing.city },
    ...(isFashion
      ? [{ label: 'Audience', value: listing.audience }]
      : listing.brand
        ? [{ label: getCompanyLabelForCategory(listing.category), value: listing.brand }]
        : []),
    ...(listing.material
      ? [
          {
            label: ['Houses', 'Rentals', 'Plots', 'Motels', 'Hotels'].includes(listing.category)
              ? 'Property / Stay Details'
              : listing.category === 'Cars'
                ? 'Car Type & Specs'
                : listing.category === 'Phones'
                  ? 'Phone Type & Specs'
                  : 'Material / Fit',
            value: listing.material,
          },
        ]
      : []),
    ...(listing.deliveryOption ? [{ label: 'Delivery', value: listing.deliveryOption }] : []),
    ...(listing.negotiable ? [{ label: 'Pricing', value: 'Open to offers / Negotiable' }] : []),
  ];

  return {
    id: listing.id,
    name: listing.name,
    brand: listing.brand,
    category: listing.category,
    ...(isFashion ? { audience: listing.audience } : {}),
    price: listing.price,
    image: gallery[0] || '',
    images: gallery.length > 0 ? gallery : undefined,
    description: listing.description,
    specs,
    variants: listing.variants && listing.variants.length > 0 ? listing.variants : undefined,
    rating: 4.8,
    reviewCount: 1,
    stock: listing.stock,
    initialStock: Math.max(listing.stock, 5),
    isFlashSale: false,
    isOfficialStore: false,
    isExpress: listing.city === 'Kampala',
    sellerId: listing.sellerId,
    sellerName: listing.sellerName,
    ...(listing.sellerPhone ? { sellerPhone: listing.sellerPhone } : {}),
    isSellerListing: true,
  };
}

export function formatWhatsAppPhone(rawPhone?: string, fallback: string = WHATSAPP_NUMBER): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return String(fallback || WHATSAPP_NUMBER).replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length >= 10) {
    return `256${digits.slice(1)}`;
  }
  if (digits.length === 9) {
    return `256${digits}`;
  }
  if (digits.length >= 10) return digits;
  return String(fallback || WHATSAPP_NUMBER).replace(/\D/g, '');
}

export interface SellerWhatsAppGroup {
  key: string;
  sellerName: string;
  phoneDigits: string;
  displayPhone: string;
  items: {
    name: string;
    variantLabel?: string;
    qty: number;
    price: number;
  }[];
  subtotal: number;
}

export function groupItemsBySellerWhatsApp(
  items: {
    name: string;
    variantLabel?: string;
    qty: number;
    price: number;
    sellerName?: string;
    sellerPhone?: string;
  }[],
  fallbackWhatsapp: string = WHATSAPP_NUMBER,
): SellerWhatsAppGroup[] {
  const map = new Map<string, SellerWhatsAppGroup>();
  items.forEach((item) => {
    const phoneDigits = formatWhatsAppPhone(item.sellerPhone, fallbackWhatsapp);
    const sellerName = item.sellerName?.trim() || 'UGASHOPA Store';
    const key = `${phoneDigits}::${sellerName}`;
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
      existing.subtotal += item.price * item.qty;
    } else {
      map.set(key, {
        key,
        sellerName,
        phoneDigits,
        displayPhone: item.sellerPhone?.trim() || `+${phoneDigits}`,
        items: [item],
        subtotal: item.price * item.qty,
      });
    }
  });
  return Array.from(map.values());
}
