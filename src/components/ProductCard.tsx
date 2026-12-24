import React, { useEffect, useState } from 'react';
import { Heart, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import { categoryUsesAudience, formatUGX } from '../lib/catalog';
import { Product } from '../types';

interface ProductCardProps {
  product: Product;
  qtyInCart: number;
  isWishlisted: boolean;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onToggleWishlist: (productId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  qtyInCart,
  isWishlisted,
  onSelect,
  onAddToCart,
  onUpdateQty,
  onToggleWishlist,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [product.image]);

  return (
    <article className="bg-white rounded-md border border-[#EDEDED] hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden group">
      <div>
        <div className="relative aspect-[4/3] bg-[#F7F7F8] overflow-hidden">
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="w-full h-full block cursor-pointer"
          >
            {!product.image || imgError ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F5EFE6] to-[#EADBC8] p-4 text-center">
                <ShoppingBag className="w-8 h-8 text-[#A27C49] mb-2" />
                <span className="text-xs font-medium text-[#5D4A35] line-clamp-2">{product.name}</span>
              </div>
            ) : (
              <img
                key={product.image}
                src={product.image}
                alt={product.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            )}
          </button>

          {product.discountPercent && (
            <span className="absolute top-2 left-2 bg-[#FEE2E2] text-[#DC2626] font-bold text-[11px] px-1.5 py-0.5 rounded tabular-nums pointer-events-none">
              -{product.discountPercent}%
            </span>
          )}

          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? 'Remove from saved items' : 'Save item'}
            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 shadow-xs flex items-center justify-center text-[#75757A] hover:text-[#DC2626] transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${isWishlisted ? 'fill-[#DC2626] text-[#DC2626]' : ''}`}
            />
          </button>
        </div>

        <div className="p-3">
          {/* Clean unboxed metadata */}
          <div className="flex items-center gap-1.5 text-[11px] text-[#75757A] mb-1 truncate">
            {product.isOfficialStore ? (
              <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-semibold shrink-0">
                <ShieldCheck className="w-3 h-3" />
                Official Store
              </span>
            ) : product.sellerName ? (
              <span className="font-semibold text-[#047857] truncate">
                Seller: {product.sellerName}
              </span>
            ) : null}
            {(product.isOfficialStore || product.sellerName) &&
              (product.isExpress ||
                (categoryUsesAudience(product.category)
                  ? Boolean(product.audience)
                  : Boolean(product.brand && product.brand !== 'UGASHOPA'))) && (
                <span aria-hidden="true">·</span>
              )}
            {product.isExpress ? (
              <span className="inline-flex items-center gap-1 text-[#DC2626] font-semibold shrink-0">
                <Truck className="w-3 h-3" />
                Express
              </span>
            ) : categoryUsesAudience(product.category) && product.audience ? (
              <span className="text-[#75757A] shrink-0">{product.audience}</span>
            ) : !categoryUsesAudience(product.category) &&
              product.brand &&
              product.brand !== 'UGASHOPA' ? (
              <span className="text-[#75757A] truncate">{product.brand}</span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left w-full cursor-pointer"
          >
            <h3 className="text-[13px] sm:text-sm font-medium text-[#282828] line-clamp-2 min-h-[38px] group-hover:text-[#DC2626] transition-colors">
              {product.name}
            </h3>
          </button>

          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span className="text-[15px] sm:text-base font-bold text-[#282828] tabular-nums">
              {formatUGX(product.price)}
            </span>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs text-[#75757A]">
            <span className="inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-[#DC2626] text-[#DC2626]" />
              <span className="font-semibold text-[#282828] tabular-nums">{product.rating.toFixed(1)}</span>
              <span className="tabular-nums">({product.reviewCount})</span>
            </span>
            <span className="text-[11px] tabular-nums">{product.stock} left</span>
          </div>
        </div>
      </div>

      <div className="px-3 pb-3">
        {qtyInCart > 0 ? (
          <div className="flex items-center justify-between border border-[#DC2626] rounded overflow-hidden">
            <button
              type="button"
              onClick={() => onUpdateQty(product.id, -1)}
              aria-label="Decrease quantity"
              className="w-9 h-9 bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-[#282828] tabular-nums px-2">
              {qtyInCart} in Cart
            </span>
            <button
              type="button"
              onClick={() => onUpdateQty(product.id, 1)}
              aria-label="Increase quantity"
              className="w-9 h-9 bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAddToCart(product)}
            className="w-full h-9 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            Add to Cart
          </button>
        )}
      </div>
    </article>
  );
};
