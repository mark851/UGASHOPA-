import React, { useState } from 'react';
import { Download, MessageCircle, Search, Truck } from 'lucide-react';
import { formatUGX } from '../data/catalog';
import { Order, OrderStatus } from '../types';

interface AdminOrdersSectionProps {
  orders: Order[];
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onExportCsv: () => void;
}

const STATUS_TABS: { id: 'all' | OrderStatus; label: string }[] = [
  { id: 'all', label: 'All Orders' },
  { id: 'placed', label: 'Placed' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'shipped', label: 'Out for Delivery' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
];

export const AdminOrdersSection: React.FC<AdminOrdersSectionProps> = ({
  orders,
  onUpdateStatus,
  onExportCsv,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.deliveryCity}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const selectedOrder = filtered.find((o) => o.id === selectedOrderId) || filtered[0] || null;

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await onUpdateStatus(orderId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Orders &amp; Fulfillment</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track incoming orders, advance delivery status, and message buyers on WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filters Row */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {STATUS_TABS.map((tab) => {
            const count =
              tab.id === 'all' ? orders.length : orders.filter((o) => o.status === tab.id).length;
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label} <span className="opacity-75 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search #, customer, phone, city..."
            className="w-full h-9 pl-8 pr-3 text-xs border border-slate-200 rounded focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {/* Split View: Table + Order Detail Inspector */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-xs text-slate-500">
          No orders match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 items-start">
          {/* Table */}
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Order</th>
                    <th className="px-3.5 py-2.5 font-semibold">Customer</th>
                    <th className="px-3.5 py-2.5 font-semibold">City / Method</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filtered.map((order) => {
                    const isSelected = selectedOrder?.id === order.id;
                    return (
                      <tr
                        key={order.id}
                        onClick={() => setSelectedOrderId(order.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-red-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-3.5 py-3">
                          <p className="font-mono font-bold text-slate-900">#{order.orderNumber}</p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(order.createdAtMs).toLocaleDateString('en-UG')}
                          </p>
                        </td>
                        <td className="px-3.5 py-3">
                          <p className="font-semibold text-slate-900">{order.customerName}</p>
                          <p className="text-[11px] text-slate-500">{order.customerPhone}</p>
                        </td>
                        <td className="px-3.5 py-3">
                          <p className="text-slate-700">{order.deliveryCity}</p>
                          <p className="text-[11px] text-slate-500">
                            {order.deliveryMethod === 'taxi' ? 'Taxi Delivery' : 'Boda Delivery'}
                          </p>
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                              order.status === 'delivered'
                                ? 'bg-emerald-50 text-emerald-700'
                                : order.status === 'cancelled'
                                  ? 'bg-rose-50 text-rose-700'
                                  : order.status === 'shipped'
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'bg-red-50 text-red-800'
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right font-bold text-slate-900">
                          {formatUGX(order.total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Inspector */}
          {selectedOrder && (
            <aside className="bg-white border border-slate-200 rounded-md p-4 space-y-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 tabular-nums">
                    Order #{selectedOrder.orderNumber}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {new Date(selectedOrder.createdAtMs).toLocaleString('en-UG')}
                  </p>
                </div>
                <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                  {selectedOrder.status}
                </span>
              </div>

              <div className="text-xs space-y-1.5">
                <p className="font-bold text-slate-500 uppercase text-[11px]">Customer &amp; Delivery</p>
                <p className="font-semibold text-slate-900">{selectedOrder.customerName}</p>
                <p className="text-slate-600 tabular-nums">{selectedOrder.customerPhone}</p>
                <p className="text-slate-600 flex items-start gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800">
                      {selectedOrder.deliveryMethod === 'taxi' ? 'Taxi Delivery' : 'Boda Delivery'}
                    </strong>
                    {' · '}
                    {selectedOrder.addressSummary}
                  </span>
                </p>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="font-bold text-slate-500 uppercase text-[11px]">Items</p>
                {selectedOrder.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Qty {item.qty} · {item.variantLabel}
                      </p>
                    </div>
                    <span className="font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatUGX(item.price * item.qty)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-1 text-xs tabular-nums">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>{formatUGX(selectedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>
                    {selectedOrder.deliveryMethod === 'taxi' ? 'Taxi Delivery' : 'Boda Delivery'} ({selectedOrder.deliveryCity})
                  </span>
                  <span>{formatUGX(selectedOrder.deliveryFee)}</span>
                </div>
                {selectedOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatUGX(selectedOrder.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1">
                  <span>Total</span>
                  <span>{formatUGX(selectedOrder.total)}</span>
                </div>
              </div>

              {/* Fulfillment Actions */}
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <p className="font-bold text-slate-500 uppercase text-[11px]">Update Order Status</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['confirmed', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={updatingId === selectedOrder.id || selectedOrder.status === st}
                      onClick={() => handleStatusChange(selectedOrder.id, st)}
                      className={`py-2 px-2.5 rounded text-xs font-semibold capitalize cursor-pointer border transition-colors ${
                        selectedOrder.status === st
                          ? 'bg-slate-900 text-white border-slate-900'
                          : st === 'cancelled'
                            ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      } disabled:opacity-50`}
                    >
                      {st === 'shipped' ? 'Out for Delivery' : st}
                    </button>
                  ))}
                </div>

                <a
                  href={`https://wa.me/${selectedOrder.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                    `Hello ${selectedOrder.customerName}, your UGASHOPA Order #${selectedOrder.orderNumber} is currently "${selectedOrder.status}".`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-9 mt-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Message Customer on WhatsApp</span>
                </a>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
