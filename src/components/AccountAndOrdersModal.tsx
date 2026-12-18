import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Copy,
  Heart,
  LogIn,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  ShoppingCart,
  Ticket,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { formatUGX, UGANDA_DELIVERY_RATES, VOUCHERS, WHATSAPP_NUMBER } from '../data/catalog';
import { groupItemsBySellerWhatsApp } from '../lib/storeUtils';
import { AccountTab, Order, OrderStatus, Product, PromoVoucher, UserAddress } from '../types';

interface AccountAndOrdersModalProps {
  open: boolean;
  activeTab: AccountTab;
  onChangeTab: (tab: AccountTab) => void;
  user: User | null;
  orders: Order[];
  wishlistProducts: Product[];
  addresses: UserAddress[];
  vouchers?: PromoVoucher[];
  whatsappNumber?: string;
  onClose: () => void;
  onSignIn: () => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onAddAddress: (addr: Omit<UserAddress, 'id' | 'ownerId'>) => Promise<void>;
  onDeleteAddress: (addrId: string) => Promise<void>;
  onApplyVoucherFromHub: (code: string) => void;
}

const TRACKING_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'placed', label: 'Order Placed' },
  { status: 'confirmed', label: 'Confirmed & Packed' },
  { status: 'shipped', label: 'Out for Delivery' },
  { status: 'delivered', label: 'Delivered' },
];

