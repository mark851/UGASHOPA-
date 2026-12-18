import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Package,
  ShoppingBag,
  Star,
  TrendingUp,
} from 'lucide-react';
import { formatUGX } from '../data/catalog';
import { Order, Product, ProductReview } from '../types';

interface AdminOverviewSectionProps {
  orders: Order[];
  products: Product[];
  reviews: ProductReview[];
  onNavigateTab: (tab: 'orders' | 'products' | 'reviews') => void;
  onQuickRestock: (productId: string, addQty: number) => void;
  onExportOrdersCsv: () => void;
}

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  orders,
  products,
  reviews,
  onNavigateTab,
  onQuickRestock,
  onExportOrdersCsv,
}) => {
  const validOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
  const activeOrdersCount = orders.filter((o) => o.status === 'placed' || o.status === 'confirmed' || o.status === 'shipped').length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
  const lowStockProducts = products.filter((p) => p.stock <= 8);
  const flashSaleCount = products.filter((p) => p.isFlashSale).length;

  const statusBreakdown = [
    { label: 'Placed', count: orders.filter((o) => o.status === 'placed').length, tone: 'bg-red-500' },
    { label: 'Confirmed', count: orders.filter((o) => o.status === 'confirmed').length, tone: 'bg-blue-600' },
    { label: 'Shipped', count: orders.filter((o) => o.status === 'shipped').length, tone: 'bg-indigo-600' },
    { label: 'Delivered', count: deliveredCount, tone: 'bg-emerald-600' },
    { label: 'Cancelled', count: orders.filter((o) => o.status === 'cancelled').length, tone: 'bg-rose-600' },
  ];

  const maxStatusCount = Math.max(1, ...statusBreakdown.map((s) => s.count));

  return (
    <div className="space-y-6">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Store Performance</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live marketplace metrics across orders, inventory, and customer feedback.
          </p>
        </div>
        <button
          type="button"
          onClick={onExportOrdersCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Orders CSV</span>
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Gross Revenue</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {formatUGX(totalRevenue)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            Avg order: {formatUGX(avgOrderValue)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Orders</span>
            <Package className="w-4 h-4 text-[#DC2626]" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {activeOrdersCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {deliveredCount} completed · {orders.length} total
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Catalog &amp; Flash Deals</span>
            <ShoppingBag className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {products.length} SKUs
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {flashSaleCount} active on Flash Sales
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Customer Reviews</span>
            <Star className="w-4 h-4 text-red-500" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {reviews.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {lowStockProducts.length} low-stock alerts
          </p>
        </div>
      </div>

      {/* Middle Split: Order Pipeline & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Order Pipeline */}
        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-slate-900">Fulfillment Pipeline</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-semibold text-[#DC2626] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Manage Orders</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {statusBreakdown.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{item.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${item.tone} rounded-full transition-all`}
                    style={{ width: `${Math.round((item.count / maxStatusCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <span>Low Stock Alerts (≤ 8 units)</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="text-xs font-semibold text-[#DC2626] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>All Inventory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-1.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <span>All products have healthy stock levels.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockProducts.slice(0, 5).map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={p.image}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded object-cover shrink-0 bg-slate-100"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{p.name}</p>
                      <p className="text-red-700 font-medium tabular-nums">{p.stock} remaining</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickRestock(p.id, 10)}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold rounded cursor-pointer whitespace-nowrap"
                  >
                    +10 Stock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display font-bold text-sm text-slate-900">Recent Orders</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
          >
            View All
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No orders recorded yet. Orders placed on the storefront appear here in real time.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Order #</th>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">City</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {orders.slice(0, 6).map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
                      #{order.orderNumber}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{order.customerName}</td>
                    <td className="px-4 py-2.5 text-slate-500">{order.deliveryCity}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                          order.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-700'
                            : order.status === 'cancelled'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-red-50 text-red-800'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                      {formatUGX(order.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
