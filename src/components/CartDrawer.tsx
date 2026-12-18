import React, { useState } from 'react';
import { MessageCircle, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { formatUGX, VOUCHERS, WHATSAPP_NUMBER } from '../data/catalog';
import { groupItemsBySellerWhatsApp } from '../lib/storeUtils';
import { CartItem, PromoVoucher } from '../types';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  appliedVoucher: PromoVoucher | null;
  vouchers?: PromoVoucher[];
  whatsappNumber?: string;
  onClose: () => void;
  onUpdateQty: (productId: string, variantLabel: string | undefined, delta: number) => void;
  onRemoveItem: (productId: string, variantLabel?: string) => void;
  onApplyVoucher: (code: string) => { ok: boolean; message: string };
  onRemoveVoucher: () => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  cart,
  appliedVoucher,
  vouchers = VOUCHERS,
  whatsappNumber = WHATSAPP_NUMBER,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyVoucher,
  onRemoveVoucher,
  onProceedToCheckout,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [voucherMsg, setVoucherMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);

  let discount = 0;
  if (appliedVoucher && subtotal >= appliedVoucher.minSubtotal && appliedVoucher.discountType === 'percent') {
    discount = Math.round((subtotal * appliedVoucher.value) / 100);
  }
  const estimatedTotal = Math.max(0, subtotal - discount);

  const handleVoucherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onApplyVoucher(codeInput.trim());
    setVoucherMsg({ ok: res.ok, text: res.message });
    if (res.ok) setCodeInput('');
  };

  const sellerGroups = groupItemsBySellerWhatsApp(cart, whatsappNumber);
  const primarySeller = sellerGroups[0];
  const whatsappTargetPhone = primarySeller ? primarySeller.phoneDigits : whatsappNumber.replace(/\D/g, '');
  const whatsappText = encodeURIComponent(
    `Hello ${primarySeller ? primarySeller.sellerName : 'UGASHOPA'}! I'd like to confirm & order:\n\n${cart
      .map((i) => `• ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} x${i.qty} — ${formatUGX(i.price * i.qty)}`)
      .join('\n')}\n\nEstimated Total: ${formatUGX(estimatedTotal)}`,
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
      <div className="flex-1" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Cart"
        className="w-full max-w-[430px] bg-white h-full flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#EDEDED] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-base sm:text-lg text-[#282828]">
              Cart ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="w-8 h-8 rounded-full hover:bg-[#F1F1F2] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F7F8]">
          {cart.length === 0 ? (
            <div className="bg-white rounded-md border border-[#EDEDED] p-8 text-center my-6">
              <div className="w-14 h-14 rounded-full bg-red-50 text-[#DC2626] flex items-center justify-center mx-auto mb-3">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="font-display font-bold text-base text-[#282828]">Your cart is empty</p>
              <p className="text-xs text-[#75757A] mt-1 mb-4">
                Browse our bead assortments, pearls, crystals, and handmade bags to start shopping.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded cursor-pointer"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.productId}-${item.variantLabel || 'default'}`}
                className="bg-white rounded-md border border-[#EDEDED] p-3 flex gap-3"
              >
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 object-cover rounded bg-[#F1F1F2] shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded bg-[#F1F1F2] text-[#A27C49] flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                )}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs sm:text-sm font-medium text-[#282828] line-clamp-2">
                      {item.name}
                    </h3>
                    {item.variantLabel && (
                      <p className="text-[11px] text-[#75757A] mt-0.5">{item.variantLabel}</p>
                    )}
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-sm font-bold text-[#282828] tabular-nums">
                        {formatUGX(item.price)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.productId, item.variantLabel)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#E61601] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>

                    <div className="inline-flex items-center border border-[#EDEDED] rounded">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.variantLabel, -1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 bg-[#DC2626] text-white flex items-center justify-center rounded-l cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.variantLabel, 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 bg-[#DC2626] text-white flex items-center justify-center rounded-r cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer / Voucher & Checkout */}
        {cart.length > 0 && (
          <div className="border-t border-[#EDEDED] p-4 bg-white space-y-3">
            {/* Voucher Code Box */}
            <form onSubmit={handleVoucherSubmit} className="space-y-1.5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#75757A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="Voucher code (e.g. DORAH10)"
                    className="w-full h-9 pl-8 pr-2 text-xs border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-3.5 bg-[#282828] hover:bg-black text-white text-xs font-bold uppercase rounded cursor-pointer shrink-0"
                >
                  Apply
                </button>
              </div>
              {appliedVoucher ? (
                <div className="flex items-center justify-between text-xs text-[#047857] bg-emerald-50 px-2.5 py-1.5 rounded">
                  <span>
                    Code <strong>{appliedVoucher.code}</strong> active ({appliedVoucher.title})
                  </span>
                  <button
                    type="button"
                    onClick={onRemoveVoucher}
                    className="text-[#E61601] font-semibold hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-[#75757A]">
                  Available codes: {vouchers.map((v) => v.code).join(' · ')}
                </p>
              )}
              {voucherMsg && !voucherMsg.ok && (
                <p className="text-[11px] text-[#E61601]">{voucherMsg.text}</p>
              )}
            </form>

            {/* Totals */}
            <div className="space-y-1 pt-2 border-t border-[#F1F1F2] text-sm">
              <div className="flex justify-between text-[#75757A]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-[#282828]">{formatUGX(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#047857] text-xs">
                  <span>Voucher Discount</span>
                  <span className="tabular-nums font-semibold">-{formatUGX(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-[#282828] pt-1">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatUGX(estimatedTotal)}</span>
              </div>
              <p className="text-[11px] text-[#75757A]">Delivery fee calculated at next step.</p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onProceedToCheckout}
                className="w-full h-11 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs uppercase tracking-wider rounded shadow-xs transition-colors cursor-pointer"
              >
                Checkout ({formatUGX(estimatedTotal)})
              </button>
              {sellerGroups.length === 1 && primarySeller ? (
                <a
                  href={`https://wa.me/${whatsappTargetPhone}?text=${whatsappText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-9 border border-[#16A34A] bg-emerald-50 hover:bg-emerald-100 text-[#15803D] font-semibold text-xs rounded flex items-center justify-center gap-1.5 transition-colors px-2 text-center"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Confirm with {primarySeller.sellerName} ({primarySeller.displayPhone})
                  </span>
                </a>
              ) : (
                <p className="text-[11px] text-center text-[#75757A]">
                  After checkout, you can confirm directly with each seller on WhatsApp.
                </p>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