export const AccountAndOrdersModal: React.FC<AccountAndOrdersModalProps> = ({
  open,
  activeTab,
  onChangeTab,
  user,
  orders,
  wishlistProducts,
  addresses,
  vouchers = VOUCHERS,
  whatsappNumber = WHATSAPP_NUMBER,
  onClose,
  onSignIn,
  onAddToCart,
  onToggleWishlist,
  onCancelOrder,
  onAddAddress,
  onDeleteAddress,
  onApplyVoucherFromHub,
}) => {
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(UGANDA_DELIVERY_RATES[0].city);
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  if (!open) return null;

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !street.trim()) return;
    await onAddAddress({
      fullName: fullName.trim(),
      phone: phone.trim(),
      city,
      street: street.trim(),
      landmark: landmark.trim(),
      isDefault: addresses.length === 0,
    });
    setFullName('');
    setPhone('');
    setStreet('');
    setLandmark('');
    setShowAddressForm(false);
  };

  const getStepIndex = (status: OrderStatus) => {
    if (status === 'cancelled') return -1;
    return TRACKING_STEPS.findIndex((s) => s.status === status);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="My UGASHOPA Account"
        className="bg-[#F1F1F2] w-full max-w-4xl rounded-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="bg-white border-b border-[#EDEDED] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-[#282828]">
              {user ? `Welcome, ${user.displayName || 'Customer'}` : 'My UGASHOPA Account'}
            </h2>
            {user?.email && <p className="text-xs text-[#75757A]">{user.email}</p>}
          </div>
          <div className="flex items-center gap-2">
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold px-3.5 py-2 rounded cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="w-8 h-8 rounded-full hover:bg-[#F1F1F2] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white border-b border-[#EDEDED] px-4 flex gap-1 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'orders' as const, label: 'Orders & Tracking', icon: Package, count: orders.length },
            { id: 'wishlist' as const, label: 'Saved Items', icon: Heart, count: wishlistProducts.length },
            { id: 'addresses' as const, label: 'Address Book', icon: MapPin, count: addresses.length },
            { id: 'vouchers' as const, label: 'Vouchers', icon: Ticket, count: vouchers.length },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#DC2626] text-[#DC2626]'
                    : 'border-transparent text-[#75757A] hover:text-[#282828]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="text-[11px] opacity-75 tabular-nums">({tab.count})</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* ORDERS & LIVE TRACKING */}
          {activeTab === 'orders' && (
            <div className="space-y-3">
              {orders.length === 0 ? (
                <div className="bg-white rounded-md border border-[#EDEDED] p-8 text-center">
                  <Package className="w-10 h-10 text-[#DC2626] mx-auto mb-2" />
                  <p className="font-display font-bold text-base text-[#282828]">No orders yet</p>
                  <p className="text-xs text-[#75757A] mt-1">
                    {user
                      ? 'Once you place an order, you can track its live Uganda delivery stages right here.'
                      : 'Place an order or sign in to view your synced order history and live tracking.'}
                  </p>
                </div>
              ) : (
                orders.map((order) => {
                  const stepIdx = getStepIndex(order.status);
                  return (
                    <article
                      key={order.id}
                      className="bg-white rounded-md border border-[#EDEDED] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F1F1F2]">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-sm text-[#282828] tabular-nums">
                              Order #{order.orderNumber}
                            </span>
                            <span
                              className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                                order.status === 'delivered'
                                  ? 'bg-emerald-50 text-[#047857]'
                                  : order.status === 'cancelled'
                                    ? 'bg-red-50 text-[#E61601]'
                                    : 'bg-red-50 text-[#DC2626]'
                              }`}
                            >
                              {order.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#75757A] mt-0.5">
                            Placed on {new Date(order.createdAtMs).toLocaleString('en-UG')} · {order.deliveryCity}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-extrabold text-[#282828] tabular-nums">
                            {formatUGX(order.total)}
                          </p>
                          <p className="text-[11px] text-[#75757A]">
                            {order.paymentMethod === 'cod'
                              ? 'Cash on Delivery + WhatsApp'
                              : 'WhatsApp Seller Confirmation'}
                          </p>
                        </div>
                      </div>

                      {/* 4-Step Live Tracking Timeline */}
                      {order.status !== 'cancelled' && (
                        <div className="py-2">
                          <div className="grid grid-cols-4 gap-2">
                            {TRACKING_STEPS.map((stage, idx) => {
                              const done = idx <= stepIdx;
                              return (
                                <div key={stage.status} className="text-center">
                                  <div className="flex items-center justify-center mb-1.5">
                                    <span
                                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                                        done
                                          ? 'bg-[#047857] text-white'
                                          : 'bg-[#EDEDED] text-[#75757A]'
                                      }`}
                                    >
                                      {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                                    </span>
                                  </div>
                                  <p
                                    className={`text-[11px] leading-tight ${
                                      done ? 'font-bold text-[#282828]' : 'text-[#75757A]'
                                    }`}
                                  >
                                    {stage.label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Items List */}
                      <div className="space-y-2">
                        {order.items.map((item, idx) => (
                          <div key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 object-cover rounded shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded bg-[#F1F1F2] text-[#75757A] flex items-center justify-center shrink-0">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-medium text-[#282828] truncate">{item.name}</p>
                                <p className="text-[#75757A]">
                                  Qty {item.qty}{item.variantLabel ? ` · ${item.variantLabel}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="font-semibold text-[#282828] tabular-nums whitespace-nowrap">
                              {formatUGX(item.price * item.qty)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2.5 border-t border-[#F1F1F2] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#75757A] flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-[#DC2626]" />
                          <span>
                            <strong className="text-[#282828]">
                              {order.deliveryMethod === 'taxi' ? 'Taxi Delivery' : 'Boda Delivery'}
                            </strong>
                            {' · '}
                            {order.addressSummary}
                          </span>
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                          {groupItemsBySellerWhatsApp(order.items, whatsappNumber).map((group) => (
                            <a
                              key={group.key}
                              href={`https://wa.me/${group.phoneDigits}?text=${encodeURIComponent(
                                `Hello ${group.sellerName}, I'd like to confirm UGASHOPA Order #${order.orderNumber} (${group.items
                                  .map((i) => `${i.name} x${i.qty}`)
                                  .join(', ')}) via ${order.deliveryMethod === 'taxi' ? 'Taxi Delivery' : 'Boda Delivery'} — Total ${formatUGX(order.total)}. Deliver to: ${order.addressSummary}.`,
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 bg-[#16A34A] hover:bg-[#15803D] text-white px-2.5 py-1 rounded text-[11px] font-bold"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Confirm with {group.sellerName} ({group.displayPhone})</span>
                            </a>
                          ))}

                          {order.status === 'placed' && (
                            <button
                              type="button"
                              onClick={() => onCancelOrder(order.id)}
                              className="text-[#E61601] font-semibold hover:underline cursor-pointer"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* SAVED ITEMS / WISHLIST */}
          {activeTab === 'wishlist' && (
            <div className="space-y-3">
              {wishlistProducts.length === 0 ? (
                <div className="bg-white rounded-md border border-[#EDEDED] p-8 text-center">
                  <Heart className="w-10 h-10 text-[#DC2626] mx-auto mb-2" />
                  <p className="font-display font-bold text-base text-[#282828]">No saved items yet</p>
                  <p className="text-xs text-[#75757A] mt-1">
                    Tap the heart icon on any bead pack or handbag to save it for later.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {wishlistProducts.map((product) => (
                    <div
                      key={product.id}
                      className="bg-white rounded-md border border-[#EDEDED] p-3 flex gap-3 items-center"
                    >
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 object-cover rounded shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded bg-[#F1F1F2] text-[#75757A] flex items-center justify-center shrink-0">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-medium text-[#282828] line-clamp-2">{product.name}</h4>
                        <p className="text-sm font-bold text-[#282828] tabular-nums mt-1">
                          {formatUGX(product.price)}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAddToCart(product)}
                            className="inline-flex items-center gap-1 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold px-3 py-1.5 rounded cursor-pointer"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>Add to Cart</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleWishlist(product.id)}
                            className="text-xs text-[#E61601] hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ADDRESS BOOK */}
          {activeTab === 'addresses' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#282828]">Saved Delivery Addresses</h3>
                {user && (
                  <button
                    type="button"
                    onClick={() => setShowAddressForm((v) => !v)}
                    className="inline-flex items-center gap-1 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold px-3 py-1.5 rounded cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Address</span>
                  </button>
                )}
              </div>

              {!user ? (
                <div className="bg-white rounded-md border border-[#EDEDED] p-8 text-center">
                  <MapPin className="w-10 h-10 text-[#DC2626] mx-auto mb-2" />
                  <p className="font-display font-bold text-base text-[#282828]">Sign in to manage addresses</p>
                  <p className="text-xs text-[#75757A] mt-1 mb-4">
                    Save Kampala, Entebbe, Wakiso, or upcountry delivery details for one-tap checkout.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold px-5 py-2.5 rounded cursor-pointer"
                  >
                    Sign In with Google
                  </button>
                </div>
              ) : (
                <>
                  {showAddressForm && (
                    <form onSubmit={handleSaveAddress} className="bg-white rounded-md border border-[#EDEDED] p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Full Name"
                          className="h-9 px-3 text-xs border border-[#C7C7CD] rounded"
                        />
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="Phone (+256...)"
                          className="h-9 px-3 text-xs border border-[#C7C7CD] rounded"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="h-9 px-3 text-xs border border-[#C7C7CD] rounded bg-white"
                        >
                          {UGANDA_DELIVERY_RATES.map((r) => (
                            <option key={r.city} value={r.city}>{r.city}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={street}
                          onChange={(e) => setStreet(e.target.value)}
                          placeholder="Street / Estate"
                          className="h-9 px-3 text-xs border border-[#C7C7CD] rounded"
                        />
                      </div>
                      <input
                        type="text"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="Landmark (Optional)"
                        className="w-full h-9 px-3 text-xs border border-[#C7C7CD] rounded"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddressForm(false)}
                          className="px-4 py-1.5 border border-[#C7C7CD] text-xs font-bold rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 bg-[#DC2626] text-white text-xs font-bold rounded cursor-pointer"
                        >
                          Save Address
                        </button>
                      </div>
                    </form>
                  )}

                  {addresses.length === 0 ? (
                    <div className="bg-white rounded-md border border-[#EDEDED] p-6 text-center text-xs text-[#75757A]">
                      No saved addresses yet. Add one above or during checkout.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {addresses.map((addr) => (
                        <div key={addr.id} className="bg-white rounded-md border border-[#EDEDED] p-3.5 flex justify-between gap-2">
                          <div className="text-xs space-y-0.5">
                            <p className="font-bold text-[#282828]">{addr.fullName}</p>
                            <p className="text-[#55555A]">{addr.street}, {addr.city}</p>
                            {addr.landmark && <p className="text-[#75757A]">{addr.landmark}</p>}
                            <p className="text-[#75757A] tabular-nums">{addr.phone}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteAddress(addr.id)}
                            aria-label="Delete address"
                            className="text-[#E61601] hover:bg-red-50 p-1.5 rounded self-start cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* VOUCHERS HUB */}
          {activeTab === 'vouchers' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {vouchers.map((voucher) => (
                <div
                  key={voucher.code}
                  className="bg-white rounded-md border border-[#EDEDED] p-4 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-[#DC2626] bg-[#FEF2F2] px-2 py-0.5 rounded">
                        {voucher.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(voucher.code);
                          setCopiedCode(voucher.code);
                          window.setTimeout(() => setCopiedCode(''), 1800);
                        }}
                        className="text-xs text-[#75757A] hover:text-[#282828] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedCode === voucher.code ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <h4 className="font-display font-bold text-sm text-[#282828] mt-2">{voucher.title}</h4>
                    <p className="text-xs text-[#75757A] mt-1 leading-relaxed">{voucher.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onApplyVoucherFromHub(voucher.code)}
                    className="w-full py-2 bg-[#282828] hover:bg-black text-white text-xs font-bold uppercase rounded cursor-pointer"
                  >
                    Apply to Cart
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
