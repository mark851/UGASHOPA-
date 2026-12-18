import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ChevronDown,
  Heart,
  HelpCircle,
  LogIn,
  LogOut,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { formatUGX } from '../data/catalog';
import { AccountTab, Product } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  user: User | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  products: Product[];
  onSelectProduct: (product: Product) => void;
  cartCount: number;
  wishlistCount: number;
  onOpenCart: () => void;
  onOpenAccount: (tab: AccountTab) => void;
  onOpenHelp: () => void;
  onOpenSellerCenter: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onResetHome: () => void;
  announcementText?: string;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  products,
  onSelectProduct,
  cartCount,
  wishlistCount,
  onOpenCart,
  onOpenAccount,
  onOpenHelp,
  onOpenSellerCenter,
  onSignIn,
  onSignOut,
  onResetHome,
  announcementText = 'Pay on Delivery Available Across Uganda · Use code DORAH10 for 10% Off',
}) => {
  const [showPromoBar, setShowPromoBar] = useState(true);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = searchQuery.trim()
    ? products
        .filter((p) =>
          `${p.name} ${p.category} ${p.brand}`.toLowerCase().includes(searchQuery.trim().toLowerCase()),
        )
        .slice(0, 5)
    : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    onSearchSubmit(searchQuery);
  };

  return (
    <header className="sticky top-0 z-40 shadow-sm">
      {showPromoBar && (
        <div className="hidden md:flex items-center justify-between bg-[#DC2626] text-white text-xs px-4 lg:px-8 h-8">
          <div className="max-w-[1280px] w-full mx-auto flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onOpenAccount('vouchers')}
              className="flex items-center gap-2 font-medium hover:underline cursor-pointer whitespace-nowrap"
            >
              <Star className="w-3.5 h-3.5 fill-white text-white" />
              <span>{announcementText}</span>
            </button>
            <div className="flex items-center gap-4">
              <span className="font-semibold tracking-wide whitespace-nowrap">Call to Order: 0775 803 896</span>
              <button
                type="button"
                onClick={() => setShowPromoBar(false)}
                aria-label="Dismiss announcement"
                className="p-0.5 hover:bg-white/20 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border-b border-[#EDEDED]">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-14 md:h-[72px] flex items-center justify-between gap-3 md:gap-5">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={onResetHome}
            className="flex items-center gap-2 shrink-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DC2626] rounded"
          >
            <img
              src="/app-icon.png"
              alt="UGASHOPA"
              className="w-8 h-8 md:w-9 md:h-9 rounded-lg object-contain shrink-0"
            />
            <span className="font-display font-extrabold text-sm sm:text-lg tracking-tight text-[#282828] whitespace-nowrap">
              UGA<span className="text-[#DC2626]">SHOPA</span>
            </span>
          </button>

          {/* Search Bar */}
          <form
            ref={searchRef}
            onSubmit={handleSubmit}
            className="relative flex-1 max-w-[600px]"
          >
            <div className="flex items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#75757A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Search clothes, phones, bags, beauty, electronics, beads..."
                  aria-label="Search products"
                  className="w-full h-9 md:h-10 pl-9 pr-3 text-sm bg-white border border-[#C7C7CD] rounded md:rounded-r-none focus:outline-none focus:border-[#DC2626] text-[#282828] placeholder:text-[#75757A]"
                />
              </div>
              <button
                type="submit"
                className="hidden md:inline-flex items-center justify-center h-10 px-5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-r transition-colors cursor-pointer shrink-0 whitespace-nowrap shadow-xs"
              >
                Search
              </button>
            </div>

            {/* Live Search Dropdown */}
            {searchFocused && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#EDEDED] rounded-md shadow-lg z-50 overflow-hidden">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-[#75757A] bg-[#FAFAFA] border-b border-[#EDEDED]">
                  Matching Products
                </div>
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSearchFocused(false);
                      onSelectProduct(item);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-[#FEF2F2] transition-colors cursor-pointer border-b border-[#F5F5F5] last:border-b-0"
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 object-cover rounded bg-[#F1F1F2] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-[#F1F1F2] text-[#75757A] flex items-center justify-center shrink-0">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#282828] truncate">{item.name}</p>
                      <p className="text-xs text-[#75757A] truncate">{item.category}</p>
                    </div>
                    <span className="text-xs font-bold text-[#282828] tabular-nums whitespace-nowrap">
                      {formatUGX(item.price)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </form>

          {/* Right Marketplace Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <PWAInstallButton variant="header" />
            {/* Account Dropdown */}
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded hover:text-[#DC2626] text-sm font-medium text-[#282828] transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserIcon className="w-5 h-5" />
                <span className="hidden lg:inline max-w-[110px] truncate">
                  {user ? `Hi, ${user.displayName?.split(' ')[0] || 'Account'}` : 'Account'}
                </span>
                <ChevronDown className="w-4 h-4 hidden lg:inline" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-60 bg-white border border-[#EDEDED] rounded-md shadow-xl py-2 z-50">
                  <div className="px-4 pb-2.5 mb-1.5 border-b border-[#EDEDED]">
                    {user ? (
                      <div>
                        <p className="text-xs text-[#75757A]">Signed in as</p>
                        <p className="text-sm font-bold text-[#282828] truncate">
                          {user.displayName || user.email}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onSignIn();
                        }}
                        className="w-full flex items-center justify-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs uppercase tracking-wide py-2.5 rounded transition-colors cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        Sign In with Google
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenAccount('orders');
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#282828] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Package className="w-4 h-4" />
                    <span>Orders &amp; Tracking</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenAccount('wishlist');
                    }}
                    className="w-full flex items-center justify-between px-4 py-2 text-sm text-[#282828] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <Heart className="w-4 h-4" />
                      <span>Saved Items</span>
                    </span>
                    {wishlistCount > 0 && (
                      <span className="text-xs font-bold text-[#DC2626] tabular-nums">{wishlistCount}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenAccount('addresses');
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#282828] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Address Book</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenAccount('vouchers');
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#282828] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Ticket className="w-4 h-4" />
                    <span>Vouchers &amp; Coupons</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenSellerCenter();
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm font-semibold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Store className="w-4 h-4" />
                    <span>Sell Your Products</span>
                  </button>

                  {user && (
                    <div className="mt-1.5 pt-1.5 border-t border-[#EDEDED]">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onSignOut();
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#E61601] hover:bg-red-50 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sell on UGASHOPA */}
            <button
              type="button"
              onClick={onOpenSellerCenter}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded hover:text-[#DC2626] text-sm font-semibold text-[#282828] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Store className="w-4 h-4 text-[#DC2626]" />
              <span>Sell</span>
            </button>

            {/* Help Center */}
            <button
              type="button"
              onClick={onOpenHelp}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-2 rounded hover:text-[#DC2626] text-sm font-medium text-[#282828] transition-colors cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-5 h-5" />
              <span className="hidden lg:inline">Help</span>
            </button>

            {/* Cart Button */}
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Open shopping cart"
              className="flex items-center gap-2 px-2.5 py-2 rounded hover:text-[#DC2626] text-sm font-semibold text-[#282828] transition-colors cursor-pointer whitespace-nowrap relative"
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline">Cart</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
