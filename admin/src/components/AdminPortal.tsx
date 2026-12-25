import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  ExternalLink,
  Image as ImageIcon,
  Images,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Star,
  Store,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../lib/firebase';
import { HeroSlide } from '../lib/catalog';
import type { ImageStorageStatus } from '../lib/mediaApi';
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
} from '../types';
import { AdminBannersSection, AdminVouchersSection } from './AdminBannersAndPromos';
import { AdminCatalogSection } from './AdminCatalogSection';
import {
  AdminCustomersSection,
  AdminReviewsSection,
  AdminSettingsSection,
} from './AdminCustomersReviewsSettings';
import { AdminMediaLibrarySection } from './AdminMediaLibrarySection';
import { AdminOrdersSection } from './AdminOrdersSection';
import { AdminOverviewSection } from './AdminOverviewSection';
import { AdminSellerListingsSection } from './AdminSellerListingsSection';

type AdminSection =
  | 'overview'
  | 'orders'
  | 'products'
  | 'sellers'
  | 'banners'
  | 'media'
  | 'vouchers'
  | 'customers'
  | 'reviews'
  | 'settings';

interface AdminPortalProps {
  user: User | null;
  configLoaded: boolean;
  orders: Order[];
  products: Product[];
  sellerListings: SellerListing[];
  slides: HeroSlide[];
  vouchers: PromoVoucher[];
  mediaLibrary: MediaAsset[];
  reviews: ProductReview[];
  settings: StoreSettings;
  onSignIn: () => void;
  onSignOut: () => void;
  onExitToStorefront: () => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onSaveProducts: (next: Product[]) => Promise<void>;
  onUpsertProduct?: (product: Product, isNew?: boolean) => Promise<void>;
  onDeleteProduct?: (productId: string) => Promise<void>;
  onResetCatalog: () => Promise<void>;
  onUpdateSellerListingStatus: (
    listingId: string,
    status: SellerListingStatus,
    reviewNote?: string,
  ) => Promise<void>;
  onBulkApprovePending: () => Promise<void>;
  onDeleteSellerListing: (listingId: string) => Promise<void>;
  onUpdateSellerListingImage: (listingId: string, image: string) => Promise<void>;
  onSaveSlides: (next: HeroSlide[]) => Promise<void | { ok: boolean; error?: string }>;
  onResetSlides: () => Promise<void | { ok: boolean; error?: string }>;
  onSaveVouchers: (next: PromoVoucher[]) => Promise<void>;
  onSaveMediaLibrary: (next: MediaAsset[]) => Promise<void>;
  onResetMediaLibrary: () => Promise<void>;
  onClearMediaLibrary: () => Promise<void>;
  onAddMediaAsset: (asset: Omit<MediaAsset, 'id' | 'createdAtMs'>) => Promise<string | void>;
  onDeleteMediaAsset: (id: string) => Promise<void>;
  onSyncCloudinary: () => Promise<void>;
  onRecheckCloudinary: () => Promise<void>;
  checkingCloudinary: boolean;
  cloudinaryConfigured: boolean | null;
  cloudinaryStatus: ImageStorageStatus | null;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onSaveSettings: (next: StoreSettings) => Promise<void | { ok: boolean; error?: string }>;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  user,
  configLoaded,
  orders,
  products,
  sellerListings,
  slides,
  vouchers,
  mediaLibrary,
  reviews,
  settings,
  onSignIn,
  onSignOut,
  onExitToStorefront,
  onUpdateOrderStatus,
  onSaveProducts,
  onUpsertProduct,
  onDeleteProduct,
  onResetCatalog,
  onUpdateSellerListingStatus,
  onBulkApprovePending,
  onDeleteSellerListing,
  onUpdateSellerListingImage,
  onSaveSlides,
  onResetSlides,
  onSaveVouchers,
  onSaveMediaLibrary,
  onResetMediaLibrary,
  onClearMediaLibrary,
  onAddMediaAsset,
  onDeleteMediaAsset,
  onSyncCloudinary,
  onRecheckCloudinary,
  checkingCloudinary,
  cloudinaryConfigured,
  cloudinaryStatus,
  onDeleteReview,
  onSaveSettings,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = Boolean(user?.email && user.email === ADMIN_EMAIL && user.emailVerified);

  const handleExportOrdersCsv = () => {
    const header = ['OrderNumber', 'Date', 'Customer', 'Phone', 'City', 'Method', 'Payment', 'Status', 'TotalUGX'];
    const rows = orders.map((o) => [
      o.orderNumber,
      new Date(o.createdAtMs).toISOString(),
      `"${o.customerName.replace(/"/g, '""')}"`,
      `"${o.customerPhone}"`,
      o.deliveryCity,
      o.deliveryMethod,
      o.paymentMethod,
      o.status,
      String(o.total),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ugashopa-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickRestock = async (productId: string, addQty: number) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const updated: Product = {
      ...target,
      stock: target.stock + addQty,
      initialStock: Math.max(target.initialStock, target.stock + addQty),
    };
    if (onUpsertProduct) {
      await onUpsertProduct(updated, false);
      return;
    }
    await onSaveProducts(products.map((p) => (p.id === productId ? updated : p)));
  };

  // Auth Gate — Strict Admin Separation
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-lg bg-slate-900 text-[#DC2626] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#DC2626]">
              UGASHOPA
            </p>
            <h1 className="font-display text-xl font-bold text-slate-900 mt-1">
              Store Admin Console
            </h1>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Sign in with the verified store administrator Google account to manage orders, banners, inventory, and promotions.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="w-full h-10 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In as Admin</span>
          </button>
          <button
            type="button"
            onClick={onExitToStorefront}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open Customer Storefront</span>
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">Admin Access Restricted</h1>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Signed in as <strong className="text-slate-800">{user.email}</strong>. This account does not have store administrator permissions.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onSignOut}
              className="w-full h-10 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
            >
              Switch Account
            </button>
            <button
              type="button"
              onClick={onExitToStorefront}
              className="w-full h-10 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded cursor-pointer"
            >
              Open Customer Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'orders', label: 'Orders & Fulfillment', icon: Package, badge: orders.filter((o) => o.status === 'placed').length },
    { id: 'products', label: 'Products & Inventory', icon: ShoppingBag },
    { id: 'sellers', label: 'Client Sellers', icon: Store, badge: sellerListings.filter((l) => l.status === 'pending').length },
    { id: 'banners', label: 'Banners & Hero Slides', icon: ImageIcon },
    { id: 'media', label: 'Image Library', icon: Images, badge: mediaLibrary.length },
    { id: 'vouchers', label: 'Vouchers & Promos', icon: Ticket },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'reviews', label: 'Review Moderation', icon: Star },
    { id: 'settings', label: 'Store Settings', icon: Settings },
  ];

