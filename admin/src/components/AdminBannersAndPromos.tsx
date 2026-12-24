import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Ticket,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CATEGORIES, formatUGX, HeroSlide } from '../lib/catalog';
import { compressImageFile } from '../lib/imageUtils';
import { MediaAsset, PromoVoucher } from '../types';

type SaveResult = void | { ok: boolean; error?: string };

interface AdminBannersSectionProps {
  slides: HeroSlide[];
  mediaLibrary: MediaAsset[];
  onSaveSlides: (next: HeroSlide[]) => Promise<SaveResult>;
  onResetSlides: () => Promise<SaveResult>;
  onAddMediaAsset: (asset: Omit<MediaAsset, 'id' | 'createdAtMs'>) => Promise<string | void>;
  onDeleteMediaAsset: (id: string) => Promise<void>;
  onClearMediaLibrary: () => Promise<void>;
}

export const AdminBannersSection: React.FC<AdminBannersSectionProps> = ({
  slides,
  mediaLibrary,
  onSaveSlides,
  onResetSlides,
  onAddMediaAsset,
  onDeleteMediaAsset,
  onClearMediaLibrary,
}) => {
  const [draftSlides, setDraftSlides] = useState<HeroSlide[]>(slides);
  const [dirty, setDirty] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [urlInput, setUrlInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [confirmClearLibrary, setConfirmClearLibrary] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const libraryFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dirty) {
      setDraftSlides(slides);
    }
  }, [slides, dirty]);

  const safeIdx = Math.min(selectedIdx, Math.max(0, draftSlides.length - 1));
  const current = draftSlides[safeIdx];

  const patchDraftSlide = (patch: Partial<HeroSlide>) => {
    setDraftSlides((prev) => prev.map((s, i) => (i === safeIdx ? { ...s, ...patch } : s)));
    setDirty(true);
    setStatusMsg(null);
  };

  const persistSlides = async (next: HeroSlide[], okText = 'Banner saved and live on the main website.') => {
    setSaving(true);
    setStatusMsg(null);
    setDraftSlides(next);
    try {
      const result = await onSaveSlides(next);
      if (result && result.ok === false) {
        setDirty(true);
        setStatusMsg({
          type: 'error',
          text: result.error || 'Could not save banner to server.',
        });
        return false;
      }
      setDirty(false);
      setStatusMsg({ type: 'ok', text: okText });
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCurrent = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await persistSlides(draftSlides);
  };

  const handleRevert = () => {
    setDraftSlides(slides);
    setDirty(false);
    setStatusMsg(null);
  };

  const handleResetAll = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const result = await onResetSlides();
      if (result && result.ok === false) {
        setStatusMsg({
          type: 'error',
          text: result.error || 'Could not restore default banners.',
        });
      } else {
        setDirty(false);
        setSelectedIdx(0);
        setStatusMsg({ type: 'ok', text: 'Default banners restored and published.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const compressed = await compressImageFile(file, 1200, 0.78, 240000);
      const label = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 48) || 'Banner Image';
      const persistedUrl = await onAddMediaAsset({ label, url: compressed, category: 'Banners' });
      const finalUrl = typeof persistedUrl === 'string' ? persistedUrl.trim() : '';
      if (!finalUrl || finalUrl.startsWith('data:image/')) {
        setStatusMsg({
          type: 'error',
          text: 'Banner image upload failed — previous image was kept. Please try again.',
        });
        return;
      }
      const next = draftSlides.map((s, i) => (i === safeIdx ? { ...s, image: finalUrl } : s));
      await persistSlides(next, 'Banner image uploaded and published.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleLibraryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setSaving(true);
    try {
      for (const file of files) {
        const compressed = await compressImageFile(file, 960, 0.74, 180000);
        const label = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 48) || 'Uploaded Image';
        await onAddMediaAsset({ label, url: compressed, category: 'Banners' });
      }
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleMove = async (dir: -1 | 1) => {
    const target = safeIdx + dir;
    if (target < 0 || target >= draftSlides.length) return;
    const copy = [...draftSlides];
    const [moved] = copy.splice(safeIdx, 1);
    copy.splice(target, 0, moved);
    setSelectedIdx(target);
    await persistSlides(copy, 'Banner order saved.');
  };

  const handleAddSlide = async () => {
    const newSlide: HeroSlide = {
      id: `slide-${Date.now()}`,
      eyebrow: 'SEASONAL PROMOTION',
      title: 'Featured Fashion & Atelier Collection',
      subtitle: 'Highlight flash deals, new arrivals, or wholesale maker packs.',
      ctaLabel: 'Shop Now',
      filterCategory: 'All',
      image: '/images/hero-beads.jpg',
      accentBg: 'from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent',
    };
    const next = [...draftSlides, newSlide];
    setSelectedIdx(next.length - 1);
    await persistSlides(next, 'New banner slide added and published.');
  };

  const handleDeleteSlide = async () => {
    if (draftSlides.length <= 1) return;
    const next = draftSlides.filter((_, i) => i !== safeIdx);
    setSelectedIdx(Math.max(0, safeIdx - 1));
    await persistSlides(next, 'Banner slide deleted.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Hero Banners &amp; Slides</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Change, upload, or remove banner images and edit the words displayed on the homepage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:border-slate-300 disabled:opacity-50 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleAddSlide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-xs font-bold rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Banner Slide</span>
          </button>
        </div>
      </div>

      {draftSlides.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-md p-10 text-center space-y-3">
          <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-xs text-slate-500">
            No hero banners yet. Add a banner slide or restore defaults to show one on the homepage.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
          {/* Slide List */}
          <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
              Active Slides ({draftSlides.length})
            </p>
            {draftSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`w-full text-left p-2.5 rounded border text-xs flex items-center gap-2.5 cursor-pointer ${
                  idx === safeIdx
                    ? 'border-[#DC2626] bg-red-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                {s.image ? (
                  <img
                    src={s.image}
                    alt=""
                    className="w-12 h-9 rounded object-cover shrink-0 bg-slate-100"
                  />
                ) : (
                  <div className="w-12 h-9 rounded bg-slate-800 text-white flex items-center justify-center shrink-0">
                    <ImageIcon className="w-4 h-4 opacity-70" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">Slide {idx + 1}</p>
                  <p className="text-[11px] text-slate-500 truncate">{s.title}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Selected Slide Editor */}
          {current && (
            <div className="bg-white border border-slate-200 rounded-md p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-sm text-slate-900">
                    Editing Slide {safeIdx + 1}
                  </span>
                  {saving ? (
                    <span className="text-[11px] text-[#DC2626] font-medium">Saving...</span>
                  ) : dirty ? (
                    <span className="text-[11px] text-amber-700 font-semibold">Unsaved changes</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeIdx === 0 || saving}
                    onClick={() => handleMove(-1)}
                    className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    aria-label="Move slide up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={safeIdx === draftSlides.length - 1 || saving}
                    onClick={() => handleMove(1)}
                    className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    aria-label="Move slide down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {draftSlides.length > 1 && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDeleteSlide}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Slide</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveCurrent()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-bold rounded cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? 'Saving...' : 'Save Banner'}</span>
                  </button>
                </div>
              </div>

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

              {/* Live Preview */}
              <div className="relative h-48 sm:h-56 rounded-md overflow-hidden bg-gradient-to-br from-[#282828] via-[#3B1313] to-[#DC2626]/60 border border-slate-200">
                {current.image ? (
                  <img
                    src={current.image}
                    alt={current.title}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute right-6 top-1/2 -translate-y-1/2 hidden sm:flex flex-col items-center text-white/50 border border-dashed border-white/25 rounded px-4 py-3">
                    <ImageIcon className="w-6 h-6 mb-1" />
                    <span className="text-[11px]">No image (Gradient banner)</span>
                  </div>
                )}
                <div className={`absolute inset-0 bg-gradient-to-r ${current.accentBg}`} />
                <div className="relative z-10 h-full flex flex-col justify-center p-6 max-w-lg text-white">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#FCA5A5]">
                    {current.eyebrow}
                  </span>
                  <p className="font-display font-extrabold text-xl sm:text-2xl mt-1 leading-tight">
                    {current.title}
                  </p>
                  <p className="text-xs text-white/85 mt-1.5 line-clamp-2">{current.subtitle}</p>
                </div>
              </div>

              {/* Image Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-bold px-3.5 py-2 rounded cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{current.image ? 'Change Image' : 'Upload Image'}</span>
                </button>

                {current.image && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      const next = draftSlides.map((s, i) => (i === safeIdx ? { ...s, image: '' } : s));
                      await persistSlides(next, 'Banner image removed.');
                    }}
                    className="inline-flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-700 text-xs font-bold px-3.5 py-2 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Image</span>
                  </button>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = urlInput.trim();
                    if (!clean) return;
                    const next = draftSlides.map((s, i) => (i === safeIdx ? { ...s, image: clean } : s));
                    const ok = await persistSlides(next, 'Banner image URL applied and saved.');
                    if (ok) {
                      await onAddMediaAsset({ label: current.title || 'Banner URL', url: clean, category: 'Banners' });
                      setUrlInput('');
                    }
                  }}
                  className="flex-1 min-w-[220px] flex gap-2"
                >
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Paste external image URL..."
                    className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 px-3 bg-slate-900 disabled:opacity-60 text-white text-xs font-semibold rounded cursor-pointer"
                  >
                    Apply URL
                  </button>
                </form>
              </div>

              {/* Storefront Image Library (Add & Delete directly) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Storefront Image Library ({mediaLibrary.length}):
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      ref={libraryFileRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleLibraryUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => libraryFileRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 rounded text-[11px] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Images to Library</span>
                    </button>
                    {mediaLibrary.length > 0 && !confirmClearLibrary && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearLibrary(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded text-[11px] font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete All</span>
                      </button>
                    )}
                    {confirmClearLibrary && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await onClearMediaLibrary();
                            setConfirmClearLibrary(false);
                          }}
                          className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-bold cursor-pointer"
                        >
                          Confirm Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearLibrary(false)}
                          className="px-2 py-1 bg-white border border-slate-200 text-slate-600 rounded text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {mediaLibrary.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center border border-dashed border-slate-200 rounded">
                    No library images left. Upload a new image above to add one.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {mediaLibrary.map((preset) => (
                      <div
                        key={preset.id}
                        className={`relative aspect-[4/3] rounded overflow-hidden border-2 group ${
                          current.image === preset.url ? 'border-[#DC2626]' : 'border-transparent hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            const next = draftSlides.map((s, i) =>
                              i === safeIdx ? { ...s, image: preset.url } : s,
                            );
                            await persistSlides(next, 'Banner image selected and saved.');
                          }}
                          title={`Use "${preset.label}"`}
                          className="w-full h-full block cursor-pointer"
                        >
                          <img
                            src={preset.url}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMediaAsset(preset.id)}
                          title={`Delete "${preset.label}" from library`}
                          aria-label={`Delete ${preset.label}`}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Slide Copy Fields */}
              <form
                onSubmit={handleSaveCurrent}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs"
              >
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Eyebrow Text</label>
                  <input
                    type="text"
                    value={current.eyebrow}
                    onChange={(e) => patchDraftSlide({ eyebrow: e.target.value })}
                    placeholder="e.g. OFFICIAL UGASHOPA STORE"
                    className="w-full h-9 px-3 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Headline</label>
                  <input
                    type="text"
                    value={current.title}
                    onChange={(e) => patchDraftSlide({ title: e.target.value })}
                    placeholder="e.g. Shop Quality Products Across Uganda"
                    className="w-full h-9 px-3 border border-slate-200 rounded"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-600 block mb-1">
                    Description / Subtitle
                  </label>
                  <textarea
                    rows={2}
                    value={current.subtitle}
                    onChange={(e) => patchDraftSlide({ subtitle: e.target.value })}
                    placeholder="Write the banner description shown on the main website..."
                    className="w-full p-2.5 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Button Text</label>
                  <input
                    type="text"
                    value={current.ctaLabel}
                    onChange={(e) => patchDraftSlide({ ctaLabel: e.target.value })}
                    placeholder="e.g. Shop Now"
                    className="w-full h-9 px-3 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Target Category</label>
                  <select
                    value={current.filterCategory}
                    onChange={(e) => patchDraftSlide({ filterCategory: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    {dirty
                      ? 'Click Save Banner to publish your text changes to the main website.'
                      : 'All banner changes are saved.'}
                  </span>
                  <div className="flex items-center gap-2">
                    {dirty && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleRevert}
                        className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold rounded cursor-pointer"
                      >
                        Revert
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-bold rounded cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{saving ? 'Saving...' : 'Save Banner'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface AdminVouchersSectionProps {
  vouchers: PromoVoucher[];
  onSaveVouchers: (next: PromoVoucher[]) => Promise<void>;
}

export const AdminVouchersSection: React.FC<AdminVouchersSectionProps> = ({
  vouchers,
  onSaveVouchers,
}) => {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [value, setValue] = useState(10);
  const [minSubtotal, setMinSubtotal] = useState(50000);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode || !title.trim()) return;
    const next: PromoVoucher[] = [
      ...vouchers.filter((v) => v.code !== cleanCode),
      {
        code: cleanCode,
        title: title.trim(),
        description: description.trim() || `Save with code ${cleanCode} at checkout.`,
        discountType: 'percent',
        value: Math.max(1, value || 10),
        minSubtotal,
      },
    ];
    await onSaveVouchers(next);
    setCode('');
    setTitle('');
    setDescription('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900">Vouchers &amp; Promo Codes</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Create and manage percentage discount codes for UGASHOPA checkout.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 items-start">
        {/* Create Voucher */}
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-md p-4 space-y-3 text-xs">
          <h2 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
            <Ticket className="w-4 h-4 text-[#DC2626]" />
            <span>Create Promo Voucher</span>
          </h2>
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Voucher Code</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. BRIDAL15"
              className="w-full h-9 px-3 border border-slate-200 rounded font-mono uppercase"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 15% Off Bridal Collection"
              className="w-full h-9 px-3 border border-slate-200 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-slate-600 block mb-1">Discount (%)</label>
              <input
                type="text"
                inputMode="numeric"
                value={value > 0 ? String(value) : ''}
                placeholder="10"
                onChange={(e) => {
                  const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                  setValue(clean ? Math.min(90, Number(clean)) : 0);
                }}
                className="w-full h-9 px-3 border border-slate-200 rounded tabular-nums"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-600 block mb-1">Min Spend (UGX)</label>
              <input
                type="text"
                inputMode="numeric"
                value={minSubtotal > 0 ? String(minSubtotal) : ''}
                placeholder="0"
                onChange={(e) => {
                  const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                  setMinSubtotal(clean ? Number(clean) : 0);
                }}
                className="w-full h-9 px-3 border border-slate-200 rounded tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short terms shown to shoppers"
              className="w-full h-9 px-3 border border-slate-200 rounded"
            />
          </div>
          <button
            type="submit"
            className="w-full h-9 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold rounded cursor-pointer"
          >
            Publish Voucher
          </button>
        </form>

        {/* Active Vouchers List */}
        <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100">
          {vouchers.map((v) => (
            <div key={v.code} className="p-4 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-xs bg-red-50 text-[#DC2626] px-2 py-0.5 rounded">
                    {v.code}
                  </span>
                  <span className="font-semibold text-sm text-slate-900">{v.title}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{v.description}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  Min spend: {formatUGX(v.minSubtotal)} · {v.value}% Off
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSaveVouchers(vouchers.filter((x) => x.code !== v.code))}
                className="p-2 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                aria-label={`Delete ${v.code}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
