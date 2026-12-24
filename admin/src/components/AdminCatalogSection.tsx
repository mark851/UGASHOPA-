import React, { useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  CATEGORIES,
  categoryUsesAudience,
  formatUGX,
  getCompaniesForCategory,
  getCompanyLabelForCategory,
} from '../lib/catalog';
import { compressImageFile } from '../lib/imageUtils';
import { MediaAsset, Product } from '../types';

interface AdminCatalogSectionProps {
  products: Product[];
  mediaLibrary: MediaAsset[];
  onSaveProducts: (next: Product[]) => Promise<void>;
  onUpsertProduct?: (product: Product, isNew?: boolean) => Promise<void>;
  onDeleteProduct?: (productId: string) => Promise<void>;
  onResetCatalog: () => Promise<void>;
  onAddMediaAsset: (asset: Omit<MediaAsset, 'id' | 'createdAtMs'>) => Promise<string | void>;
  onDeleteMediaAsset: (id: string) => Promise<void>;
  onClearMediaLibrary: () => Promise<void>;
}

function getProductImageList(p: Product): string[] {
  const list = [p.image, ...(p.images || [])].map((u) => u.trim()).filter(Boolean);
  return Array.from(new Set(list));
}

export const AdminCatalogSection: React.FC<AdminCatalogSectionProps> = ({
  products,
  mediaLibrary,
  onSaveProducts,
  onUpsertProduct,
  onDeleteProduct,
  onResetCatalog,
  onAddMediaAsset,
  onDeleteMediaAsset,
  onClearMediaLibrary,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newImageUrlInput, setNewImageUrlInput] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [confirmClearLibrary, setConfirmClearLibrary] = useState(false);
  const [formError, setFormError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = products.filter((p) => {
    if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      if (!`${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleToggleFlag = async (
    productId: string,
    field: 'isFlashSale' | 'isOfficialStore' | 'isExpress',
  ) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const updated: Product = { ...target, [field]: !target[field] };
    if (onUpsertProduct) {
      await onUpsertProduct(updated, false);
      return;
    }
    await onSaveProducts(products.map((p) => (p.id === productId ? updated : p)));
  };

  const handleAdjustStock = async (productId: string, delta: number) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const stock = Math.max(0, target.stock + delta);
    const updated: Product = { ...target, stock, initialStock: Math.max(target.initialStock, stock) };
    if (onUpsertProduct) {
      await onUpsertProduct(updated, false);
      return;
    }
    await onSaveProducts(products.map((p) => (p.id === productId ? updated : p)));
  };

  const handleDeleteProduct = async (productId: string) => {
    if (deletingProductId) return;
    setDeletingProductId(productId);
    try {
      if (onDeleteProduct) {
        await onDeleteProduct(productId);
        return;
      }
      const next = products.filter((p) => p.id !== productId);
      await onSaveProducts(next);
    } finally {
      setDeletingProductId((prev) => (prev === productId ? null : prev));
    }
  };

  const openNewProductModal = () => {
    setIsNew(true);
    setNewImageUrlInput('');
    setFormError('');
    setEditingProduct({
      id: `${Date.now()}`,
      name: '',
      brand: 'UGASHOPA',
      category: 'Bag Beads',
      price: 0,
      image: mediaLibrary[0]?.url || '',
      images: mediaLibrary[0]?.url ? [mediaLibrary[0].url] : [],
      description: '',
      specs: [{ label: 'Origin', value: 'Kampala Atelier' }],
      rating: 4.8,
      reviewCount: 0,
      stock: 20,
      initialStock: 20,
      isFlashSale: false,
      isOfficialStore: true,
      isExpress: true,
    });
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name.trim()) return;
    if (editingProduct.price < 1000) {
      setFormError('Please enter a selling price of at least UGX 1,000.');
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      const gallery = getProductImageList(editingProduct);
      const finalProduct: Product = {
        ...editingProduct,
        name: editingProduct.name.trim(),
        image: gallery[0] || '',
        images: gallery,
        initialStock: Math.max(editingProduct.initialStock, editingProduct.stock),
      };
      if (onUpsertProduct) {
        await onUpsertProduct(finalProduct, isNew);
      } else {
        const next = isNew
          ? [finalProduct, ...products]
          : products.map((p) => (p.id === finalProduct.id ? finalProduct : p));
        await onSaveProducts(next);
      }
      setEditingProduct(null);
    } finally {
      setSaving(false);
    }
  };

  const handleAddProductImages = (urls: string[]) => {
    if (!editingProduct) return;
    const currentList = getProductImageList(editingProduct);
    const merged = Array.from(new Set([...currentList, ...urls.map((u) => u.trim()).filter(Boolean)]));
    setEditingProduct({
      ...editingProduct,
      image: merged[0] || '',
      images: merged,
    });
  };

  const handleDeleteProductImage = (urlToRemove: string) => {
    if (!editingProduct) return;
    const remaining = getProductImageList(editingProduct).filter((u) => u !== urlToRemove);
    setEditingProduct({
      ...editingProduct,
      image: remaining[0] || '',
      images: remaining,
    });
  };

  const handleSetPrimaryImage = (url: string) => {
    if (!editingProduct) return;
    const others = getProductImageList(editingProduct).filter((u) => u !== url);
    setEditingProduct({
      ...editingProduct,
      image: url,
      images: [url, ...others],
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !editingProduct) return;
    const uploadedUrls: string[] = [];
    for (const file of files) {
      const url = await compressImageFile(file, 1080, 0.8, 220000);
      const label =
        editingProduct.name.trim() ||
        file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 48) ||
        'Product Image';
      const persistedUrl = await onAddMediaAsset({
        label,
        url,
        category: editingProduct.category || 'Clothes',
      });
      uploadedUrls.push(typeof persistedUrl === 'string' && persistedUrl ? persistedUrl : url);
    }
    handleAddProductImages(uploadedUrls);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Products &amp; Inventory</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Add products, update UGX prices, adjust stock counts, and toggle Flash Sale or Express flags.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetCatalog}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Catalog</span>
          </button>
          <button
            type="button"
            onClick={openNewProductModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 px-3 text-xs font-medium border border-slate-200 rounded bg-white"
        >
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search products..."
            className="w-full h-9 pl-8 pr-3 text-xs border border-slate-200 rounded focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Product</th>
                <th className="px-4 py-2.5 font-semibold">Category</th>
                <th className="px-4 py-2.5 font-semibold text-right">Price</th>
                <th className="px-4 py-2.5 font-semibold">Stock</th>
                <th className="px-4 py-2.5 font-semibold">Badges</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      {p.image ? (
                        <img
                          src={p.image}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded object-cover shrink-0 bg-slate-100"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0 max-w-[230px]">
                        <p className="font-semibold text-slate-900 truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-500">{p.brand}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{p.category}</td>
                  <td className="px-4 py-2.5 text-right">
                    <p className="font-bold text-slate-900">{formatUGX(p.price)}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAdjustStock(p.id, -1)}
                        className="w-6 h-6 border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        -
                      </button>
                      <span
                        className={`w-8 text-center font-bold ${
                          p.stock <= 8 ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {p.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustStock(p.id, 5)}
                        className="px-1.5 h-6 border border-slate-200 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                      >
                        +5
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleFlag(p.id, 'isFlashSale')}
                        title="Toggle Flash Sale"
                        className={`p-1.5 rounded border cursor-pointer ${
                          p.isFlashSale
                            ? 'bg-red-50 border-red-200 text-[#E61601]'
                            : 'border-slate-200 text-slate-400'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFlag(p.id, 'isExpress')}
                        title="Toggle Express 24h"
                        className={`p-1.5 rounded border cursor-pointer ${
                          p.isExpress
                            ? 'bg-red-50 border-red-200 text-[#DC2626]'
                            : 'border-slate-200 text-slate-400'
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFlag(p.id, 'isOfficialStore')}
                        title="Toggle Official Store"
                        className={`p-1.5 rounded border cursor-pointer ${
                          p.isOfficialStore
                            ? 'bg-blue-50 border-blue-200 text-blue-700'
                            : 'border-slate-200 text-slate-400'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNew(false);
                          setNewImageUrlInput('');
                          setEditingProduct({ ...p, images: getProductImageList(p) });
                        }}
                        className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                        aria-label="Edit product"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingProductId === p.id}
                        onClick={() => handleDeleteProduct(p.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50 rounded cursor-pointer"
                        aria-label="Delete product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-lg shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900">
                {isNew ? 'Add New Product' : 'Edit Product'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Brand</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.brand}
                    onChange={(e) => setEditingProduct({ ...editingProduct, brand: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded"
                  />
                </div>
              </div>

              <div
                className={`grid grid-cols-1 gap-3 ${
                  categoryUsesAudience(editingProduct.category) ||
                  getCompaniesForCategory(editingProduct.category).length > 0
                    ? 'sm:grid-cols-3'
                    : 'sm:grid-cols-2'
                }`}
              >
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Category</label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setEditingProduct({
                        ...editingProduct,
                        category: nextCat,
                        audience: categoryUsesAudience(nextCat)
                          ? editingProduct.audience || 'Unisex'
                          : undefined,
                      });
                    }}
                    className="w-full h-9 px-3 border border-slate-200 rounded bg-white"
                  >
                    {CATEGORIES.filter((c) => c.id !== 'All').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                {categoryUsesAudience(editingProduct.category) ? (
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Audience</label>
                    <select
                      value={editingProduct.audience || 'Unisex'}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          audience: e.target.value as 'Ladies' | 'Men' | 'Unisex',
                        })
                      }
                      className="w-full h-9 px-3 border border-slate-200 rounded bg-white"
                    >
                      <option value="Unisex">Unisex / All</option>
                      <option value="Ladies">Ladies</option>
                      <option value="Men">Men</option>
                    </select>
                  </div>
                ) : getCompaniesForCategory(editingProduct.category).length > 0 ? (
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      {getCompanyLabelForCategory(editingProduct.category)}
                    </label>
                    <select
                      value={
                        getCompaniesForCategory(editingProduct.category).includes(editingProduct.brand)
                          ? editingProduct.brand
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setEditingProduct({ ...editingProduct, brand: e.target.value });
                        }
                      }}
                      className="w-full h-9 px-3 border border-slate-200 rounded bg-white"
                    >
                      {getCompaniesForCategory(editingProduct.category).map((company) => (
                        <option key={company} value={company}>
                          {company}
                        </option>
                      ))}
                      <option value="__custom__">Other (type in Brand above)</option>
                    </select>
                  </div>
                ) : null}
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Price (UGX)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="e.g. 50000"
                    value={editingProduct.price > 0 ? String(editingProduct.price) : ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                      setEditingProduct({ ...editingProduct, price: clean ? Number(clean) : 0 });
                    }}
                    className="w-full h-9 px-3 border border-slate-200 rounded tabular-nums"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-[11px] font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Stock Quantity</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={editingProduct.stock > 0 ? String(editingProduct.stock) : ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                      setEditingProduct({ ...editingProduct, stock: clean ? Number(clean) : 0 });
                    }}
                    className="w-full h-9 px-3 border border-slate-200 rounded tabular-nums"
                  />
                </div>
                <div className="flex items-center gap-3 pb-1.5">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct.isFlashSale)}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isFlashSale: e.target.checked })
                      }
                    />
                    <span>Flash Sale</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct.isExpress)}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isExpress: e.target.checked })
                      }
                    />
                    <span>Express</span>
                  </label>
                </div>
              </div>

              {/* Product Images Manager (Add & Delete) */}
              <div className="space-y-3 border border-slate-200 rounded p-3.5 bg-slate-50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-800 block">
                      Product Images ({getProductImageList(editingProduct).length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Add one or more photos or delete existing ones. First photo is the main cover.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded text-[11px] font-bold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Image(s)</span>
                    </button>
                    {getProductImageList(editingProduct).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEditingProduct({ ...editingProduct, image: '', images: [] })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded text-[11px] font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove All</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Current Attached Product Images */}
                {getProductImageList(editingProduct).length === 0 ? (
                  <div className="border border-dashed border-slate-300 rounded bg-white p-4 text-center text-slate-400">
                    <ImageIcon className="w-5 h-5 mx-auto mb-1" />
                    <p className="text-[11px]">No product images attached. Upload, paste a URL, or pick below.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {getProductImageList(editingProduct).map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className={`relative aspect-[4/3] rounded overflow-hidden border-2 bg-white ${
                          idx === 0 ? 'border-[#DC2626]' : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={url}
                          alt={`Product ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover cursor-pointer"
                          onClick={() => handleSetPrimaryImage(url)}
                          title={idx === 0 ? 'Main Cover Image' : 'Click to make main cover'}
                        />
                        {idx === 0 && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#DC2626] text-white text-[9px] font-bold">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteProductImage(url)}
                          title="Delete image from product"
                          aria-label="Delete product image"
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Image by URL */}
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newImageUrlInput}
                    onChange={(e) => setNewImageUrlInput(e.target.value)}
                    placeholder="Paste new image URL (https://...)"
                    className="flex-1 h-8 px-2.5 border border-slate-200 rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const clean = newImageUrlInput.trim();
                      if (!clean) return;
                      const persistedUrl = await onAddMediaAsset({
                        label: editingProduct.name.trim() || 'Product URL',
                        url: clean,
                        category: editingProduct.category || 'Clothes',
                      });
                      handleAddProductImages([
                        typeof persistedUrl === 'string' && persistedUrl ? persistedUrl : clean,
                      ]);
                      setNewImageUrlInput('');
                    }}
                    className="h-8 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded cursor-pointer whitespace-nowrap"
                  >
                    + Add URL
                  </button>
                </div>

                {/* Pick or Delete from Storefront Image Library */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Storefront Image Library (click to attach, × to delete):
                    </p>
                    {mediaLibrary.length > 0 && !confirmClearLibrary && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearLibrary(true)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded text-[10px] font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                        <span>Delete All</span>
                      </button>
                    )}
                    {confirmClearLibrary && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onClearMediaLibrary();
                            setConfirmClearLibrary(false);
                          }}
                          className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer"
                        >
                          Confirm Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearLibrary(false)}
                          className="px-2 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                  {mediaLibrary.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Image library is empty.</p>
                  ) : (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {mediaLibrary.map((asset) => {
                        const attached = getProductImageList(editingProduct).includes(asset.url);
                        return (
                          <div
                            key={asset.id}
                            className={`relative w-14 h-11 rounded overflow-hidden border-2 shrink-0 ${
                              attached ? 'border-[#DC2626]' : 'border-transparent hover:border-slate-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleAddProductImages([asset.url])}
                              title={`Attach "${asset.label}"`}
                              className="w-full h-full block cursor-pointer"
                            >
                              <img
                                src={asset.url}
                                alt={asset.label}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteMediaAsset(asset.id)}
                              title={`Delete "${asset.label}" from library`}
                              aria-label={`Delete ${asset.label} from library`}
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editingProduct.description}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full p-2.5 border border-slate-200 rounded"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 border border-slate-200 rounded font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold rounded cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
