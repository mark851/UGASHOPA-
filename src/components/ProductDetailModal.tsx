import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bike,
  Car,
  CheckCircle2,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Truck,
  X,
} from 'lucide-react';
import {
  categoryUsesAudience,
  formatUGX,
  UGANDA_DELIVERY_RATES,
  WHATSAPP_NUMBER,
} from '../lib/catalog';
import { formatWhatsAppPhone } from '../lib/storeUtils';
import { Product, ProductReview } from '../types';

interface ProductDetailModalProps {
  product: Product | null;
  user: User | null;
  reviews: ProductReview[];
  whatsappNumber?: string;
  isWishlisted: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number, variantLabel?: string) => void;
  onBuyNow: (product: Product, qty: number, variantLabel?: string) => void;
  onToggleWishlist: (productId: string) => void;
  onSubmitReview: (productId: string, rating: number, title: string, comment: string) => Promise<void>;
  onSignIn: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  user,
  reviews,
  whatsappNumber = WHATSAPP_NUMBER,
  isWishlisted,
  onClose,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onSubmitReview,
  onSignIn,
}) => {
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedCity, setSelectedCity] = useState(UGANDA_DELIVERY_RATES[0].city);
  const [activeTab, setActiveTab] = useState<'details' | 'reviews'>('details');

  // Review form state
  const [newRating, setNewRating] = useState(5);
  const [newTitle, setNewTitle] = useState('');
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedVariantIdx(0);
    setQty(1);
  }, [product?.id]);

  if (!product) return null;

  const gallery = Array.from(
    new Set([product.image, ...(product.images || [])].map((u) => u.trim()).filter(Boolean)),
  );
  const activeImage = gallery[Math.min(activeImageIdx, Math.max(0, gallery.length - 1))] || '';

  const variants = product.variants || [];
  const activeVariant = variants[selectedVariantIdx]?.label;
  const cityRate = UGANDA_DELIVERY_RATES.find((c) => c.city === selectedCity) || UGANDA_DELIVERY_RATES[0];
  const sellerDisplayPhone = product.sellerPhone?.trim() || `+${formatWhatsAppPhone(whatsappNumber)}`;
  const sellerWaDigits = formatWhatsAppPhone(product.sellerPhone, whatsappNumber);
  const productReviews = reviews.filter((r) => r.productId === product.id);

  const avgRating =
    productReviews.length > 0
      ? productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length
      : product.rating;
  const displayReviewCount = product.reviewCount + productReviews.filter((r) => !r.id.startsWith('seed-')).length;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newComment.trim()) return;
    setSubmittingReview(true);
    try {
      await onSubmitReview(product.id, newRating, newTitle.trim(), newComment.trim());
      setNewTitle('');
      setNewComment('');
      setNewRating(5);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
        className="bg-[#F1F1F2] w-full max-w-5xl rounded-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Top Modal Header */}
        <div className="bg-white border-b border-[#EDEDED] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#75757A] truncate">
            <span>{product.category}</span>
            <span className="mx-1.5">/</span>
            <span className="text-[#282828] font-medium">{product.name}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="w-8 h-8 rounded-full hover:bg-[#F1F1F2] flex items-center justify-center text-[#282828] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-3 sm:p-5 space-y-4">
          {/* Main PDP Split */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
            {/* Left/Center Product Info Card */}
            <div className="bg-white rounded-md border border-[#EDEDED] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[290px_1fr] gap-5">
              {/* Product Image & Multi-Photo Gallery */}
              <div>
                <div className="aspect-[4/3] md:aspect-square rounded overflow-hidden bg-[#F7F7F8] border border-[#F1F1F2]">
                  {activeImage ? (
                    <img
                      src={activeImage}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F5EFE6] to-[#EADBC8] p-6 text-center">
                      <ShoppingBag className="w-10 h-10 text-[#A27C49] mb-2" />
                      <span className="text-xs font-medium text-[#5D4A35]">{product.name}</span>
                    </div>
                  )}
                </div>
                {gallery.length > 1 && (
                  <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
                    {gallery.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        className={`w-12 h-12 rounded overflow-hidden border-2 shrink-0 cursor-pointer ${
                          idx === Math.min(activeImageIdx, gallery.length - 1)
                            ? 'border-[#DC2626]'
                            : 'border-[#EDEDED] hover:border-[#C7C7CD]'
                        }`}
                      >
                        <img
                          src={url}
                          alt={`${product.name} view ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between text-xs text-[#75757A]">
                  <span>Brand: <strong className="text-[#282828]">{product.brand}</strong></span>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#DC2626]' : ''}`} />
                    <span>{isWishlisted ? 'Saved' : 'Save Item'}</span>
                  </button>
                </div>
              </div>

              {/* Contiguous Purchase Module */}
              <div className="flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs mb-1.5">
                    {product.isOfficialStore && (
                      <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" /> Official Store
                      </span>
                    )}
                    {product.isSellerListing && product.sellerName && (
                      <span className="text-[#047857] font-semibold">
                        Sold by {product.sellerName}
                      </span>
                    )}
                    {categoryUsesAudience(product.category) && product.audience ? (
                      <span className="text-[#75757A]">· {product.audience}</span>
                    ) : !categoryUsesAudience(product.category) && product.brand ? (
                      <span className="text-[#75757A]">· {product.brand}</span>
                    ) : null}
                    {product.isExpress && (
                      <span className="inline-flex items-center gap-1 text-[#DC2626] font-semibold">
                        <Truck className="w-3.5 h-3.5" /> Kampala Express
                      </span>
                    )}
                  </div>

                  <h2 className="font-display font-bold text-lg sm:text-xl text-[#282828] leading-snug">
                    {product.name}
                  </h2>

                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <div className="flex items-center gap-0.5 text-[#DC2626]">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${star <= Math.round(avgRating) ? 'fill-[#DC2626]' : 'text-[#D4D4D8]'}`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('reviews')}
                      className="text-[#1D4ED8] hover:underline cursor-pointer tabular-nums"
                    >
                      ({displayReviewCount} verified ratings)
                    </button>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F1F1F2] flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-2xl font-extrabold text-[#282828] tabular-nums">
                      {formatUGX(product.price)}
                    </span>
                    {product.discountPercent && (
                      <span className="bg-[#FEE2E2] text-[#DC2626] font-bold text-xs px-2 py-0.5 rounded tabular-nums">
                        -{product.discountPercent}%
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 text-xs text-[#047857] font-medium tabular-nums">
                    In stock · {product.stock} units available
                  </p>

                  {/* Variant Swatches */}
                  {variants.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-[#75757A] mb-2">
                        Variation: <span className="text-[#282828]">{activeVariant}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {variants.map((v, idx) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVariantIdx(idx)}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded text-xs font-medium border cursor-pointer transition-colors ${
                              idx === selectedVariantIdx
                                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#282828]'
                                : 'border-[#EDEDED] hover:border-[#C7C7CD] text-[#75757A]'
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: v.swatch }}
                            />
                            <span>{v.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quantity */}
                  <div className="mt-4 flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#75757A]">Quantity:</span>
                    <div className="inline-flex items-center border border-[#C7C7CD] rounded">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="w-8 h-8 flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm font-bold tabular-nums">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                        aria-label="Increase quantity"
                        className="w-8 h-8 flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* CTAs */}
                <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onAddToCart(product, qty, activeVariant)}
                    className="h-11 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>Add to Cart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuyNow(product, qty, activeVariant)}
                    className="h-11 bg-[#282828] hover:bg-black text-white font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center transition-colors cursor-pointer"
                  >
                    Buy Now
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Delivery & Returns Estimator */}
            <aside className="bg-white rounded-md border border-[#EDEDED] p-4 space-y-4">
              <div className="pb-2.5 border-b border-[#F1F1F2]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#282828]">
                  Delivery &amp; Returns
                </h3>
              </div>

              <div>
                <label htmlFor="pdp-city" className="text-xs font-semibold text-[#75757A] block mb-1.5">
                  Choose Your Location (Uganda)
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#DC2626] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="pdp-city"
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-sm border border-[#C7C7CD] rounded bg-white text-[#282828] focus:outline-none focus:border-[#DC2626]"
                  >
                    {UGANDA_DELIVERY_RATES.map((rate) => (
                      <option key={rate.city} value={rate.city}>
                        {rate.city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <Bike className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#282828]">Boda Delivery</p>
                    <p className="text-[#75757A] tabular-nums">
                      Charge: <strong className="text-[#282828]">{formatUGX(cityRate.bodaFee)}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Car className="w-4 h-4 text-[#282828] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#282828]">Taxi Delivery</p>
                    <p className="text-[#75757A] tabular-nums">
                      Charge: <strong className="text-[#282828]">{formatUGX(cityRate.taxiFee)}</strong>
                    </p>
                    <p className="text-[#75757A] mt-0.5">Estimated: {cityRate.eta}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MessageCircle className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#282828]">Confirm Order via Seller WhatsApp</p>
                    <p className="text-[#75757A] tabular-nums">
                      Seller WhatsApp: <strong className="text-[#282828]">{sellerDisplayPhone}</strong>
                    </p>
                    <a
                      href={`https://wa.me/${sellerWaDigits}?text=${encodeURIComponent(
                        `Hello ${product.sellerName || 'UGASHOPA'}, I'd like to order & confirm: ${product.name} (${formatUGX(product.price)}) x${qty}.`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#16A34A] font-semibold hover:underline inline-block mt-0.5"
                    >
                      Message Seller on WhatsApp →
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2.5 border-t border-[#F1F1F2]">
                  <RotateCcw className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#282828]">7-Day Return Policy</p>
                    <p className="text-[#75757A]">Free return for unused items in original packaging.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#282828]">Buyer Protection</p>
                    <p className="text-[#75757A]">Confirm directly with the seller on WhatsApp and pay Cash on Delivery.</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* Tabs: Product Details & Verified Customer Reviews */}
          <div className="bg-white rounded-md border border-[#EDEDED] overflow-hidden">
            <div className="flex border-b border-[#EDEDED]">
              <button
                type="button"
                onClick={() => setActiveTab('details')}
                className={`px-5 py-3 text-xs sm:text-sm font-bold uppercase tracking-wide border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'details'
                    ? 'border-[#DC2626] text-[#DC2626]'
                    : 'border-transparent text-[#75757A] hover:text-[#282828]'
                }`}
              >
                Product Details &amp; Specs
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('reviews')}
                className={`px-5 py-3 text-xs sm:text-sm font-bold uppercase tracking-wide border-b-2 transition-colors cursor-pointer tabular-nums ${
                  activeTab === 'reviews'
                    ? 'border-[#DC2626] text-[#DC2626]'
                    : 'border-transparent text-[#75757A] hover:text-[#282828]'
                }`}
              >
                Customer Reviews ({displayReviewCount})
              </button>
            </div>

            {activeTab === 'details' ? (
              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-display font-bold text-sm text-[#282828] mb-2">Description</h4>
                  <p className="text-sm text-[#55555A] leading-relaxed">{product.description}</p>
                </div>
                <div>
                  <h4 className="font-display font-bold text-sm text-[#282828] mb-2">Specifications</h4>
                  <dl className="divide-y divide-[#F1F1F2] border border-[#EDEDED] rounded">
                    {product.specs.map((spec) => (
                      <div key={spec.label} className="grid grid-cols-2 px-3 py-2 text-xs sm:text-sm">
                        <dt className="text-[#75757A] font-medium">{spec.label}</dt>
                        <dd className="text-[#282828] font-semibold">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            ) : (
              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6">
                {/* Rating Summary + Write Review */}
                <div className="space-y-4">
                  <div className="bg-[#FAFAFA] border border-[#EDEDED] rounded p-4 text-center">
                    <div className="text-3xl font-extrabold text-[#DC2626] tabular-nums">
                      {avgRating.toFixed(1)}<span className="text-lg text-[#75757A]">/5</span>
                    </div>
                    <div className="flex justify-center gap-1 my-1.5 text-[#DC2626]">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${s <= Math.round(avgRating) ? 'fill-[#DC2626]' : 'text-[#D4D4D8]'}`}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-[#75757A] tabular-nums">{displayReviewCount} verified ratings</p>
                  </div>

                  {/* Submit Review Form */}
                  {user ? (
                    <form onSubmit={handleReviewSubmit} className="border border-[#EDEDED] rounded p-3.5 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#282828]">
                        Write a Review
                      </h4>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setNewRating(star)}
                            className="p-0.5 cursor-pointer"
                            aria-label={`Rate ${star} stars`}
                          >
                            <Star
                              className={`w-5 h-5 ${star <= newRating ? 'fill-[#DC2626] text-[#DC2626]' : 'text-[#D4D4D8]'}`}
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Short review headline"
                        className="w-full px-3 py-2 text-xs border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                      />
                      <textarea
                        required
                        rows={3}
                        maxLength={800}
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Share quality, finish, or delivery feedback..."
                        className="w-full px-3 py-2 text-xs border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                      />
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="w-full py-2 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-bold uppercase rounded cursor-pointer"
                      >
                        {submittingReview ? 'Submitting...' : 'Submit Review'}
                      </button>
                    </form>
                  ) : (
                    <div className="border border-[#EDEDED] rounded p-3.5 text-center space-y-2">
                      <p className="text-xs text-[#75757A]">Sign in to rate and review this item.</p>
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="w-full py-2 bg-[#282828] hover:bg-black text-white text-xs font-bold rounded cursor-pointer"
                      >
                        Sign In to Review
                      </button>
                    </div>
                  )}
                </div>

                {/* Reviews List */}
                <div className="space-y-3">
                  {productReviews.length > 0 ? (
                    productReviews.map((review) => (
                      <article key={review.id} className="border-b border-[#F1F1F2] pb-3 last:border-b-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 text-[#DC2626]">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${s <= review.rating ? 'fill-[#DC2626]' : 'text-[#D4D4D8]'}`}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] text-[#75757A]">
                            {new Date(review.createdAtMs).toLocaleDateString('en-UG')}
                          </span>
                        </div>
                        <h5 className="text-sm font-bold text-[#282828] mt-1">{review.title}</h5>
                        <p className="text-xs sm:text-sm text-[#55555A] mt-1 leading-relaxed">{review.comment}</p>
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#75757A]">
                          <span>by {review.authorName}</span>
                          {review.verifiedPurchase && (
                            <span className="inline-flex items-center gap-1 text-[#047857] font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> Verified Purchase
                            </span>
                          )}
                        </div>
                      </article>
                    ))
                  ) : (
                    <p className="text-sm text-[#75757A]">
                      No written reviews yet for this product—be the first to share your experience!
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
