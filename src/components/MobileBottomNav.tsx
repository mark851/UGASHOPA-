import React from 'react';
import { Heart, Home, ShoppingCart, User, Zap } from 'lucide-react';

interface MobileBottomNavProps {
  cartCount: number;
  wishlistCount: number;
  onHome: () => void;
  onDeals: () => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenAccount: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  cartCount,
  wishlistCount,
  onHome,
  onDeals,
  onOpenCart,
  onOpenWishlist,
  onOpenAccount,
}) => {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white border-t border-[#EDEDED] grid grid-cols-5 items-center shadow-lg"
    >
      <button
        type="button"
        onClick={onHome}
        className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#282828] hover:text-[#DC2626] cursor-pointer"
      >
        <Home className="w-4 h-4" />
        <span>Home</span>
      </button>

      <button
        type="button"
        onClick={onDeals}
        className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#282828] hover:text-[#DC2626] cursor-pointer"
      >
        <Zap className="w-4 h-4 text-[#E61601]" />
        <span>Flash</span>
      </button>

      <button
        type="button"
        onClick={onOpenCart}
        className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#282828] hover:text-[#DC2626] cursor-pointer relative"
      >
        <div className="relative">
          <ShoppingCart className="w-4 h-4" />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
              {cartCount}
            </span>
          )}
        </div>
        <span>Cart</span>
      </button>

      <button
        type="button"
        onClick={onOpenWishlist}
        className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#282828] hover:text-[#DC2626] cursor-pointer relative"
      >
        <div className="relative">
          <Heart className="w-4 h-4" />
          {wishlistCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#282828] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
              {wishlistCount}
            </span>
          )}
        </div>
        <span>Saved</span>
      </button>

      <button
        type="button"
        onClick={onOpenAccount}
        className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#282828] hover:text-[#DC2626] cursor-pointer"
      >
        <User className="w-4 h-4" />
        <span>Account</span>
      </button>
    </nav>
  );
};
