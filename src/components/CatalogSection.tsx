import React from 'react';
import { Filter, RotateCcw, ShoppingBag, SlidersHorizontal, Star, Store, Truck, ShieldCheck, Zap } from 'lucide-react';
import {
  CATEGORIES,
  categoryUsesAudience,
  formatUGX,
  getCompaniesForCategory,
  getCompanyLabelForCategory,
} from '../lib/catalog';
import { CartItem, Product } from '../types';
import { ProductCard } from './ProductCard';

export type SortOption = 'popular' | 'price-asc' | 'price-desc' | 'rating' | 'discount';
export type PriceRangeFilter = 'all' | 'under50' | '50to120' | 'over120';
export type AudienceFilter = 'All' | 'Ladies' | 'Men';

interface CatalogSectionProps {
  products: Product[];
  allProducts: Product[];
  isLoading?: boolean;
  activeCategory: string;
  onSelectCategory: (category: string) => void;
  audienceFilter: AudienceFilter;
  onAudienceChange: (audience: AudienceFilter) => void;
  companyFilter: string;
  onCompanyChange: (company: string) => void;
  priceRange: PriceRangeFilter;
  onPriceRangeChange: (range: PriceRangeFilter) => void;
  onlyExpress: boolean;
  onToggleExpress: () => void;
  onlyOfficial: boolean;
  onToggleOfficial: () => void;
  onlySellerListings: boolean;
  onToggleSellerListings: () => void;
  onlyFlash: boolean;
  onToggleFlash: () => void;
  minRatingFourHalf: boolean;
  onToggleMinRating: () => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  searchQuery: string;
  onClearAllFilters: () => void;
  cart: CartItem[];
  wishlistIds: string[];
  recentlyViewedIds: string[];
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onToggleWishlist: (productId: string) => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  allProducts,
  isLoading = false,
  activeCategory,
  onSelectCategory,
  audienceFilter,
  onAudienceChange,
  companyFilter,
  onCompanyChange,
  priceRange,
  onPriceRangeChange,
  onlyExpress,
  onToggleExpress,
  onlyOfficial,
  onToggleOfficial,
  onlySellerListings,
  onToggleSellerListings,
  onlyFlash,
  onToggleFlash,
  minRatingFourHalf,
  onToggleMinRating,
  sortBy,
  onSortChange,
  searchQuery,
  onClearAllFilters,
  cart,
  wishlistIds,
  recentlyViewedIds,
  onSelectProduct,
  onAddToCart,
  onUpdateCartQty,
  onToggleWishlist,
}) => {
  const showAudienceFilter =
    activeCategory === 'All' || categoryUsesAudience(activeCategory);

  const availableCompanies = (() => {
    if (activeCategory === 'All' || showAudienceFilter) return [];
    const preset = getCompaniesForCategory(activeCategory);
    const dynamic = allProducts
      .filter((p) => p.category === activeCategory && p.brand && p.brand.trim())
      .map((p) => p.brand.trim());
    return Array.from(new Set([...preset, ...dynamic]));
  })();

  const companyLabel = getCompanyLabelForCategory(activeCategory);

  const hasActiveFilters =
    activeCategory !== 'All' ||
    audienceFilter !== 'All' ||
    companyFilter !== 'All' ||
    priceRange !== 'all' ||
    onlyExpress ||
    onlyOfficial ||
    onlySellerListings ||
    onlyFlash ||
    minRatingFourHalf ||
    searchQuery.trim() !== '';

  const recentlyViewedProducts = recentlyViewedIds
    .map((id) => allProducts.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 5);

  const getQtyInCart = (productId: string) =>
    cart.filter((item) => item.productId === productId).reduce((sum, item) => sum + item.qty, 0);

  return (
    <section id="marketplace-catalog" className="max-w-[1280px] mx-auto px-3 sm:px-6 mt-5 space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
        {/* Left Filter Rail (Desktop) */}
        <aside className="hidden lg:block bg-white rounded-md border border-[#EDEDED] p-4 space-y-5 sticky top-24">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#EDEDED]">
            <div className="flex items-center gap-2 font-display font-bold text-sm text-[#282828]">
              <SlidersHorizontal className="w-4 h-4 text-[#DC2626]" />
              <span>Filters</span>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearAllFilters}
                className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#75757A] mb-2">
              Category ({CATEGORIES.length - 1})
            </h3>
            <div className="space-y-1 max-h-[340px] overflow-y-auto pr-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`w-full text-left text-[13px] px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                    activeCategory === cat.id
                      ? 'bg-[#FEF2F2] text-[#DC2626] font-semibold'
                      : 'text-[#282828] hover:bg-[#FAFAFA]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Shop For (Ladies / Men) for fashion OR Company / Make filter for Cars, Phones, etc. */}
          {showAudienceFilter ? (
            <div className="pt-3 border-t border-[#EDEDED]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#75757A] mb-2">
                Shop For
              </h3>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F1F2] rounded">
                {(['All', 'Ladies', 'Men'] as const).map((aud) => (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => onAudienceChange(aud)}
                    className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      audienceFilter === aud
                        ? 'bg-white text-[#DC2626] font-semibold shadow-xs'
                        : 'text-[#282828] hover:text-[#DC2626]'
                    }`}
                  >
                    {aud}
                  </button>
                ))}
              </div>
            </div>
          ) : availableCompanies.length > 0 ? (
            <div className="pt-3 border-t border-[#EDEDED]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#75757A] mb-2">
                {companyLabel}
              </h3>
              <div className="space-y-1 max-h-[240px] overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => onCompanyChange('All')}
                  className={`w-full text-left text-[13px] px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                    companyFilter === 'All'
                      ? 'bg-[#FEF2F2] text-[#DC2626] font-semibold'
                      : 'text-[#282828] hover:bg-[#FAFAFA]'
                  }`}
                >
                  All Companies
                </button>
                {availableCompanies.map((company) => (
                  <button
                    key={company}
                    type="button"
                    onClick={() => onCompanyChange(company)}
                    className={`w-full text-left text-[13px] px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                      companyFilter === company
                        ? 'bg-[#FEF2F2] text-[#DC2626] font-semibold'
                        : 'text-[#282828] hover:bg-[#FAFAFA]'
                    }`}
                  >
                    {company}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Price Tier */}
          <div className="pt-3 border-t border-[#EDEDED]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#75757A] mb-2">
              Price (UGX)
            </h3>
            <div className="space-y-1.5 text-[13px]">
              {[
                { id: 'all' as const, label: 'Any Price' },
                { id: 'under50' as const, label: 'Under UGX 50,000' },
                { id: '50to120' as const, label: 'UGX 50,000 – 120,000' },
                { id: 'over120' as const, label: 'UGX 120,000+' },
              ].map((tier) => (
                <label
                  key={tier.id}
                  className="flex items-center gap-2 cursor-pointer py-0.5 text-[#282828]"
                >
                  <input
                    type="radio"
                    name="priceTier"
                    checked={priceRange === tier.id}
                    onChange={() => onPriceRangeChange(tier.id)}
                    className="accent-[#DC2626]"
                  />
                  <span>{tier.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Marketplace Perks */}
          <div className="pt-3 border-t border-[#EDEDED] space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#75757A]">
              Delivery &amp; Sellers
            </h3>
            <label className="flex items-center gap-2 text-[13px] text-[#282828] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyExpress}
                onChange={onToggleExpress}
                className="accent-[#DC2626]"
              />
              <Truck className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Kampala Express 24h</span>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-[#282828] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOfficial}
                onChange={onToggleOfficial}
                className="accent-[#DC2626]"
              />
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Official UGASHOPA Store</span>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-[#282828] cursor-pointer">
              <input
                type="checkbox"
                checked={onlySellerListings}
                onChange={onToggleSellerListings}
                className="accent-[#DC2626]"
              />
              <Store className="w-3.5 h-3.5 text-[#047857]" />
              <span>Client Sellers</span>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-[#282828] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFlash}
                onChange={onToggleFlash}
                className="accent-[#DC2626]"
              />
              <Zap className="w-3.5 h-3.5 text-[#E61601]" />
              <span>Flash Deals Only</span>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-[#282828] cursor-pointer">
              <input
                type="checkbox"
                checked={minRatingFourHalf}
                onChange={onToggleMinRating}
                className="accent-[#DC2626]"
              />
              <Star className="w-3.5 h-3.5 fill-[#DC2626] text-[#DC2626]" />
              <span>4.5★ &amp; Above</span>
            </label>
          </div>
        </aside>

        {/* Right Product Catalog Area */}
        <div className="space-y-3 min-w-0">
          {/* Catalog Header & Sort Bar */}
          <div className="bg-white rounded-md border border-[#EDEDED] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-[#282828]">
                {activeCategory === 'All' ? 'UGASHOPA Collection' : activeCategory}
              </h2>
              <p className="text-xs text-[#75757A] tabular-nums">
                {isLoading ? (
                  'Loading catalog...'
                ) : (
                  <>
                    {products.length} {products.length === 1 ? 'product' : 'products'} found
                    {searchQuery.trim() ? ` for “${searchQuery.trim()}”` : ''}
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Quick audience toggle (fashion only) OR company selector (Cars, Phones, etc.) */}
              {showAudienceFilter ? (
                <div className="flex items-center gap-1 p-0.5 bg-[#F1F1F2] rounded">
                  {(['All', 'Ladies', 'Men'] as const).map((aud) => (
                    <button
                      key={aud}
                      type="button"
                      onClick={() => onAudienceChange(aud)}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        audienceFilter === aud
                          ? 'bg-white text-[#DC2626] font-semibold shadow-xs'
                          : 'text-[#282828] hover:text-[#DC2626]'
                      }`}
                    >
                      {aud}
                    </button>
                  ))}
                </div>
              ) : availableCompanies.length > 0 ? (
                <select
                  aria-label={`Filter by ${companyLabel}`}
                  value={companyFilter}
                  onChange={(e) => onCompanyChange(e.target.value)}
                  className="text-xs font-medium text-[#282828] border border-[#C7C7CD] rounded px-2.5 py-1.5 bg-white focus:outline-none focus:border-[#DC2626] max-w-[180px] cursor-pointer"
                >
                  <option value="All">All Companies</option>
                  {availableCompanies.map((company) => (
                    <option key={company} value={company}>
                      {company}
                    </option>
                  ))}
                </select>
              ) : null}
              <button
                type="button"
                onClick={onToggleSellerListings}
                className={`px-2.5 py-1.5 rounded text-xs font-medium border whitespace-nowrap cursor-pointer ${
                  onlySellerListings
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 font-semibold'
                    : 'border-[#EDEDED] text-[#282828] hover:border-[#DC2626]'
                }`}
              >
                Client Sellers
              </button>
              <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar">
                <select
                  aria-label="Filter by category"
                  value={activeCategory}
                  onChange={(e) => onSelectCategory(e.target.value)}
                  className="text-xs font-medium text-[#282828] border border-[#C7C7CD] rounded px-2 py-1.5 bg-white focus:outline-none focus:border-[#DC2626] max-w-[155px] cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortLabel}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onToggleExpress}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium border whitespace-nowrap cursor-pointer ${
                    onlyExpress ? 'bg-[#FEF2F2] border-[#DC2626] text-[#DC2626]' : 'border-[#EDEDED] text-[#282828]'
                  }`}
                >
                  Express
                </button>
                <button
                  type="button"
                  onClick={onToggleFlash}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium border whitespace-nowrap cursor-pointer ${
                    onlyFlash ? 'bg-red-50 border-[#E61601] text-[#E61601]' : 'border-[#EDEDED] text-[#282828]'
                  }`}
                >
                  Flash Deals
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-[#75757A] hidden sm:block" />
                <label htmlFor="sort-select" className="text-xs text-[#75757A] hidden sm:inline">
                  Sort by:
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value as SortOption)}
                  className="text-xs sm:text-sm font-medium text-[#282828] border border-[#C7C7CD] rounded px-2.5 py-1.5 bg-white focus:outline-none focus:border-[#DC2626] cursor-pointer"
                >
                  <option value="popular">Popularity</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Customer Rating</option>
                  <option value="discount">Biggest Discount</option>
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onClearAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline px-2 py-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Product Grid */}
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-md border border-[#EDEDED] overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#F1F1F2]" />
                  <div className="p-3 space-y-2.5">
                    <div className="h-3 w-1/2 rounded bg-[#F1F1F2]" />
                    <div className="h-4 w-4/5 rounded bg-[#F1F1F2]" />
                    <div className="h-4 w-2/5 rounded bg-[#F1F1F2]" />
                    <div className="h-9 w-full rounded bg-[#F1F1F2]" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  qtyInCart={getQtyInCart(product.id)}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onSelect={onSelectProduct}
                  onAddToCart={onAddToCart}
                  onUpdateQty={onUpdateCartQty}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-md border border-[#EDEDED] p-10 text-center">
              <p className="font-display font-bold text-base text-[#282828] mb-1">
                No matching products found
              </p>
              <p className="text-sm text-[#75757A] mb-4">
                Try clearing some filters or searching for pearls, crystals, clutches, or craft kits.
              </p>
              <button
                type="button"
                onClick={onClearAllFilters}
                className="bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded transition-colors cursor-pointer"
              >
                Show All Products
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recently Viewed Strip */}
      {!isLoading && recentlyViewedProducts.length > 0 && (
        <div className="bg-white rounded-md border border-[#EDEDED] p-4">
          <h3 className="font-display font-bold text-base text-[#282828] mb-3">
            Recently Viewed
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {recentlyViewedProducts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectProduct(item)}
                className="text-left group border border-[#F1F1F2] hover:border-[#DC2626] rounded p-2 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] rounded overflow-hidden bg-[#F7F7F8] mb-2">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F5EFE6] to-[#EADBC8]">
                      <ShoppingBag className="w-6 h-6 text-[#A27C49]" />
                    </div>
                  )}
                </div>
                <p className="text-xs font-medium text-[#282828] line-clamp-1 group-hover:text-[#DC2626]">
                  {item.name}
                </p>
                <p className="text-xs font-bold text-[#282828] tabular-nums mt-0.5">
                  {formatUGX(item.price)}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
