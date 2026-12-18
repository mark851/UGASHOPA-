import React, { useEffect, useState } from 'react';
import { ChevronRight, ShoppingBag, Star, Zap } from 'lucide-react';
import { formatUGX } from '../data/catalog';
import { Product } from '../types';

interface FlashSalesSectionProps {
  products: Product[];
  isLoading?: boolean;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSeeAllFlash: () => void;
}

export const FlashSalesSection: React.FC<FlashSalesSectionProps> = ({
  products,
  isLoading = false,
  onSelectProduct,
  onAddToCart,
  onSeeAllFlash,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(5 * 3600 + 42 * 60 + 19);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 6 * 3600));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const flashProducts = products.filter((p) => p.isFlashSale).slice(0, 5);

  if (!isLoading && flashProducts.length === 0) {
    return null;
  }

  return (
    <section className="max-w-[1280px] mx-auto px-3 sm:px-6 mt-4">
      <div className="bg-white rounded-md shadow-xs border border-[#EDEDED] overflow-hidden">
        {/* Flash Sale Header Bar */}
        <div className="bg-[#E61601] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 fill-[#FFFFFF] text-[#FFFFFF] shrink-0" />
            <h2 className="font-display font-bold text-base sm:text-lg tracking-tight whitespace-nowrap">
              Flash Sales
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold tabular-nums">
            <span className="text-white/90 whitespace-nowrap">Time Left:</span>
            <div className="flex items-center gap-1">
              <span className="bg-[#282828] text-white px-1.5 py-0.5 rounded font-bold">{hours}h</span>
              <span>:</span>
              <span className="bg-[#282828] text-white px-1.5 py-0.5 rounded font-bold">{mins}m</span>
              <span>:</span>
              <span className="bg-[#282828] text-white px-1.5 py-0.5 rounded font-bold">{secs}s</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSeeAllFlash}
            className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>See All</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Flash Products Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 p-3 sm:p-4">
          {isLoading
            ? Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="border border-[#EDEDED] rounded p-2 space-y-2.5 bg-white animate-pulse"
                >
                  <div className="w-full aspect-[4/3] rounded bg-[#F1F1F2]" />
                  <div className="h-4 w-4/5 rounded bg-[#F1F1F2]" />
                  <div className="h-4 w-1/2 rounded bg-[#F1F1F2]" />
                  <div className="h-1.5 w-full rounded bg-[#F1F1F2]" />
                  <div className="h-7 w-full rounded bg-[#F1F1F2]" />
                </div>
              ))
            : flashProducts.map((product) => {
                const pctLeft = Math.max(10, Math.min(100, Math.round((product.stock / product.initialStock) * 100)));
                return (
                  <article
                    key={product.id}
                    className="group border border-transparent hover:border-[#EDEDED] hover:shadow-md rounded transition-all p-2 flex flex-col justify-between bg-white"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="relative w-full aspect-[4/3] rounded overflow-hidden bg-[#F7F7F8] block text-left cursor-pointer"
                      >
                        {product.image ? (
                          <img
                            key={product.image}
                            src={product.image}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F5EFE6] to-[#EADBC8]">
                            <ShoppingBag className="w-7 h-7 text-[#A27C49]" />
                          </div>
                        )}
                        {product.discountPercent && (
                          <span className="absolute top-2 right-2 bg-[#FEE2E2] text-[#DC2626] font-bold text-[11px] px-1.5 py-0.5 rounded tabular-nums">
                            -{product.discountPercent}%
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="mt-2 text-left w-full cursor-pointer"
                      >
                        <h3 className="text-xs sm:text-[13px] font-medium text-[#282828] line-clamp-2 min-h-[34px] group-hover:text-[#DC2626]">
                          {product.name}
                        </h3>
                      </button>

                      <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                        <span className="text-sm sm:text-base font-bold text-[#282828] tabular-nums">
                          {formatUGX(product.price)}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center gap-1 text-[11px] text-[#75757A]">
                        <Star className="w-3 h-3 fill-[#DC2626] text-[#DC2626]" />
                        <span className="font-semibold text-[#282828] tabular-nums">{product.rating.toFixed(1)}</span>
                        <span className="tabular-nums">({product.reviewCount})</span>
                      </div>
                    </div>

                    <div className="mt-2.5 space-y-2">
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-[#75757A] mb-1">
                          <span className="tabular-nums">{product.stock} items left</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#EDEDED] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#DC2626] rounded-full"
                            style={{ width: `${pctLeft}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className="w-full py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wide rounded transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Add to Cart
                      </button>
                    </div>
                  </article>
                );
              })}
        </div>
      </div>
    </section>
  );
};
