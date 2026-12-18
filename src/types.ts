export type OrderStatus = 'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export type DeliveryMethod = 'boda' | 'taxi';

export type PaymentMethod = 'cod' | 'card_whatsapp';

export type ProductAudience = 'Ladies' | 'Men' | 'Unisex';

export type SellerListingStatus = 'approved' | 'pending' | 'paused' | 'rejected';

export interface ProductVariant {
  id: string;
  label: string;
  swatch: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  audience?: ProductAudience;
  price: number;
  discountPercent?: number;
  image: string;
  images?: string[];
  description: string;
  specs: { label: string; value: string }[];
  rating: number;
  reviewCount: number;
  stock: number;
  initialStock: number;
  isFlashSale?: boolean;
  isOfficialStore?: boolean;
  isExpress?: boolean;
  variants?: ProductVariant[];
  sellerId?: string;
  sellerName?: string;
  sellerPhone?: string;
  isSellerListing?: boolean;
}

export interface SellerListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerPhone?: string;
  name: string;
  brand: string;
  category: string;
  audience: ProductAudience;
  price: number;
  image: string;
  images?: string[];
  description: string;
  material?: string;
  deliveryOption?: string;
  negotiable?: boolean;
  variants?: ProductVariant[];
  stock: number;
  condition: 'Brand New' | 'Handmade' | 'Pre-Loved';
  city: string;
  status: SellerListingStatus;
  reviewNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CategoryDefinition {
  id: string;
  name: string;
  shortLabel: string;
  iconName: string;
}

export interface CartItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  variantLabel?: string;
  qty: number;
  sellerId?: string;
  sellerName?: string;
  sellerPhone?: string;
}

export interface OrderItemSummary {
  productId: string;
  name: string;
  image: string;
  price: number;
  variantLabel: string;
  qty: number;
  sellerId?: string;
  sellerName?: string;
  sellerPhone?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  ownerId: string;
  customerName: string;
  customerPhone: string;
  deliveryCity: string;
  deliveryMethod: DeliveryMethod;
  addressSummary: string;
  paymentMethod: PaymentMethod;
  promoCode?: string;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  total: number;
  status: OrderStatus;
  items: OrderItemSummary[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserAddress {
  id: string;
  ownerId: string;
  fullName: string;
  phone: string;
  city: string;
  street: string;
  landmark?: string;
  isDefault: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  phone?: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAtMs: number;
}

export interface PromoVoucher {
  code: string;
  title: string;
  description: string;
  discountType: 'percent';
  value: number;
  minSubtotal: number;
}

export interface CityDeliveryRate {
  city: string;
  bodaFee: number;
  taxiFee: number;
  eta: string;
}

export interface StoreSettings {
  announcementText: string;
  whatsappNumber: string;
  flashSaleHours: number;
  storeOpen: boolean;
  requireSellerApproval?: boolean;
}

export interface MediaAsset {
  id: string;
  label: string;
  url: string;
  category?: string;
  createdAtMs?: number;
}

export type AccountTab = 'orders' | 'wishlist' | 'addresses' | 'vouchers';
