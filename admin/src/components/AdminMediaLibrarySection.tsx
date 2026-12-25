import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Image as ImageIcon,
  Link2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { HeroSlide } from '../lib/catalog';
import { compressImageFile } from '../lib/imageUtils';
import type { ImageStorageStatus } from '../lib/mediaApi';
import { MediaAsset, Product } from '../types';

interface AdminMediaLibrarySectionProps {
  mediaLibrary: MediaAsset[];
  products: Product[];
  slides: HeroSlide[];
  onSaveMediaLibrary: (next: MediaAsset[]) => Promise<void>;
  onResetMediaLibrary: () => Promise<void>;
  onDeleteMediaAsset: (id: string) => Promise<void>;
  onClearMediaLibrary: () => Promise<void>;
  onAddMediaAsset?: (asset: Omit<MediaAsset, 'id' | 'createdAtMs'>) => Promise<string | void>;
  onSyncCloudinary: () => Promise<void>;
  onRecheckCloudinary?: () => Promise<void>;
  checkingCloudinary?: boolean;
  cloudinaryConfigured: boolean | null;
  cloudinaryStatus?: ImageStorageStatus | null;
}

const MEDIA_CATEGORIES = [
  'All',
  'Auto & Tools',
  'Bags & Backpacks',
  'Banners',
  'Beads',
  'Cars',
  'Clothes',
  'Electronics',
  'Gifts & Stationery',
  'Groceries & Health',
  'Hotels',
  'Houses',
  'Jewelry',
  'Kids & Home',
  'Kitchen & Dining',
  'Motels',
  'Phones',
  'Plots',
  'Rentals',
  'Shoes',
  'Traditional & Bridal',
  'Watches',
  'Wigs & Beauty',
];

