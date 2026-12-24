import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Image as ImageIcon,
  MessageCircle,
  PauseCircle,
  Phone,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { categoryUsesAudience, formatUGX } from '../lib/catalog';
import { compressImageFile } from '../lib/imageUtils';
import { SellerListing, SellerListingStatus } from '../types';

interface AdminSellerListingsSectionProps {
  listings: SellerListing[];
  onUpdateStatus: (
    listingId: string,
    status: SellerListingStatus,
    reviewNote?: string,
  ) => Promise<void>;
  onBulkApprovePending: () => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
  onUpdateListingImage: (listingId: string, image: string) => Promise<void>;
}

const REJECT_PRESETS = [
  'Photos are blurry or too dark — please upload clearer product photos.',
  'Price or stock details look incomplete — please double-check and resubmit.',
  'Description needs exact sizing, material, or condition details.',
  'Item does not match UGASHOPA store categories.',
];

export const AdminSellerListingsSection: React.FC<AdminSellerListingsSectionProps> = ({
  listings,
  onUpdateStatus,
  onBulkApprovePending,
  onDeleteListing,
  onUpdateListingImage,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | SellerListingStatus>('all');
  const [search, setSearch] = useState('');
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null);
  const [inspectItem, setInspectItem] = useState<SellerListing | null>(null);
  const [inspectPhotoIdx, setInspectPhotoIdx] = useState(0);
  const [reviewNoteDraft, setReviewNoteDraft] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [modalBusy, setModalBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const rejectTextareaRef = useRef<HTMLTextAreaElement>(null);

  const pendingCount = useMemo(
    () => listings.filter((l) => l.status === 'pending').length,
    [listings],
  );

  const handleSellerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTargetId) return;
    const compressed = await compressImageFile(file, 720, 0.76);
    await onUpdateListingImage(uploadTargetId, compressed);
    setUploadTargetId(null);
    e.target.value = '';
  };

  const openInspectModal = (item: SellerListing, focusReject = false) => {
    setInspectItem(item);
    setInspectPhotoIdx(0);
    setReviewNoteDraft(item.reviewNote || '');
    setRejectError('');
    if (focusReject) {
      window.setTimeout(() => {
        rejectTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        rejectTextareaRef.current?.focus();
      }, 80);
    }
  };

  const handleBulkApprove = async () => {
    setBulkBusy(true);
    try {
      await onBulkApprovePending();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleModalStatus = async (status: SellerListingStatus) => {
    if (!inspectItem) return;
    if (status === 'rejected' && !reviewNoteDraft.trim()) {
      setRejectError('Please pick a preset or enter a short reason so the seller knows what to fix.');
      rejectTextareaRef.current?.focus();
      return;
    }
    setRejectError('');
    setModalBusy(true);
    try {
      await onUpdateStatus(
        inspectItem.id,
        status,
        status === 'rejected' ? reviewNoteDraft.trim() : undefined,
      );
      setInspectItem(null);
    } finally {
      setModalBusy(false);
    }
  };

  const filtered = listings.filter((l) => {
    if (statusFilter !== 'all' && l.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return `${l.name} ${l.sellerName} ${l.category} ${l.city} ${l.sellerPhone || ''}`
        .toLowerCase()
        .includes(q);
    }
    return true;
  });

  const inspectGallery = inspectItem
    ? Array.from(new Set([inspectItem.image, ...(inspectItem.images || [])].filter(Boolean)))
    : [];
  const activeInspectPhoto =
    inspectGallery[Math.min(inspectPhotoIdx, Math.max(0, inspectGallery.length - 1))] || '';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Client Seller Listings &amp; Approval Queue
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            All user-submitted products remain Under Review until approved here. Inspect photos, pricing, and seller info before publishing live.
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search seller, phone or product..."
            className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded w-64 focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {/* Pending Review Queue Banner */}
      {pendingCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>{pendingCount}</strong> seller product{pendingCount === 1 ? ' is' : 's are'}{' '}
              currently <strong>Under Review</strong> and hidden from shoppers until approved.
            </span>
          </div>
          <div className="flex items-center gap-2">
            {statusFilter !== 'pending' && (
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className="px-3 py-1.5 bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-semibold rounded cursor-pointer"
              >
                Show Pending ({pendingCount})
              </button>
            )}
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkApprove}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded cursor-pointer"
            >
              {bulkBusy ? 'Approving...' : `Approve All Pending (${pendingCount})`}
            </button>
          </div>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-md border border-slate-200">
        {([
          { id: 'all', label: 'All' },
          { id: 'pending', label: 'Under Review' },
          { id: 'approved', label: 'Live' },
          { id: 'paused', label: 'Paused' },
          { id: 'rejected', label: 'Rejected' },
        ] as const).map((tab) => {
          const count =
            tab.id === 'all' ? listings.length : listings.filter((l) => l.status === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-[#DC2626] text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-xs text-slate-500">
          <Store className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p>No client seller listings match this filter yet.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleSellerImageUpload}
            className="hidden"
          />
          {filtered.map((item) => {
            const photoCount = Math.max(1, item.images?.length || 1);
            return (
              <div
                key={item.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="relative shrink-0">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded object-cover bg-slate-100 border border-slate-200"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}
                    {photoCount > 1 && (
                      <span className="absolute -bottom-1 -right-1 bg-slate-900 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                        {photoCount} photos
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {item.status === 'approved' && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Live
                        </span>
                      )}
                      {item.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                          <Clock className="w-3.5 h-3.5" /> Under Review
                        </span>
                      )}
                      {item.status === 'paused' && (
                        <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                          <PauseCircle className="w-3.5 h-3.5" /> Paused
                        </span>
                      )}
                      {item.status === 'rejected' && (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> Rejected
                        </span>
                      )}
                      <span className="text-slate-400">·</span>
                      <span className="font-medium text-slate-700">Seller: {item.sellerName}</span>
                      {item.sellerPhone && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600 inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {item.sellerPhone}
                          </span>
                        </>
                      )}
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">
                        {item.category} (
                        {categoryUsesAudience(item.category) ? item.audience : item.brand})
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500 line-clamp-1">{item.description}</p>
                    <p className="text-xs font-semibold text-slate-800 tabular-nums">
                      {formatUGX(item.price)}
                      {item.negotiable && (
                        <span className="ml-1.5 text-[10px] font-semibold text-emerald-700">
                          (Negotiable)
                        </span>
                      )}
                      {' · '}Stock: {item.stock} · {item.condition} · {item.city}
                    </p>
                    {item.variants && item.variants.length > 0 && (
                      <p className="text-[11px] text-slate-500">
                        Options: {item.variants.map((v) => v.label).join(', ')}
                      </p>
                    )}
                    {item.status === 'rejected' && item.reviewNote && (
                      <p className="text-[11px] text-rose-700 bg-rose-50 px-2 py-1 rounded inline-block">
                        Note sent to seller: {item.reviewNote}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openInspectModal(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect</span>
                  </button>
                  {item.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(item.id, 'approved')}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  {item.status === 'approved' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(item.id, 'paused')}
                      className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded cursor-pointer"
                    >
                      Pause
                    </button>
                  )}
                  {item.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => openInspectModal(item, true)}
                      className="px-3 py-1.5 border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold rounded cursor-pointer"
                    >
                      Reject
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setUploadTargetId(item.id);
                      fileRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{item.image ? 'Change Image' : 'Add Image'}</span>
                  </button>
                  {item.image && (
                    <button
                      type="button"
                      onClick={() => onUpdateListingImage(item.id, '')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Image</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteListing(item.id)}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    aria-label="Delete seller listing"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detailed Inspect & Review Modal */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Review ${inspectItem.name}`}
            className="bg-white rounded-lg shadow-2xl max-w-3xl w-full overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#DC2626] shrink-0" />
                <h2 className="font-display font-bold text-sm truncate">
                  Inspect Seller Submission: {inspectItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close inspection modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5">
                {/* Photo Gallery */}
                <div className="space-y-2">
                  <div className="aspect-square rounded border border-slate-200 bg-slate-50 overflow-hidden">
                    {activeInspectPhoto ? (
                      <img
                        src={activeInspectPhoto}
                        alt={inspectItem.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <ImageIcon className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  {inspectGallery.length > 1 && (
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {inspectGallery.map((url, idx) => (
                        <button
                          key={`${url.slice(0, 30)}-${idx}`}
                          type="button"
                          onClick={() => setInspectPhotoIdx(idx)}
                          className={`w-12 h-12 rounded border overflow-hidden shrink-0 cursor-pointer ${
                            idx === inspectPhotoIdx
                              ? 'border-[#DC2626] ring-1 ring-[#DC2626]'
                              : 'border-slate-200'
                          }`}
                        >
                          <img
                            src={url}
                            alt={`Angle ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="space-y-3">
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900">
                      {inspectItem.name}
                    </h3>
                    <p className="text-slate-500 mt-0.5">
                      Shop: <strong className="text-slate-800">{inspectItem.sellerName}</strong> · Brand:{' '}
                      <strong className="text-slate-800">{inspectItem.brand}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                      {formatUGX(inspectItem.price)}
                    </span>
                    {inspectItem.negotiable && (
                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-semibold rounded">
                        Negotiable
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 border border-slate-200 rounded">
                    <div>
                      <span className="text-slate-400 block">
                        Category / {categoryUsesAudience(inspectItem.category) ? 'Audience' : 'Company'}
                      </span>
                      <strong className="text-slate-800">
                        {inspectItem.category} (
                        {categoryUsesAudience(inspectItem.category)
                          ? inspectItem.audience
                          : inspectItem.brand}
                        )
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Condition / Stock</span>
                      <strong className="text-slate-800">
                        {inspectItem.condition} · {inspectItem.stock} units
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Dispatch City</span>
                      <strong className="text-slate-800">{inspectItem.city}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Delivery Option</span>
                      <strong className="text-slate-800">
                        {inspectItem.deliveryOption || 'Standard Marketplace Delivery'}
                      </strong>
                    </div>
                    {inspectItem.material && (
                      <div className="col-span-2">
                        <span className="text-slate-400 block">Material / Fit</span>
                        <strong className="text-slate-800">{inspectItem.material}</strong>
                      </div>
                    )}
                  </div>

                  {inspectItem.sellerPhone && (
                    <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded">
                      <span className="text-emerald-900 font-medium inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" /> Seller Phone: {inspectItem.sellerPhone}
                      </span>
                      <a
                        href={`https://wa.me/${inspectItem.sellerPhone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Message on WhatsApp</span>
                      </a>
                    </div>
                  )}

                  {inspectItem.variants && inspectItem.variants.length > 0 && (
                    <div>
                      <span className="font-semibold text-slate-700 block mb-1">
                        Sizes / Color Variants:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {inspectItem.variants.map((v) => (
                          <span
                            key={v.id}
                            className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[11px] font-medium text-slate-800"
                          >
                            {v.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <span className="font-semibold text-slate-700 block mb-1">Description:</span>
                    <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
                      {inspectItem.description}
                    </p>
                  </div>
                </div>
              </div>

              {/* Admin Feedback / Reject Reason */}
              <div className="border-t border-slate-200 pt-4 space-y-2.5">
                <label className="font-semibold text-slate-800 block">
                  Rejection Reason (required to reject — shown to the seller in My Listings)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {REJECT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setReviewNoteDraft(preset);
                        setRejectError('');
                      }}
                      className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                        reviewNoteDraft === preset
                          ? 'bg-rose-100 text-rose-800 border border-rose-300 font-medium'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  ref={rejectTextareaRef}
                  rows={2}
                  maxLength={400}
                  value={reviewNoteDraft}
                  onChange={(e) => {
                    setReviewNoteDraft(e.target.value);
                    if (rejectError && e.target.value.trim()) setRejectError('');
                  }}
                  placeholder="Enter the reason for rejecting so the seller knows what to fix before resubmitting..."
                  className={`w-full p-2.5 border rounded focus:outline-none ${
                    rejectError
                      ? 'border-rose-500 ring-1 ring-rose-300 focus:border-rose-600'
                      : 'border-slate-200 focus:border-[#DC2626]'
                  }`}
                />
                {rejectError && (
                  <p className="text-[11px] font-medium text-rose-700">{rejectError}</p>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={modalBusy}
                onClick={async () => {
                  await onDeleteListing(inspectItem.id);
                  setInspectItem(null);
                }}
                className="px-3 py-2 text-rose-600 hover:bg-rose-50 rounded text-xs font-semibold cursor-pointer"
              >
                Delete Listing
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={modalBusy}
                  onClick={() => handleModalStatus('rejected')}
                  className="px-4 py-2 border border-rose-300 text-rose-700 hover:bg-rose-50 rounded text-xs font-bold cursor-pointer"
                >
                  Reject with Note
                </button>
                {inspectItem.status === 'approved' && (
                  <button
                    type="button"
                    disabled={modalBusy}
                    onClick={() => handleModalStatus('paused')}
                    className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded text-xs font-bold cursor-pointer"
                  >
                    Pause
                  </button>
                )}
                <button
                  type="button"
                  disabled={modalBusy}
                  onClick={() => handleModalStatus('approved')}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold cursor-pointer"
                >
                  Approve &amp; Publish Live
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
