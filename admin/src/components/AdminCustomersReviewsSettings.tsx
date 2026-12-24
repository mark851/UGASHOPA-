import React, { useMemo, useState } from 'react';
import { MessageCircle, Save, Star, Trash2, Users } from 'lucide-react';
import { formatUGX } from '../lib/catalog';
import { Order, Product, ProductReview, StoreSettings } from '../types';

interface AdminCustomersSectionProps {
  orders: Order[];
}

export const AdminCustomersSection: React.FC<AdminCustomersSectionProps> = ({ orders }) => {
  const customers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string; city: string; orderCount: number; totalSpent: number; lastOrderMs: number }
    >();
    orders.forEach((o) => {
      const key = o.customerPhone || o.ownerId || o.customerName;
      const existing = map.get(key);
      const validTotal = o.status === 'cancelled' ? 0 : o.total;
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpent += validTotal;
        existing.lastOrderMs = Math.max(existing.lastOrderMs, o.createdAtMs);
      } else {
        map.set(key, {
          name: o.customerName,
          phone: o.customerPhone,
          city: o.deliveryCity,
          orderCount: 1,
          totalSpent: validTotal,
          lastOrderMs: o.createdAtMs,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900">Customers Directory</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Customer order volume, lifetime spend (UGX), and primary Uganda delivery hubs.
        </p>
      </div>

      {customers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-xs text-slate-500">
          <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p>No customer orders yet. Buyer profiles will populate automatically as orders arrive.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">City</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Orders</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total Spend</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {customers.map((c) => (
                  <tr key={`${c.name}-${c.phone}`} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{c.name}</p>
                      <p className="text-[11px] text-slate-500">{c.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.city}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">{c.orderCount}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">{formatUGX(c.totalSpent)}</td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={`https://wa.me/${c.phone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

interface AdminReviewsSectionProps {
  reviews: ProductReview[];
  products: Product[];
  onDeleteReview: (reviewId: string) => Promise<void>;
}

export const AdminReviewsSection: React.FC<AdminReviewsSectionProps> = ({
  reviews,
  products,
  onDeleteReview,
}) => {
  const [ratingFilter, setRatingFilter] = useState<number>(0);
  const filtered = reviews.filter((r) => (ratingFilter === 0 ? true : r.rating === ratingFilter));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Review Moderation</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor customer ratings and remove spam or off-topic reviews.
          </p>
        </div>
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(Number(e.target.value))}
          className="h-9 px-3 text-xs border border-slate-200 rounded bg-white"
        >
          <option value={0}>All Ratings</option>
          <option value={5}>5 Stars</option>
          <option value={4}>4 Stars</option>
          <option value={3}>3 Stars</option>
          <option value={2}>2 Stars</option>
          <option value={1}>1 Star</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100">
        {filtered.map((rev) => {
          const product = products.find((p) => p.id === rev.productId);
          const isCloud = !rev.id.startsWith('seed-');
          return (
            <div key={rev.id} className="p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <div className="flex items-center gap-0.5 text-[#DC2626]">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${s <= rev.rating ? 'fill-[#DC2626]' : 'text-slate-200'}`}
                      />
                    ))}
                  </div>
                  <span className="font-semibold text-slate-900">{rev.title}</span>
                </div>
                <p className="text-xs text-slate-600">{rev.comment}</p>
                <p className="text-[11px] text-slate-500">
                  By {rev.authorName} · Product: {product?.name || `#${rev.productId}`} ·{' '}
                  {new Date(rev.createdAtMs).toLocaleDateString('en-UG')}
                </p>
              </div>
              {isCloud && (
                <button
                  type="button"
                  onClick={() => onDeleteReview(rev.id)}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded cursor-pointer shrink-0"
                  aria-label="Delete review"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface AdminSettingsSectionProps {
  settings: StoreSettings;
  onSaveSettings: (next: StoreSettings) => Promise<void | { ok: boolean; error?: string }>;
}

export const AdminSettingsSection: React.FC<AdminSettingsSectionProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (!dirty) {
      setForm(settings);
    }
  }, [settings, dirty]);

  const updateField = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setStatusMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const result = await onSaveSettings(form);
      if (result && result.ok === false) {
        setStatusMsg({ type: 'error', text: result.error || 'Could not save settings to server.' });
      } else {
        setDirty(false);
        setStatusMsg({ type: 'ok', text: 'Settings saved and live on the main website.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900">Storefront Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Control the top announcement banner and default WhatsApp order line.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-md p-5 space-y-4 text-xs">
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Top Announcement Banner Text</label>
          <input
            type="text"
            required
            value={form.announcementText}
            onChange={(e) => updateField('announcementText', e.target.value)}
            className="w-full h-9 px-3 border border-slate-200 rounded"
          />
        </div>

        <div>
          <label className="font-semibold text-slate-700 block mb-1">Default WhatsApp Order Number</label>
          <input
            type="text"
            required
            value={form.whatsappNumber}
            onChange={(e) => updateField('whatsappNumber', e.target.value)}
            className="w-full h-9 px-3 border border-slate-200 rounded tabular-nums"
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={form.storeOpen}
            onChange={(e) => updateField('storeOpen', e.target.checked)}
            className="accent-[#DC2626]"
          />
          <span className="font-medium text-slate-800">
            Storefront Open for Checkout (uncheck to show temporary dispatch pause notice)
          </span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={true}
            disabled
            className="accent-[#DC2626]"
          />
          <span className="font-medium text-slate-800">
            Require Admin Approval Before Client Seller Listings Appear Live (Always Enforced)
          </span>
        </label>

        {statusMsg && (
          <p
            className={`text-xs font-medium px-3 py-2 rounded border ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {statusMsg.text}
          </p>
        )}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            {dirty ? 'You have unsaved changes' : 'All changes saved'}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold rounded cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
