import React, { useState } from 'react';
import { HelpCircle, MessageCircle, RotateCcw, Search, ShieldCheck, Truck, X } from 'lucide-react';
import { formatUGX, UGANDA_DELIVERY_RATES, WHATSAPP_NUMBER } from '../data/catalog';
import { formatWhatsAppPhone } from '../lib/storeUtils';
import { Order } from '../types';

interface HelpDrawerProps {
  open: boolean;
  orders: Order[];
  whatsappNumber?: string;
  onClose: () => void;
  onOpenAccountOrders: () => void;
}

export const HelpDrawer: React.FC<HelpDrawerProps> = ({
  open,
  orders,
  whatsappNumber = WHATSAPP_NUMBER,
  onClose,
  onOpenAccountOrders,
}) => {
  const [lookupNum, setLookupNum] = useState('');
  const [foundOrder, setFoundOrder] = useState<Order | null | 'not-found'>(null);

  if (!open) return null;

  const handleTrackLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupNum.trim().replace(/^#/, '').toUpperCase();
    if (!clean) return;
    const match = orders.find((o) => o.orderNumber.toUpperCase() === clean);
    setFoundOrder(match || 'not-found');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
      <div className="flex-1" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Help Center"
        className="w-full max-w-[420px] bg-white h-full flex flex-col shadow-2xl"
      >
        <div className="px-4 py-3.5 border-b border-[#EDEDED] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#DC2626]" />
            <h2 className="font-display font-bold text-base text-[#282828]">UGASHOPA Help Center</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help drawer"
            className="w-8 h-8 rounded-full hover:bg-[#F1F1F2] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Quick Order Lookup */}
          <div className="bg-[#FAFAFA] border border-[#EDEDED] rounded-md p-3.5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#282828]">
              Track an Order by Number
            </h3>
            <form onSubmit={handleTrackLookup} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#75757A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupNum}
                  onChange={(e) => setLookupNum(e.target.value)}
                  placeholder="e.g. DF-1042"
                  className="w-full h-9 pl-8 pr-2 text-xs border border-[#C7C7CD] rounded bg-white focus:outline-none focus:border-[#DC2626]"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 bg-[#DC2626] text-white text-xs font-bold rounded cursor-pointer"
              >
                Track
              </button>
            </form>

            {foundOrder === 'not-found' && (
              <p className="text-xs text-[#E61601]">
                No matching order found in your current session. Sign in or message us on WhatsApp for assistance.
              </p>
            )}
            {foundOrder && foundOrder !== 'not-found' && (
              <div className="bg-white border border-[#EDEDED] rounded p-3 text-xs space-y-1">
                <p className="font-bold text-[#282828]">
                  #{foundOrder.orderNumber} — <span className="text-[#DC2626] uppercase">{foundOrder.status}</span>
                </p>
                <p className="text-[#75757A]">{foundOrder.addressSummary}</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccountOrders();
                  }}
                  className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                >
                  View Full Tracking Timeline →
                </button>
              </div>
            )}
          </div>

          {/* Delivery Zones Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#282828] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#DC2626]" />
              <span>Uganda Delivery Fees &amp; ETAs</span>
            </h3>
            <div className="border border-[#EDEDED] rounded overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAFAFA] text-[#75757A]">
                  <tr>
                    <th className="px-2.5 py-2 font-semibold">City</th>
                    <th className="px-2.5 py-2 font-semibold">Boda</th>
                    <th className="px-2.5 py-2 font-semibold">Taxi</th>
                    <th className="px-2.5 py-2 font-semibold">ETA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F1F2] tabular-nums">
                  {UGANDA_DELIVERY_RATES.map((rate) => (
                    <tr key={rate.city}>
                      <td className="px-2.5 py-2 font-medium text-[#282828]">{rate.city}</td>
                      <td className="px-2.5 py-2 text-[#55555A]">{formatUGX(rate.bodaFee)}</td>
                      <td className="px-2.5 py-2 text-[#55555A]">{formatUGX(rate.taxiFee)}</td>
                      <td className="px-2.5 py-2 text-[#55555A]">{rate.eta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Guarantees */}
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5 p-3 border border-[#EDEDED] rounded">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#282828]">Cash on Delivery &amp; WhatsApp Confirmation</p>
                <p className="text-[#75757A] mt-0.5">
                  Place your order online and confirm directly with the seller on WhatsApp using their number.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 border border-[#EDEDED] rounded">
              <RotateCcw className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#282828]">7-Day Hassle-Free Returns</p>
                <p className="text-[#75757A] mt-0.5">
                  Exchange or return unused items in original condition within 7 days.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#EDEDED]">
          <a
            href={`https://wa.me/${formatWhatsAppPhone(whatsappNumber)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-10 bg-[#282828] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat With Support on WhatsApp</span>
          </a>
        </div>
      </aside>
    </div>
  );
};