export const AdminMediaLibrarySection: React.FC<AdminMediaLibrarySectionProps> = ({
  mediaLibrary,
  products,
  slides,
  onSaveMediaLibrary,
  onResetMediaLibrary,
  onDeleteMediaAsset,
  onClearMediaLibrary,
  onAddMediaAsset,
  onSyncCloudinary,
  onRecheckCloudinary,
  checkingCloudinary = false,
  cloudinaryConfigured,
  cloudinaryStatus = null,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState('Clothes');
  const [urlInput, setUrlInput] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [syncingCloudinary, setSyncingCloudinary] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearMode, setConfirmClearMode] = useState<'none' | 'all' | 'filtered'>('none');
  const [clearing, setClearing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = mediaLibrary.filter((item) => {
    if (categoryFilter !== 'All' && (item.category || 'All') !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!`${item.label} ${item.category || ''} ${item.url}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const getUsageCount = (url: string) => {
    const productCount = products.filter(
      (p) => p.image === url || (p.images && p.images.includes(url)),
    ).length;
    const bannerCount = slides.filter((s) => s.image === url).length;
    return { productCount, bannerCount };
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg('');
    setUploading(true);
    try {
      if (onAddMediaAsset) {
        for (const file of files) {
          const compressed = await compressImageFile(file, 1080, 0.8, 320000);
          const cleanName =
            newLabel.trim() && files.length === 1
              ? newLabel.trim()
              : file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 48) ||
                'Uploaded Image';
          await onAddMediaAsset({
            label: cleanName,
            url: compressed,
            category: newCategory === 'All' ? 'Banners' : newCategory,
          });
        }
      } else {
        const added: MediaAsset[] = [];
        for (const file of files) {
          const compressed = await compressImageFile(file, 1080, 0.8, 320000);
          const cleanName =
            newLabel.trim() && files.length === 1
              ? newLabel.trim()
              : file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 48) ||
                'Uploaded Image';
          added.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label: cleanName,
            url: compressed,
            category: newCategory === 'All' ? 'Banners' : newCategory,
            createdAtMs: Date.now(),
          });
        }
        await onSaveMediaLibrary([...added, ...mediaLibrary]);
      }
      setNewLabel('');
    } catch {
      setErrorMsg('Could not process one or more selected images.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = urlInput.trim();
    if (!cleanUrl) return;
    setErrorMsg('');
    const asset: MediaAsset = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: newLabel.trim() || 'Custom Image',
      url: cleanUrl,
      category: newCategory === 'All' ? 'Banners' : newCategory,
      createdAtMs: Date.now(),
    };
    const next = [asset, ...mediaLibrary];
    await onSaveMediaLibrary(next);
    setUrlInput('');
    setNewLabel('');
  };

  const handleDeleteImage = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteMediaAsset(id);
    } finally {
      setDeletingId((prev) => (prev === id ? null : prev));
    }
  };

  const handleConfirmClear = async () => {
    setClearing(true);
    try {
      if (confirmClearMode === 'all') {
        await onClearMediaLibrary();
      } else if (confirmClearMode === 'filtered') {
        const removeIds = new Set(filtered.map((item) => item.id));
        const next = mediaLibrary.filter((item) => !removeIds.has(item.id));
        if (next.length === 0) {
          await onClearMediaLibrary();
        } else {
          await onSaveMediaLibrary(next);
        }
      }
      setConfirmClearMode('none');
    } finally {
      setClearing(false);
    }
  };

  const hasActiveFilter = categoryFilter !== 'All' || search.trim().length > 0;

  const handleCopyUrl = (item: MediaAsset) => {
    navigator.clipboard?.writeText(item.url);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? '' : prev)), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Image Library ({mediaLibrary.length})
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Delete individual or all storefront images, then upload your own images from this admin panel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasActiveFilter && filtered.length > 0 && filtered.length < mediaLibrary.length && (
            <button
              type="button"
              onClick={() => setConfirmClearMode('filtered')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-md cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Shown ({filtered.length})</span>
            </button>
          )}
          {mediaLibrary.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearMode('all')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-md cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete All Images</span>
            </button>
          )}
          {cloudinaryConfigured && (
            <button
              type="button"
              disabled={syncingCloudinary}
              onClick={async () => {
                setSyncingCloudinary(true);
                try {
                  await onSyncCloudinary();
                } finally {
                  setSyncingCloudinary(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-md cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${syncingCloudinary ? 'animate-spin' : ''}`} />
              <span>{syncingCloudinary ? 'Syncing...' : 'Sync from Cloudinary'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onResetMediaLibrary}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Default Images</span>
          </button>
        </div>
      </div>

      {onRecheckCloudinary && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            disabled={checkingCloudinary}
            onClick={onRecheckCloudinary}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 hover:border-slate-300 disabled:opacity-60 text-slate-700 text-[11px] font-semibold rounded cursor-pointer"
          >
            <RotateCcw className={`w-3 h-3 ${checkingCloudinary ? 'animate-spin' : ''}`} />
            <span>{checkingCloudinary ? 'Testing Connection...' : 'Test Cloudinary Connection'}</span>
          </button>
        </div>
      )}

      {cloudinaryConfigured === true && cloudinaryStatus?.verified === false && (
        <div className="rounded-md border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 space-y-1">
          <p>
            <strong>Cloudinary keys were found, but connection failed:</strong>{' '}
            {cloudinaryStatus.error || 'Cloudinary rejected the credentials.'}
          </p>
          <p className="text-[11px] text-rose-800">
            Update the Environment Variables in both Vercel projects (without quotes), then redeploy both projects.
          </p>
        </div>
      )}

      {cloudinaryConfigured === true && cloudinaryStatus?.verified !== false && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
          <strong>
            {cloudinaryStatus?.verified ? 'Cloudinary connected & verified:' : 'Cloudinary connected:'}
          </strong>{' '}
          Uploaded images are stored in Cloudinary and served to both the customer website and admin panel.
        </div>
      )}

      {cloudinaryConfigured === false && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 space-y-1">
          <p>
            <strong>Cloudinary setup needed:</strong>{' '}
            {cloudinaryStatus?.error
              ? cloudinaryStatus.error
              : 'Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in both Vercel projects (Environment Variables) and redeploy.'}
          </p>
          {cloudinaryStatus?.missing && cloudinaryStatus.missing.length > 0 && (
            <p className="text-[11px] text-amber-800">
              Missing on this server: <code>{cloudinaryStatus.missing.join(', ')}</code>.
            </p>
          )}
          {cloudinaryStatus?.wrongPrefixKeys && cloudinaryStatus.wrongPrefixKeys.length > 0 && (
            <p className="text-[11px] text-rose-800 font-semibold">
              Wrong variable prefix detected: <code>{cloudinaryStatus.wrongPrefixKeys.join(', ')}</code>. Remove <code>VITE_</code> / <code>NEXT_PUBLIC_</code> so the server can read them, then redeploy.
            </p>
          )}
          {cloudinaryStatus?.malformedUrl && (
            <p className="text-[11px] text-rose-800 font-semibold">
              <code>CLOUDINARY_URL</code> is malformed. Use format <code>cloudinary://API_KEY:API_SECRET@CLOUD_NAME</code>.
            </p>
          )}
        </div>
      )}

      {confirmClearMode !== 'none' && (
        <div className="bg-rose-50 border border-rose-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="font-semibold text-rose-800">
            {confirmClearMode === 'all'
              ? `Delete all ${mediaLibrary.length} images from the storefront image library? You can upload new images right after.`
              : `Delete the ${filtered.length} currently shown images from the library?`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={clearing}
              onClick={() => setConfirmClearMode('none')}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={clearing}
              onClick={handleConfirmClear}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded cursor-pointer disabled:opacity-60"
            >
              {clearing ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Add New Image Panel */}
      <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#DC2626]" />
            <span>Add New Image</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            Images added here appear automatically in Product &amp; Banner pickers.
          </span>
        </div>

        {errorMsg && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Image label (e.g. Red Silk Dress)"
            className="h-9 px-3 border border-slate-200 rounded"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="h-9 px-3 border border-slate-200 rounded bg-white"
          >
            {MEDIA_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleUploadFiles}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold rounded cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Image(s)'}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleAddByUrl} className="flex flex-wrap gap-2 pt-1">
          <div className="relative flex-1 min-w-[220px]">
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Or paste an external image URL (https://...) and click Add"
              className="w-full h-9 pl-8 pr-3 border border-slate-200 rounded"
            />
          </div>
          <button
            type="submit"
            className="h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded cursor-pointer"
          >
            Add Image URL
          </button>
        </form>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {MEDIA_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#DC2626] text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter images..."
            className="w-full h-9 pl-8 pr-3 text-xs border border-slate-200 rounded focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {/* Image Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center space-y-3 text-xs text-slate-500">
          <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="font-semibold text-slate-700">
            {mediaLibrary.length === 0
              ? 'Storefront image library is empty'
              : 'No images in this view'}
          </p>
          <p>Upload new images or paste an image URL above to build your library.</p>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold rounded cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload Image(s)'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {filtered.map((item) => {
            const { productCount, bannerCount } = getUsageCount(item.url);
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col group"
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={item.url}
                    alt={item.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDeleteImage(item.id)}
                    title="Delete image from library"
                    aria-label={`Delete ${item.label}`}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white flex items-center justify-center shadow cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  {item.category && (
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-semibold">
                      {item.category}
                    </span>
                  )}
                </div>

                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 truncate" title={item.label}>
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {productCount} product{productCount === 1 ? '' : 's'} · {bannerCount} banner{bannerCount === 1 ? '' : 's'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDeleteImage(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{deletingId === item.id ? 'Deleting...' : 'Delete'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