  const currentNav = navItems.find((n) => n.id === section);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Left Workspace Sidebar (Desktop) */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-slate-900 text-slate-200 flex-col border-r border-slate-800">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded bg-[#DC2626] text-white flex items-center justify-center font-display font-extrabold text-sm">
              U
            </span>
            <div>
              <p className="font-display font-bold text-sm text-white leading-none">UGASHOPA</p>
              <p className="text-[11px] text-slate-400 mt-1">Admin Console</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#DC2626] text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <button
            type="button"
            onClick={onExitToStorefront}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Customer Site</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb Header */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded hover:bg-slate-100 cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <span className="font-semibold text-slate-900">UGASHOPA Admin</span>
              <span className="mx-1.5">/</span>
              <span>{currentNav?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500">{user.email}</span>
            <button
              type="button"
              onClick={onExitToStorefront}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 lg:hidden flex">
            <aside className="w-64 bg-slate-900 text-slate-200 h-full flex flex-col p-3">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-800">
                <span className="font-display font-bold text-sm text-white">UGASHOPA Admin</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded text-xs font-medium ${
                        section === item.id ? 'bg-[#DC2626] text-white' : 'text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-bold tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <button
                type="button"
                onClick={onSignOut}
                className="py-2 text-xs text-slate-400 hover:text-white flex items-center gap-2 px-3"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </aside>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Section Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto">
          {!configLoaded ? (
            <div className="bg-white border border-slate-200 rounded-md p-10 text-center space-y-3">
              <div className="w-8 h-8 rounded-full border-2 border-[#DC2626] border-t-transparent animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-600">
                Loading your uploaded banners, products, and image library...
              </p>
            </div>
          ) : (
            <>
              {section === 'overview' && (
            <AdminOverviewSection
              orders={orders}
              products={products}
              reviews={reviews}
              onNavigateTab={(tab) => setSection(tab)}
              onQuickRestock={handleQuickRestock}
              onExportOrdersCsv={handleExportOrdersCsv}
            />
          )}

          {section === 'orders' && (
            <AdminOrdersSection
              orders={orders}
              onUpdateStatus={onUpdateOrderStatus}
              onExportCsv={handleExportOrdersCsv}
            />
          )}

          {section === 'products' && (
            <AdminCatalogSection
              products={products}
              mediaLibrary={mediaLibrary}
              onSaveProducts={onSaveProducts}
              onUpsertProduct={onUpsertProduct}
              onDeleteProduct={onDeleteProduct}
              onResetCatalog={onResetCatalog}
              onAddMediaAsset={onAddMediaAsset}
              onDeleteMediaAsset={onDeleteMediaAsset}
              onClearMediaLibrary={onClearMediaLibrary}
            />
          )}

          {section === 'sellers' && (
            <AdminSellerListingsSection
              listings={sellerListings}
              onUpdateStatus={onUpdateSellerListingStatus}
              onBulkApprovePending={onBulkApprovePending}
              onDeleteListing={onDeleteSellerListing}
              onUpdateListingImage={onUpdateSellerListingImage}
            />
          )}

          {section === 'banners' && (
            <AdminBannersSection
              slides={slides}
              mediaLibrary={mediaLibrary}
              onSaveSlides={onSaveSlides}
              onResetSlides={onResetSlides}
              onAddMediaAsset={onAddMediaAsset}
              onDeleteMediaAsset={onDeleteMediaAsset}
              onClearMediaLibrary={onClearMediaLibrary}
            />
          )}

          {section === 'media' && (
            <AdminMediaLibrarySection
              mediaLibrary={mediaLibrary}
              products={products}
              slides={slides}
              onSaveMediaLibrary={onSaveMediaLibrary}
              onResetMediaLibrary={onResetMediaLibrary}
              onDeleteMediaAsset={onDeleteMediaAsset}
              onClearMediaLibrary={onClearMediaLibrary}
              onSyncCloudinary={onSyncCloudinary}
              onRecheckCloudinary={onRecheckCloudinary}
              checkingCloudinary={checkingCloudinary}
              onAddMediaAsset={onAddMediaAsset}
              cloudinaryConfigured={cloudinaryConfigured}
              cloudinaryStatus={cloudinaryStatus}
            />
          )}

          {section === 'vouchers' && (
            <AdminVouchersSection vouchers={vouchers} onSaveVouchers={onSaveVouchers} />
          )}

          {section === 'customers' && <AdminCustomersSection orders={orders} />}

          {section === 'reviews' && (
            <AdminReviewsSection
              reviews={reviews}
              products={products}
              onDeleteReview={onDeleteReview}
            />
          )}

              {section === 'settings' && (
                <AdminSettingsSection settings={settings} onSaveSettings={onSaveSettings} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
