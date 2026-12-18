import React, { useEffect } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Crown,
  Footprints,
  MessageCircle,
  Shirt,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  Watch,
  Zap,
} from 'lucide-react';
import { CATEGORIES, HeroSlide, WHATSAPP_NUMBER } from '../data/catalog';
import { CategoryIcon } from './CategoryIcon';

interface HeroMarketplaceProps {
  slides: HeroSlide[];
  isLoading?: boolean;
  slideIndex: number;
  onChangeSlideIndex: (index: number) => void;
  activeCategory: string;
  onSelectCategory: (category: string, onlyFlash?: boolean) => void;
  onSelectAudience: (audience: 'All' | 'Ladies' | 'Men') => void;
  onQuickFilter: (preset: 'flash' | 'official' | 'under50' | 'express' | 'bridal' | 'kits' | 'custom' | 'vouchers') => void;
  onOpenSellerCenter: () => void;
  onTrackOrderClick: () => void;
  whatsappNumber?: string;
}

export const HeroMarketplace: React.FC<HeroMarketplaceProps> = ({
  slides,
  isLoading = false,
  slideIndex,
  onChangeSlideIndex,
  activeCategory,
  onSelectCategory,
  onSelectAudience,
  onQuickFilter,
  onOpenSellerCenter,
  onTrackOrderClick,
  whatsappNumber = WHATSAPP_NUMBER,
}) => {
  const safeIndex = slides.length > 0 ? slideIndex % slides.length : 0;

  useEffect(() => {
    if (isLoading || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      onChangeSlideIndex((safeIndex + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isLoading, slides.length, safeIndex, onChangeSlideIndex]);

  const currentSlide = slides[safeIndex];

  const shortcutTiles = [
    { id: 'clothes', label: 'Clothes Store', sub: 'Ladies & Men', icon: Shirt, tone: 'bg-[#282828] text-white', onClick: () => onSelectCategory('Clothes') },
    { id: 'phones', label: 'Phones Store', sub: 'All Phone Types', icon: Smartphone, tone: 'bg-[#0F766E] text-white', onClick: () => onSelectCategory('Phones') },
    { id: 'watches', label: 'Watches', sub: 'Luxury & Dress', icon: Watch, tone: 'bg-[#1D4ED8] text-white', onClick: () => onSelectCategory('Watches') },
    { id: 'shoes', label: 'Shoes', sub: 'Heels & Loafers', icon: Footprints, tone: 'bg-[#991B1B] text-white', onClick: () => onSelectCategory('Shoes') },
    { id: 'jewelry', label: 'Earrings & Chains', sub: 'Necklaces & Sets', icon: Crown, tone: 'bg-[#8B5CF6] text-white', onClick: () => onSelectCategory('Earrings & Necklaces') },
    { id: 'ladies', label: "Ladies' Edit", sub: 'Dresses & Heels', icon: Sparkles, tone: 'bg-[#BE123C] text-white', onClick: () => onSelectAudience('Ladies') },
    { id: 'flash', label: 'Flash Sales', sub: 'Up to 24% off', icon: Zap, tone: 'bg-[#E61601] text-white', onClick: () => onQuickFilter('flash') },
    { id: 'sell', label: 'Sell with Us', sub: 'List on UGASHOPA', icon: Store, tone: 'bg-[#DC2626] text-white', onClick: onOpenSellerCenter },
  ];

  return (
    <section className="max-w-[1280px] mx-auto px-3 sm:px-6 pt-3 md:pt-4 space-y-3 md:space-y-4">
      {/* 3-Column Jumia Desktop Hero Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr_230px] gap-3 items-stretch">
        {/* Left: Category Sidebar (Desktop) */}
        <aside className="hidden lg:flex flex-col bg-white rounded-md shadow-xs border border-[#EDEDED] py-2 max-h-[395px]">
          <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#75757A]">
            Categories
          </div>
          <nav className="flex-1 flex flex-col overflow-y-auto">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-1.5 text-left text-[13px] transition-colors cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#FEF2F2] text-[#DC2626] font-semibold'
                      : 'text-[#282828] hover:bg-[#FAFAFA] hover:text-[#DC2626]'
                  }`}
                >
                  <CategoryIcon name={cat.iconName} className="w-4 h-4 shrink-0" />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Center: Hero Carousel Banner (Customer View) */}
        <div className="relative rounded-md overflow-hidden bg-gradient-to-br from-[#282828] via-[#3B1313] to-[#DC2626]/60 min-h-[250px] sm:min-h-[340px] lg:min-h-[380px] shadow-xs group">
          {isLoading ? (
            <div className="absolute inset-0 flex flex-col justify-center p-5 sm:p-8 md:p-10 bg-[#282828] animate-pulse">
              <div className="h-3 w-28 rounded bg-white/15 mb-3" />
              <div className="h-8 sm:h-10 w-3/4 max-w-md rounded bg-white/15 mb-3" />
              <div className="h-4 w-2/3 max-w-sm rounded bg-white/10 mb-6" />
              <div className="h-10 w-36 rounded bg-white/20" />
            </div>
          ) : (
            <>
              {currentSlide?.image && (
                <img
                  key={currentSlide.image || currentSlide.id}
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700"
                />
              )}
              <div className={`absolute inset-0 bg-gradient-to-r ${currentSlide?.accentBg || 'from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent'}`} />

              <div className="relative z-10 h-full flex flex-col justify-center p-5 sm:p-8 md:p-10 max-w-xl text-white">
                <span className="text-[11px] font-bold tracking-widest uppercase text-[#FCA5A5] mb-2">
                  {currentSlide?.eyebrow || 'UGASHOPA'}
                </span>
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight mb-3 text-balance">
                  {currentSlide?.title || 'UGASHOPA Marketplace'}
                </h1>
                <p className="text-xs sm:text-sm text-white/90 leading-relaxed mb-5 max-w-md">
                  {currentSlide?.subtitle || 'Curated fashion, watches, shoes, and jewelry delivered across Uganda.'}
                </p>
                {currentSlide && (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectCategory(currentSlide.filterCategory, currentSlide.onlyFlash)
                      }
                      className="inline-flex items-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded transition-colors cursor-pointer whitespace-nowrap shadow-sm"
                    >
                      <span>{currentSlide.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Carousel Controls */}
              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() => onChangeSlideIndex((safeIndex - 1 + slides.length) % slides.length)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => onChangeSlideIndex((safeIndex + 1) % slides.length)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {/* Dots */}
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
                    {slides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        aria-label={`Go to slide ${idx + 1}`}
                        onClick={() => onChangeSlideIndex(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === safeIndex ? 'w-6 bg-[#DC2626]' : 'w-2 bg-white/60 hover:bg-white'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Right: Quick Action Utility Stack */}
        <div className="hidden lg:flex flex-col gap-3">
          <div className="bg-white rounded-md shadow-xs border border-[#EDEDED] p-3.5 flex-1 flex flex-col justify-between gap-2.5">
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2.5 group"
            >
              <span className="w-8 h-8 rounded-full bg-red-50 text-[#DC2626] flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#282828] group-hover:text-[#DC2626]">CALL / WHATSAPP ORDER</p>
                <p className="text-[11px] text-[#75757A] tabular-nums">+{whatsappNumber}</p>
              </div>
            </a>

            <button
              type="button"
              onClick={onOpenSellerCenter}
              className="flex items-start gap-2.5 text-left group cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-red-50 text-[#DC2626] flex items-center justify-center shrink-0">
                <Store className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#282828] group-hover:text-[#DC2626]">SELL ON UGASHOPA</p>
                <p className="text-[11px] text-[#75757A]">List your products for free</p>
              </div>
            </button>

            <button
              type="button"
              onClick={onTrackOrderClick}
              className="flex items-start gap-2.5 text-left group cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-red-50 text-[#DC2626] flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#282828] group-hover:text-[#DC2626]">TRACK YOUR ORDER</p>
                <p className="text-[11px] text-[#75757A]">Live dispatch updates</p>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onQuickFilter('vouchers')}
            className="bg-[#282828] hover:bg-[#1a1a1a] text-white rounded-md p-4 text-left shadow-xs transition-colors cursor-pointer"
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#DC2626]">
              SAVINGS PASS
            </span>
            <p className="font-display font-bold text-sm mt-1">Claim Up to 15% Off</p>
            <p className="text-[11px] text-white/75 mt-1">View active checkout voucher codes →</p>
          </button>
        </div>
      </div>

      {/* Mobile Category Pills Bar */}
      <div className="flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                isActive
                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                  : 'bg-white text-[#282828] border-[#EDEDED]'
              }`}
            >
              <CategoryIcon name={cat.iconName} className="w-3.5 h-3.5" />
              <span>{cat.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Jumia-style Quick Service / Feature Tiles */}
      <div className="bg-white rounded-md shadow-xs border border-[#EDEDED] p-3">
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {shortcutTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={tile.onClick}
                className="flex flex-col items-center text-center p-2 rounded hover:bg-[#FEF2F2] transition-colors cursor-pointer group"
              >
                <span className={`w-10 h-10 rounded-xl ${tile.tone} flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-semibold text-[#282828] leading-tight line-clamp-1">
                  {tile.label}
                </span>
                <span className="text-[10px] text-[#75757A] hidden sm:block mt-0.5">
                  {tile.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
