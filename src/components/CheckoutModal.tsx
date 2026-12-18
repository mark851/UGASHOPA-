import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bike,
  Car,
  CheckCircle2,
  MapPin,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatUGX, UGANDA_DELIVERY_RATES, WHATSAPP_NUMBER } from '../data/catalog';
import { groupItemsBySellerWhatsApp } from '../lib/storeUtils';
import { CartItem, DeliveryMethod, Order, PaymentMethod, PromoVoucher, UserAddress } from '../types';

interface CheckoutModalProps {
  open: boolean;
  user: User | null;
  cart: CartItem[];
  savedAddresses: UserAddress[];
  appliedVoucher: PromoVoucher | null;
  whatsappNumber?: string;
  onClose: () => void;
  onSignIn: () => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    deliveryCity: string;
    deliveryMethod: DeliveryMethod;
    addressSummary: string;
    paymentMethod: PaymentMethod;
    deliveryFee: number;
    discountAmount: number;
    subtotal: number;
    total: number;
    saveAddress: boolean;
    street: string;
    landmark: string;
  }) => Promise<Order>;
  onViewOrders: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  user,
  cart,
  savedAddresses,
  appliedVoucher,
  whatsappNumber = WHATSAPP_NUMBER,
  onClose,
  onSignIn,
  onPlaceOrder,
  onViewOrders,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(UGANDA_DELIVERY_RATES[0].city);
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('boda');
  const [saveAddress, setSaveAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card_whatsapp');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setDeliveryMethod('boda');
    setErrorMsg('');
    setPlacedOrder(null);
    const defaultAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
    if (defaultAddr) {
      setSelectedAddressId(defaultAddr.id);
      setFullName(defaultAddr.fullName);
      setPhone(defaultAddr.phone);
      setCity(defaultAddr.city);
      setStreet(defaultAddr.street);
      setLandmark(defaultAddr.landmark || '');
    } else {
      setSelectedAddressId('new');
      if (user?.displayName && !fullName) setFullName(user.displayName);
    }
  }, [open, savedAddresses, user]);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const cityRate = UGANDA_DELIVERY_RATES.find((c) => c.city === city) || UGANDA_DELIVERY_RATES[0];
  const deliveryFee = deliveryMethod === 'taxi' ? cityRate.taxiFee : cityRate.bodaFee;
  const deliveryMethodLabel = deliveryMethod === 'taxi' ? 'Taxi Delivery' : 'Boda Delivery';

  let discountAmount = 0;
  if (appliedVoucher && subtotal >= appliedVoucher.minSubtotal && appliedVoucher.discountType === 'percent') {
    discountAmount = Math.round((subtotal * appliedVoucher.value) / 100);
  }

  const total = Math.max(0, subtotal - discountAmount + deliveryFee);
  const previewSellerGroups = groupItemsBySellerWhatsApp(cart, whatsappNumber);

  const handleSelectSavedAddress = (addrId: string) => {
    setSelectedAddressId(addrId);
    if (addrId === 'new') {
      setFullName(user?.displayName || '');
      setPhone('');
      setCity(UGANDA_DELIVERY_RATES[0].city);
      setStreet('');
      setLandmark('');
      return;
    }
    const found = savedAddresses.find((a) => a.id === addrId);
    if (found) {
      setFullName(found.fullName);
      setPhone(found.phone);
      setCity(found.city);
      setStreet(found.street);
      setLandmark(found.landmark || '');
    }
  };

  const handleContinueStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2 || phone.trim().length < 7 || street.trim().length < 3) {
      setErrorMsg('Please enter your full name, valid Uganda phone number, and street/delivery location.');
      return;
    }
    setErrorMsg('');
    setStep(2);
  };

  const handleConfirmOrder = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const addressSummary = `${street.trim()}${landmark.trim() ? ` · Near ${landmark.trim()}` : ''}, ${city}`;

      const created = await onPlaceOrder({
        customerName: fullName.trim(),
        customerPhone: phone.trim(),
        deliveryCity: city,
        deliveryMethod,
        addressSummary,
        paymentMethod,
        deliveryFee,
        discountAmount,
        subtotal,
        total,
        saveAddress: Boolean(user && selectedAddressId === 'new' && saveAddress),
        street: street.trim(),
        landmark: landmark.trim(),
      });
      setPlacedOrder(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    const sellerGroups = groupItemsBySellerWhatsApp(placedOrder.items, whatsappNumber);
    const placedDeliveryLabel = placedOrder.deliveryMethod === 'taxi' ? 'Taxi Delivery' : 'Boda Delivery';
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Order on WhatsApp"
          className="bg-white w-full max-w-2xl rounded-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        >
          <div className="bg-[#047857] text-white px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div>
                <h2 className="font-display font-bold text-base sm:text-lg">
                  Order #{placedOrder.orderNumber} Placed!
                </h2>
                <p className="text-xs text-white/90">
                  Final step: Confirm your order directly with the seller on WhatsApp
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close confirmation"
              className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto p-5 space-y-4 text-xs sm:text-sm">
            <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3.5 text-emerald-950 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#047857]" />
                <span>Confirm Order Using the Seller Number on WhatsApp</span>
              </p>
              <p className="text-xs text-emerald-900">
                Click the WhatsApp button below to send your order summary (#{placedOrder.orderNumber}) directly to the seller so they can confirm availability and dispatch your{' '}
                <strong>{placedDeliveryLabel}</strong> ({formatUGX(placedOrder.deliveryFee)}) to{' '}
                <strong>{placedOrder.addressSummary}</strong>.
              </p>
            </div>

            <div className="space-y-3">
              {sellerGroups.map((group) => {
                const msgLines = [
                  `Hello ${group.sellerName}, I would like to confirm my UGASHOPA order #${placedOrder.orderNumber}:`,
                  '',
                  ...group.items.map(
                    (item) =>
                      `• ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ''} x${item.qty} — ${formatUGX(item.price * item.qty)}`,
                  ),
                  '',
                  `Customer: ${placedOrder.customerName} (${placedOrder.customerPhone})`,
                  `Delivery Option: ${placedDeliveryLabel} (${formatUGX(placedOrder.deliveryFee)})`,
                  `Delivery Address: ${placedOrder.addressSummary}`,
                  `Payment: ${placedOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Confirm via Seller WhatsApp'}`,
                  `Order Total: ${formatUGX(placedOrder.total)}`,
                ].join('\n');

                return (
                  <div
                    key={group.key}
                    className="border border-[#EDEDED] rounded-md p-4 bg-[#FAFAFA] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#282828] text-sm">{group.sellerName}</p>
                        <p className="text-xs text-[#75757A] tabular-nums">
                          Seller WhatsApp: <strong className="text-[#282828]">{group.displayPhone}</strong>
                        </p>
                      </div>
                      <span className="font-bold text-[#DC2626] tabular-nums text-sm">
                        {formatUGX(sellerGroups.length === 1 ? placedOrder.total : group.subtotal)}
                      </span>
                    </div>

                    <ul className="space-y-1 text-xs text-[#55555A]">
                      {group.items.map((item, idx) => (
                        <li key={`${item.name}-${idx}`}>
                          • {item.name} {item.variantLabel ? `(${item.variantLabel})` : ''} × {item.qty}
                        </li>
                      ))}
                    </ul>

                    <a
                      href={`https://wa.me/${group.phoneDigits}?text=${encodeURIComponent(msgLines)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full h-11 bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-2 transition-colors shadow-xs"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Confirm Order with {group.sellerName} on WhatsApp</span>
                    </a>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#EDEDED] flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onViewOrders}
                className="flex-1 h-10 border border-[#C7C7CD] hover:border-[#282828] text-[#282828] font-bold text-xs uppercase tracking-wider rounded cursor-pointer"
              >
                View My Orders
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-10 bg-[#282828] hover:bg-black text-white font-bold text-xs uppercase tracking-wider rounded cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Checkout"
        className="bg-[#F1F1F2] w-full max-w-4xl rounded-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Top Bar */}
        <div className="bg-white border-b border-[#EDEDED] px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-[#282828]">
              UGASHOPA Secure Checkout
            </h2>
            <div className="flex items-center gap-2 text-[11px] text-[#75757A] mt-0.5">
              <span className={step === 1 ? 'text-[#DC2626] font-bold' : ''}>1. Boda / Taxi Delivery</span>
              <span>›</span>
              <span className={step === 2 ? 'text-[#DC2626] font-bold' : ''}>2. Confirmation</span>
              <span>›</span>
              <span className={step === 3 ? 'text-[#DC2626] font-bold' : ''}>3. Order &amp; WhatsApp</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="w-8 h-8 rounded-full hover:bg-[#F1F1F2] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 items-start">
          {/* Left Main Steps */}
          <div className="space-y-4">
            {!user && (
              <div className="bg-[#FEF2F2] border border-[#DC2626]/40 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#282828]">
                  Sign in with Google to sync your order history and saved Uganda addresses across devices.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold px-3.5 py-1.5 rounded cursor-pointer whitespace-nowrap"
                >
                  Sign In
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-[#E61601] text-xs px-3.5 py-2.5 rounded">
                {errorMsg}
              </div>
            )}

            {/* Step 1: Delivery Details & Boda / Taxi Selection */}
            {step === 1 && (
              <form onSubmit={handleContinueStep1} className="bg-white rounded-md border border-[#EDEDED] p-4 sm:p-5 space-y-4">
                <h3 className="font-display font-bold text-sm uppercase tracking-wide text-[#282828] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#DC2626]" />
                  <span>1. Customer &amp; Delivery Address</span>
                </h3>

                {savedAddresses.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-[#75757A] block">
                      Saved Addresses
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {savedAddresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => handleSelectSavedAddress(addr.id)}
                          className={`text-left p-3 rounded border text-xs cursor-pointer ${
                            selectedAddressId === addr.id
                              ? 'border-[#DC2626] bg-[#FEF2F2]'
                              : 'border-[#EDEDED] hover:border-[#C7C7CD]'
                          }`}
                        >
                          <p className="font-bold text-[#282828]">{addr.fullName}</p>
                          <p className="text-[#75757A] mt-0.5 truncate">{addr.street}, {addr.city}</p>
                          <p className="text-[#75757A] tabular-nums">{addr.phone}</p>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleSelectSavedAddress('new')}
                        className={`text-left p-3 rounded border text-xs font-semibold cursor-pointer ${
                          selectedAddressId === 'new'
                            ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                            : 'border-dashed border-[#C7C7CD] text-[#75757A]'
                        }`}
                      >
                        + Use a Different Address
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#75757A] block mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Sarah Namono"
                      className="w-full h-10 px-3 text-sm border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#75757A] block mb-1">Mobile / WhatsApp Phone (Uganda)</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. +256 775 803 896"
                      className="w-full h-10 px-3 text-sm border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#75757A] block mb-1">City / District</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-10 px-3 text-sm border border-[#C7C7CD] rounded bg-white focus:outline-none focus:border-[#DC2626]"
                    >
                      {UGANDA_DELIVERY_RATES.map((rate) => (
                        <option key={rate.city} value={rate.city}>
                          {rate.city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#75757A] block mb-1">Street / Estate</label>
                    <input
                      type="text"
                      required
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="e.g. Plot 14 Ntinda Road"
                      className="w-full h-10 px-3 text-sm border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#75757A] block mb-1">
                    Landmark / Delivery Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="e.g. Opposite Capital Shoppers gate"
                    className="w-full h-10 px-3 text-sm border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                  />
                </div>

                {/* Delivery Option Selector: Boda Delivery vs Taxi Delivery */}
                <div className="pt-2 border-t border-[#F1F1F2] space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wide text-[#75757A] block">
                    Choose Delivery Option (Charges Apply)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('boda')}
                      className={`p-3 rounded border text-left cursor-pointer transition-colors ${
                        deliveryMethod === 'boda'
                          ? 'border-[#DC2626] bg-[#FEF2F2]'
                          : 'border-[#EDEDED] hover:border-[#C7C7CD]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[#282828]">
                        <span className="flex items-center gap-1.5">
                          <Bike className="w-4 h-4 text-[#DC2626]" /> Boda Delivery
                        </span>
                        <span className="tabular-nums text-[#DC2626]">
                          {formatUGX(cityRate.bodaFee)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#75757A] mt-1">
                        Fast boda rider dispatch to your location · {cityRate.eta}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('taxi')}
                      className={`p-3 rounded border text-left cursor-pointer transition-colors ${
                        deliveryMethod === 'taxi'
                          ? 'border-[#DC2626] bg-[#FEF2F2]'
                          : 'border-[#EDEDED] hover:border-[#C7C7CD]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[#282828]">
                        <span className="flex items-center gap-1.5">
                          <Car className="w-4 h-4 text-[#DC2626]" /> Taxi Delivery
                        </span>
                        <span className="tabular-nums text-[#DC2626]">
                          {formatUGX(cityRate.taxiFee)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#75757A] mt-1">
                        Sent via Kampala/regional taxi parcel or car delivery · {cityRate.eta}
                      </p>
                    </button>
                  </div>
                </div>

                {user && selectedAddressId === 'new' && (
                  <label className="flex items-center gap-2 text-xs text-[#282828] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAddress}
                      onChange={(e) => setSaveAddress(e.target.checked)}
                      className="accent-[#DC2626]"
                    />
                    <span>Save this address to my Address Book</span>
                  </label>
                )}

                <button
                  type="submit"
                  className="w-full h-11 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs uppercase tracking-wider rounded cursor-pointer"
                >
                  Continue to Confirmation Method
                </button>
              </form>
            )}

            {/* Step 2: Confirmation & Payment Method */}
            {step === 2 && (
              <div className="bg-white rounded-md border border-[#EDEDED] p-4 sm:p-5 space-y-4">
                <h3 className="font-display font-bold text-sm uppercase tracking-wide text-[#282828] flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-[#DC2626]" />
                  <span>2. Order Confirmation &amp; Payment</span>
                </h3>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card_whatsapp')}
                    className={`w-full p-3.5 rounded border text-left cursor-pointer ${
                      paymentMethod === 'card_whatsapp' ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#EDEDED]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-[#16A34A]" />
                      <p className="text-sm font-bold text-[#282828]">Confirm Order on Seller WhatsApp</p>
                    </div>
                    <p className="text-xs text-[#75757A] mt-0.5">
                      Place your order now, then message the seller&apos;s WhatsApp number directly to confirm stock and {deliveryMethodLabel.toLowerCase()} dispatch.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`w-full p-3.5 rounded border text-left cursor-pointer ${
                      paymentMethod === 'cod' ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#EDEDED]'
                    }`}
                  >
                    <p className="text-sm font-bold text-[#282828]">Cash on Delivery + Seller WhatsApp Confirmation</p>
                    <p className="text-xs text-[#75757A] mt-0.5">
                      Confirm your order with the seller on WhatsApp, inspect your items upon {deliveryMethodLabel.toLowerCase()}, and pay cash on arrival.
                    </p>
                  </button>
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="h-11 px-5 border border-[#C7C7CD] text-xs font-bold uppercase rounded cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="flex-1 h-11 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs uppercase tracking-wider rounded cursor-pointer"
                  >
                    Review Order
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Order Review */}
            {step === 3 && (
              <div className="bg-white rounded-md border border-[#EDEDED] p-4 sm:p-5 space-y-4">
                <h3 className="font-display font-bold text-sm uppercase tracking-wide text-[#282828] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                  <span>3. Place Order &amp; Confirm on WhatsApp</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAFAFA] border border-[#EDEDED] rounded p-3">
                  <div>
                    <p className="font-bold text-[#75757A] uppercase">Deliver To</p>
                    <p className="font-bold text-[#282828] mt-1">{fullName}</p>
                    <p className="text-[#55555A]">{street}, {city}</p>
                    <p className="text-[#55555A] tabular-nums">{phone}</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#75757A] uppercase">Delivery &amp; Confirmation</p>
                    <p className="font-semibold text-[#282828] mt-1">
                      {deliveryMethodLabel} ({formatUGX(deliveryFee)})
                    </p>
                    <p className="text-[#55555A] mt-0.5">
                      {paymentMethod === 'cod'
                        ? 'Cash on Delivery + WhatsApp Confirmation'
                        : 'Seller WhatsApp Confirmation'}
                    </p>
                  </div>
                </div>

                {/* Seller WhatsApp Preview */}
                <div className="bg-emerald-50 border border-emerald-200 rounded p-3 text-xs space-y-1.5">
                  <p className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-[#047857]" />
                    <span>Seller WhatsApp Confirmation Number{previewSellerGroups.length > 1 ? 's' : ''}:</span>
                  </p>
                  {previewSellerGroups.map((group) => (
                    <p key={group.key} className="text-emerald-900 tabular-nums">
                      • <strong>{group.sellerName}</strong> — {group.displayPhone}
                    </p>
                  ))}
                  <p className="text-[11px] text-emerald-800">
                    Right after placing your order, you&apos;ll get direct WhatsApp confirmation buttons with your order details ready to send.
                  </p>
                </div>

                <div className="divide-y divide-[#F1F1F2] border border-[#EDEDED] rounded">
                  {cart.map((item) => (
                    <div
                      key={`${item.productId}-${item.variantLabel || 'def'}`}
                      className="flex items-center justify-between gap-3 p-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-cover rounded shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#282828] truncate">{item.name}</p>
                          <p className="text-[#75757A]">Qty: {item.qty}{item.variantLabel ? ` · ${item.variantLabel}` : ''}</p>
                        </div>
                      </div>
                      <span className="font-bold text-[#282828] tabular-nums whitespace-nowrap">
                        {formatUGX(item.price * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="h-11 px-5 border border-[#C7C7CD] text-xs font-bold uppercase rounded cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmOrder}
                    className="flex-1 h-11 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold text-xs uppercase tracking-wider rounded cursor-pointer"
                  >
                    {submitting ? 'Placing Order...' : `Place Order · ${formatUGX(total)}`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Order Summary */}
          <aside className="bg-white rounded-md border border-[#EDEDED] p-4 space-y-3">
            <h3 className="font-display font-bold text-sm uppercase tracking-wide text-[#282828] pb-2 border-b border-[#F1F1F2]">
              Order Summary
            </h3>
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between text-[#75757A]">
                <span>Item&apos;s total ({cart.reduce((s, i) => s + i.qty, 0)})</span>
                <span className="font-semibold text-[#282828] tabular-nums">{formatUGX(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#75757A]">
                <span>{deliveryMethodLabel} ({city})</span>
                <span className="font-semibold text-[#282828] tabular-nums">
                  {formatUGX(deliveryFee)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#047857]">
                  <span>Voucher ({appliedVoucher?.code})</span>
                  <span className="font-semibold tabular-nums">-{formatUGX(discountAmount)}</span>
                </div>
              )}
              <div className="pt-2.5 border-t border-[#EDEDED] flex justify-between text-base font-extrabold text-[#282828]">
                <span>Total</span>
                <span className="tabular-nums text-[#DC2626]">{formatUGX(total)}</span>
              </div>
            </div>
            <div className="pt-2 border-t border-[#F1F1F2] flex items-start gap-2 text-[11px] text-[#75757A]">
              <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
              <span>Boda and Taxi delivery charges apply by city. Confirm directly with the seller on WhatsApp.</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
