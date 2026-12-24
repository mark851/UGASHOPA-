import React, { useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Copy,
  ImagePlus,
  LogIn,
  Minus,
  Package,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  CATEGORIES,
  categoryUsesAudience,
  formatUGX,
  getCompaniesForCategory,
  getCompanyLabelForCategory,
  UGANDA_DELIVERY_RATES,
} from '../lib/catalog';
import {
  MediaAsset,
  ProductAudience,
  ProductVariant,
  SellerListing,
  SellerListingStatus,
} from '../types';

interface SellerCenterModalProps {
  open: boolean;
  user: User | null;
  myListings: SellerListing[];
  mediaLibrary?: MediaAsset[];
  requireApproval?: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onSaveListing: (
    payload: Omit<SellerListing, 'id' | 'sellerId' | 'createdAtMs' | 'updatedAtMs'>,
    existingId?: string,
  ) => Promise<void>;
  onUpdateStock: (listingId: string, nextStock: number) => Promise<void>;
  onTogglePause: (listing: SellerListing) => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
}

const SELLER_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'All');

const DELIVERY_OPTIONS = [
  'Boda Delivery (Delivery Charge Applies)',
  'Taxi Delivery (Delivery Charge Applies)',
  'Boda or Taxi Delivery (Buyer Pays Charge)',
];

const PHONE_TYPES = [
  'Smartphone (Android / iPhone)',
  'Button / Feature Phone (Kabiriti)',
  'UK Used / Refurbished Phone',
  'Foldable / Flagship Phone',
  'Gaming / 5G Phone',
  'Tablet / iPad',
  'Phone Accessories & Chargers',
];

const PHONE_BRANDS = [
  'Apple iPhone',
  'Samsung',
  'Tecno',
  'Infinix',
  'Itel',
  'Xiaomi / Redmi',
  'Google Pixel',
  'Nokia',
  'OnePlus',
  'Huawei',
  'Oppo',
  'Vivo',
];

const VARIANT_PRESETS: { label: string; items: ProductVariant[] }[] = [
  {
    label: 'Clothes (S - XL)',
    items: [
      { id: 'size-s', label: 'S', swatch: '#282828' },
      { id: 'size-m', label: 'M', swatch: '#282828' },
      { id: 'size-l', label: 'L', swatch: '#282828' },
      { id: 'size-xl', label: 'XL', swatch: '#282828' },
    ],
  },
  {
    label: 'Shoes (38 - 42)',
    items: [
      { id: 'eu-38', label: 'EU 38', swatch: '#4B5563' },
      { id: 'eu-39', label: 'EU 39', swatch: '#4B5563' },
      { id: 'eu-40', label: 'EU 40', swatch: '#4B5563' },
      { id: 'eu-41', label: 'EU 41', swatch: '#4B5563' },
      { id: 'eu-42', label: 'EU 42', swatch: '#4B5563' },
    ],
  },
  {
    label: 'Colors (Gold / Silver / Black)',
    items: [
      { id: 'col-gold', label: 'Gold', swatch: '#D4AF37' },
      { id: 'col-silver', label: 'Silver', swatch: '#C0C0C0' },
      { id: 'col-black', label: 'Black', swatch: '#1F2937' },
    ],
  },
];

const PHONE_VARIANT_PRESETS: { label: string; items: ProductVariant[] }[] = [
  {
    label: 'Storage (64GB - 512GB)',
    items: [
      { id: 'st-64', label: '64GB', swatch: '#374151' },
      { id: 'st-128', label: '128GB', swatch: '#1F2937' },
      { id: 'st-256', label: '256GB', swatch: '#111827' },
      { id: 'st-512', label: '512GB', swatch: '#030712' },
    ],
  },
  {
    label: 'Phone Colors',
    items: [
      { id: 'ph-black', label: 'Black', swatch: '#111827' },
      { id: 'ph-silver', label: 'Silver', swatch: '#D1D5DB' },
      { id: 'ph-gold', label: 'Gold', swatch: '#D4AF37' },
      { id: 'ph-blue', label: 'Deep Blue', swatch: '#1D4ED8' },
    ],
  },
  {
    label: 'SIM Options',
    items: [
      { id: 'sim-dual', label: 'Dual Physical SIM', swatch: '#047857' },
      { id: 'sim-esim', label: 'Physical + eSIM', swatch: '#1D4ED8' },
      { id: 'sim-single', label: 'Single SIM', swatch: '#4B5563' },
    ],
  },
];

const CAR_TYPES = [
  'Sedan / Saloon',
  'SUV / 4x4',
  'Hatchback',
  'Pickup / Double Cabin',
  'Van / Minibus / Hiace',
  'Truck / Lorry',
  'Crossover',
  'Station Wagon',
  'Coupe / Sports Car',
  'Hybrid / Electric Car',
  'Luxury / Executive Car',
  'Convertible',
  'Bus / Taxi / Commercial',
  'Classic / Vintage Car',
];

const CAR_BRANDS = [
  'Toyota',
  'Mercedes-Benz',
  'Subaru',
  'Nissan',
  'Honda',
  'Volkswagen',
  'BMW',
  'Land Rover',
  'Ford',
  'Isuzu',
  'Mitsubishi',
  'Mazda',
  'Audi',
  'Suzuki',
  'Hyundai',
  'Kia',
  'Lexus',
  'Jeep',
  'Volvo',
  'Peugeot',
];

const CAR_VARIANT_PRESETS: { label: string; items: ProductVariant[] }[] = [
  {
    label: 'Transmission',
    items: [
      { id: 'tr-auto', label: 'Automatic', swatch: '#1F2937' },
      { id: 'tr-manual', label: 'Manual', swatch: '#4B5563' },
      { id: 'tr-cvt', label: 'CVT Automatic', swatch: '#374151' },
    ],
  },
  {
    label: 'Fuel Type',
    items: [
      { id: 'fuel-petrol', label: 'Petrol', swatch: '#DC2626' },
      { id: 'fuel-diesel', label: 'Diesel', swatch: '#111827' },
      { id: 'fuel-hybrid', label: 'Hybrid', swatch: '#047857' },
      { id: 'fuel-electric', label: 'Electric (EV)', swatch: '#1D4ED8' },
    ],
  },
  {
    label: 'Car Colors',
    items: [
      { id: 'car-black', label: 'Black', swatch: '#111827' },
      { id: 'car-white', label: 'White', swatch: '#F9FAFB' },
      { id: 'car-silver', label: 'Silver', swatch: '#D1D5DB' },
      { id: 'car-grey', label: 'Grey', swatch: '#6B7280' },
      { id: 'car-blue', label: 'Blue', swatch: '#1D4ED8' },
      { id: 'car-red', label: 'Red', swatch: '#DC2626' },
    ],
  },
];

const PROPERTY_CATEGORY_IDS = ['Houses', 'Rentals', 'Plots', 'Motels', 'Hotels'] as const;

const PROPERTY_TYPES_BY_CATEGORY: Record<string, string[]> = {
  Houses: [
    'Bungalow',
    'Storeyed / Maisonette',
    'Apartment / Flat',
    'Townhouse',
    'Villa / Mansion',
    'Commercial Building',
    'Duplex / Multi-Unit',
  ],
  Rentals: [
    'Single Room',
    'Double Room',
    'Self-Contained',
    '1 Bedroom Apartment',
    '2 Bedroom House',
    '3+ Bedroom House',
    'Furnished Apartment',
    'Shop / Office Space',
  ],
  Plots: [
    '50 x 100 ft Plot',
    '100 x 100 ft Plot',
    'Quarter Acre',
    'Half Acre',
    '1 Acre+',
    'Mailo Land (Titled)',
    'Freehold Land',
    'Commercial Plot',
    'Agricultural Land',
  ],
  Motels: [
    'Standard Room',
    'Double / Couple Room',
    'Self-Contained Cottage',
    'Day-Use / Short Stay',
    'Executive Lodge Room',
    'Roadside Motel Room',
    'Family Suite',
  ],
  Hotels: [
    'Standard Room',
    'Deluxe Room',
    'Twin Room',
    'Executive Suite',
    'Family Suite',
    'Bed & Breakfast',
    'Full Board Stay',
    'Conference Package',
  ],
};

const PROPERTY_VARIANT_PRESETS: { label: string; items: ProductVariant[] }[] = [
  {
    label: 'Bedrooms / Size',
    items: [
      { id: 'br-1', label: '1 Bedroom', swatch: '#374151' },
      { id: 'br-2', label: '2 Bedrooms', swatch: '#1F2937' },
      { id: 'br-3', label: '3 Bedrooms', swatch: '#111827' },
      { id: 'br-4', label: '4+ Bedrooms', swatch: '#030712' },
    ],
  },
  {
    label: 'Room / Stay Types',
    items: [
      { id: 'rm-std', label: 'Standard', swatch: '#4B5563' },
      { id: 'rm-dlx', label: 'Deluxe', swatch: '#1D4ED8' },
      { id: 'rm-suite', label: 'Suite', swatch: '#991B1B' },
    ],
  },
  {
    label: 'Amenities',
    items: [
      { id: 'am-wifi', label: 'Free Wi-Fi', swatch: '#047857' },
      { id: 'am-park', label: 'Parking', swatch: '#1F2937' },
      { id: 'am-sec', label: '24/7 Security', swatch: '#DC2626' },
      { id: 'am-ac', label: 'Air Conditioning', swatch: '#1D4ED8' },
    ],
  },
];

async function compressListingImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new window.Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const steps = [
          { maxDim: 820, quality: 0.78 },
          { maxDim: 720, quality: 0.65 },
          { maxDim: 600, quality: 0.55 },
          { maxDim: 480, quality: 0.48 },
        ];
        let output = dataUrl;
        for (const step of steps) {
          const scale = Math.min(1, step.maxDim / Math.max(img.width, img.height, 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) break;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          output = canvas.toDataURL('image/jpeg', step.quality);
          if (output.length <= 140000) break;
        }
        resolve(output);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const SellerCenterModal: React.FC<SellerCenterModalProps> = ({
  open,
  user,
  myListings,
  onClose,
  onSignIn,
  onSaveListing,
  onUpdateStock,
  onTogglePause,
  onDeleteListing,
}) => {

  const [tab, setTab] = useState<'listings' | 'create'>('listings');
  const [statusFilter, setStatusFilter] = useState<'all' | SellerListingStatus>('all');
  const [listingSearch, setListingSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create / Edit Form State
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [sellerName, setSellerName] = useState('');
  const [sellerPhone, setSellerPhone] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Clothes');
  const [audience, setAudience] = useState<ProductAudience>('Ladies');
  const [condition, setCondition] = useState<'Brand New' | 'Handmade' | 'Pre-Loved'>('Brand New');
  const [city, setCity] = useState(UGANDA_DELIVERY_RATES[0].city);
  const [price, setPrice] = useState<number>(0);
  const [stock, setStock] = useState<number>(5);
  const [images, setImages] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [material, setMaterial] = useState('');
  const [deliveryOption, setDeliveryOption] = useState(DELIVERY_OPTIONS[0]);
  const [negotiable, setNegotiable] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [variantLabelInput, setVariantLabelInput] = useState('');
  const [variantColorInput, setVariantColorInput] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const showFormError = (msg: string) => {
    setErrorMsg(msg);
    window.setTimeout(() => {
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  };

  const metrics = useMemo(() => {
    const live = myListings.filter((l) => l.status === 'approved').length;
    const pending = myListings.filter((l) => l.status === 'pending').length;
    const rejected = myListings.filter((l) => l.status === 'rejected').length;
    const totalUnits = myListings.reduce((sum, l) => sum + (l.stock || 0), 0);
    const catalogValue = myListings.reduce((sum, l) => sum + (l.price || 0) * (l.stock || 0), 0);
    return { live, pending, rejected, totalUnits, catalogValue };
  }, [myListings]);

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    return myListings.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.category} ${item.brand} ${item.city} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myListings, statusFilter, listingSearch]);

  if (!open) return null;

  const resetForm = () => {
    setEditingId(undefined);
    setSellerName(user?.displayName || 'My Kampala Shop');
    setSellerPhone('');
    setName('');
    setBrand('');
    setCategory('Clothes');
    setAudience('Ladies');
    setCondition('Brand New');
    setCity(UGANDA_DELIVERY_RATES[0].city);
    setPrice(0);
    setStock(5);
    setImages([]);
    setUrlInput('');
    setMaterial('');
    setDeliveryOption(DELIVERY_OPTIONS[0]);
    setNegotiable(false);
    setVariants([]);
    setVariantLabelInput('');
    setVariantColorInput('');
    setDescription('');
    setErrorMsg('');
  };

  const openCreateForm = () => {
    resetForm();
    setTab('create');
  };

  const populateFormFromListing = (item: SellerListing, asDuplicate: boolean) => {
    setEditingId(asDuplicate ? undefined : item.id);
    setSellerName(item.sellerName);
    setSellerPhone(item.sellerPhone || '');
    setName(asDuplicate ? `${item.name} (Copy)` : item.name);
    setBrand(item.brand);
    setCategory(item.category);
    setAudience(item.audience);
    setCondition(item.condition);
    setCity(item.city);
    setPrice(item.price);
    setStock(item.stock);
    const list = Array.from(new Set([item.image, ...(item.images || [])].filter(Boolean))).slice(0, 5);
    setImages(list);
    setUrlInput('');
    setMaterial(item.material || '');
    setDeliveryOption(
      item.deliveryOption && DELIVERY_OPTIONS.includes(item.deliveryOption)
        ? item.deliveryOption
        : DELIVERY_OPTIONS[0],
    );
    setNegotiable(Boolean(item.negotiable));
    setVariants(item.variants ? [...item.variants] : []);
    setVariantLabelInput('');
    setVariantColorInput('');
    setDescription(item.description);
    setErrorMsg('');
    setTab('create');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg('');
    const remainingSlots = 5 - images.length;
    if (remainingSlots <= 0) {
      setErrorMsg('Maximum 5 photos per product. Remove a photo first to upload another.');
      e.target.value = '';
      return;
    }

    try {
      const nextPhotos: string[] = [];
      for (const file of files.slice(0, remainingSlots)) {
        const compressed = await compressListingImage(file);
        if (compressed.length <= 420000) {
          nextPhotos.push(compressed);
        }
      }
      if (nextPhotos.length === 0) {
        setErrorMsg('Could not compress that photo cleanly. Please pick a clearer smaller photo.');
      } else {
        setImages((prev) => Array.from(new Set([...prev, ...nextPhotos])).slice(0, 5));
      }
    } catch {
      setErrorMsg('Could not process the selected image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    if (images.length >= 5) {
      setErrorMsg('Maximum 5 photos per product.');
      return;
    }
    setImages((prev) => Array.from(new Set([...prev, clean])).slice(0, 5));
    setUrlInput('');
    setErrorMsg('');
  };

  const handleRemovePhoto = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddVariant = () => {
    const cleanLabel = variantLabelInput.trim().slice(0, 40);
    if (!cleanLabel) return;
    if (variants.length >= 12) {
      setErrorMsg('Maximum 12 size/color variants allowed per product.');
      return;
    }
    const cleanColor = variantColorInput.trim().slice(0, 20) || '#282828';
    setVariants((prev) => {
      if (prev.some((v) => v.label.toLowerCase() === cleanLabel.toLowerCase())) return prev;
      return [
        ...prev,
        {
          id: `v-${cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${prev.length + 1}`,
          label: cleanLabel,
          swatch: cleanColor,
        },
      ];
    });
    setVariantLabelInput('');
    setVariantColorInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (name.trim().length < 2) {
      setErrorMsg('Product title must be at least 2 characters.');
      return;
    }
    const cleanPhoneDigits = sellerPhone.replace(/\D/g, '');
    if (cleanPhoneDigits.length < 9) {
      setErrorMsg('Please enter your active WhatsApp phone number so customers can confirm orders with you.');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMsg('Please write at least 5 characters describing your product.');
      return;
    }
    if (price < 1000) {
      setErrorMsg('Selling price must be at least UGX 1,000.');
      return;
    }
    const cleanGallery = images.map((u) => u.trim()).filter(Boolean).slice(0, 5);
    if (cleanGallery.length === 0) {
      setErrorMsg('Please upload or add at least 1 of your own product photos.');
      return;
    }

    const totalEncodedSize = cleanGallery.reduce((sum, u) => sum + u.length, 0);
    if (totalEncodedSize > 800000) {
      setErrorMsg('Combined photo size is too large. Please keep 1–4 photos or remove one.');
      return;
    }

    setSaving(true);
    try {
      await onSaveListing(
        {
          sellerName: (sellerName.trim() || user?.displayName || 'Seller Shop').slice(0, 80),
          ...(sellerPhone.trim() ? { sellerPhone: sellerPhone.trim().slice(0, 30) } : {}),
          name: name.trim().slice(0, 120),
          brand: (brand.trim() || sellerName.trim() || 'Independent Seller').slice(0, 80),
          category: category.slice(0, 60),
          audience: categoryUsesAudience(category) ? audience : 'Unisex',
          price: Math.round(price),
          image: cleanGallery[0],
          images: cleanGallery,
          description: description.trim().slice(0, 1000),
          ...(material.trim() ? { material: material.trim().slice(0, 100) } : {}),
          ...(deliveryOption.trim() ? { deliveryOption: deliveryOption.trim().slice(0, 80) } : {}),
          negotiable,
          ...(variants.length > 0 ? { variants } : {}),
          stock: Math.max(0, Math.min(10000, Math.round(stock))),
          condition,
          city: city.slice(0, 60),
          status: 'pending',
        },
        editingId,
      );
      resetForm();
      setTab('listings');
    } catch (err) {
      console.error('Seller submission failed:', err);
      const raw = err instanceof Error ? err.message : String(err);
      let detail = raw;
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed?.error) detail = parsed.error;
      } catch {
        // Keep raw error string
      }
      if (/maximum size|exceeds|too large|payload/i.test(detail)) {
        showFormError('Your photos are too large combined. Please remove one photo and try submitting again.');
      } else if (/quota|resource[-_ ]exhausted|429/i.test(detail)) {
        showFormError('Daily database quota reached. Please try again tomorrow.');
      } else if (/permission|insufficient/i.test(detail)) {
        showFormError('Submission was blocked by permissions. Please refresh the page, confirm you are signed in with Google, and try again.');
      } else if (/offline|unavailable|network/i.test(detail)) {
        showFormError('Network connection issue. Please check your internet and try again.');
      } else {
        showFormError(`Could not submit product for review: ${detail || 'Please check your details and try again.'}`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sell on UGASHOPA Seller Center"
        className="bg-[#F1F1F2] w-full max-w-5xl rounded-lg shadow-2xl overflow-hidden max-h-[93vh] flex flex-col"
      >
        {/* Header */}
        <div className="bg-[#282828] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded bg-[#DC2626] text-white flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base truncate">
                Sell on UGASHOPA
              </h2>
              <p className="text-[11px] text-white/75 truncate">
                List fashion, phones, cars, houses, rentals, plots, motels, hotels &amp; more — verified in Admin Panel before going live
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Seller Center"
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="p-8 bg-white text-center space-y-5">
            <Store className="w-12 h-12 text-[#DC2626] mx-auto" />
            <div className="max-w-lg mx-auto space-y-2">
              <h3 className="font-display font-bold text-lg text-[#282828]">
                Start Selling on UGASHOPA Marketplace
              </h3>
              <p className="text-xs text-[#75757A] leading-relaxed">
                Sign in with Google to upload up to 5 photos per product, add size/color options, manage stock in real time, and submit items for admin quality approval.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto text-left text-xs">
              <div className="p-3 bg-[#FAFAFA] border border-[#EDEDED] rounded">
                <p className="font-bold text-[#282828] flex items-center gap-1.5">
                  <ImagePlus className="w-3.5 h-3.5 text-[#DC2626]" /> Multi-Photo & Sizes
                </p>
                <p className="text-[#75757A] mt-1">Showcase multiple angles plus color/size variants.</p>
              </div>
              <div className="p-3 bg-[#FAFAFA] border border-[#EDEDED] rounded">
                <p className="font-bold text-[#282828] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#DC2626]" /> Admin Review Gate
                </p>
                <p className="text-[#75757A] mt-1">All new listings stay under review until approved by admin.</p>
              </div>
              <div className="p-3 bg-[#FAFAFA] border border-[#EDEDED] rounded">
                <p className="font-bold text-[#282828] flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#DC2626]" /> Live Stock Controls
                </p>
                <p className="text-[#75757A] mt-1">Update stock quantities or pause live products anytime.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider px-6 py-3 rounded cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google to Sell</span>
            </button>
          </div>
        ) : (
          <>
            {/* Navigation Strip */}
            <div className="bg-white border-b border-[#EDEDED] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTab('listings')}
                  className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'listings'
                      ? 'border-[#DC2626] text-[#DC2626]'
                      : 'border-transparent text-[#75757A] hover:text-[#282828]'
                  }`}
                >
                  My Seller Products ({myListings.length})
                </button>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    tab === 'create'
                      ? 'border-[#DC2626] text-[#DC2626]'
                      : 'border-transparent text-[#75757A] hover:text-[#282828]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Edit & Resubmit Product' : 'Sell New Product'}</span>
                </button>
              </div>
              <span className="hidden sm:inline text-[11px] text-[#75757A] truncate">
                Seller: <strong className="text-[#282828]">{user.displayName || user.email}</strong>
              </span>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {tab === 'listings' ? (
                myListings.length === 0 ? (
                  <div className="bg-white rounded-md border border-[#EDEDED] p-10 text-center space-y-3">
                    <Store className="w-10 h-10 text-[#DC2626] mx-auto" />
                    <h3 className="font-display font-bold text-base text-[#282828]">
                      You have no listed products yet
                    </h3>
                    <p className="text-xs text-[#75757A] max-w-md mx-auto">
                      Upload clothes, phones (smartphones, button phones, UK used, tablets), watches, shoes, jewelry, or handmade bags. Once approved in the Admin Panel, shoppers across Uganda can buy them immediately.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="inline-flex items-center gap-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>List Your First Product</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Seller Inventory Summary KPIs */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div className="bg-white border border-[#EDEDED] rounded p-3">
                        <p className="text-[11px] text-[#75757A]">Live on Store</p>
                        <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                          {metrics.live}
                        </p>
                      </div>
                      <div className="bg-white border border-[#EDEDED] rounded p-3">
                        <p className="text-[11px] text-[#75757A]">Under Review</p>
                        <p className="text-lg font-extrabold text-amber-600 tabular-nums mt-0.5">
                          {metrics.pending}
                        </p>
                      </div>
                      <div className="bg-white border border-[#EDEDED] rounded p-3">
                        <p className="text-[11px] text-[#75757A]">Needs Changes</p>
                        <p className="text-lg font-extrabold text-rose-600 tabular-nums mt-0.5">
                          {metrics.rejected}
                        </p>
                      </div>
                      <div className="bg-white border border-[#EDEDED] rounded p-3">
                        <p className="text-[11px] text-[#75757A]">Total Stock Units</p>
                        <p className="text-lg font-extrabold text-[#282828] tabular-nums mt-0.5">
                          {metrics.totalUnits}
                        </p>
                      </div>
                      <div className="bg-white border border-[#EDEDED] rounded p-3 col-span-2 sm:col-span-1">
                        <p className="text-[11px] text-[#75757A]">Inventory Value</p>
                        <p className="text-sm sm:text-base font-extrabold text-[#282828] tabular-nums mt-0.5 truncate">
                          {formatUGX(metrics.catalogValue)}
                        </p>
                      </div>
                    </div>

                    {/* Filter & Search Toolbar */}
                    <div className="bg-white border border-[#EDEDED] rounded p-2.5 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        {([
                          { id: 'all', label: 'All' },
                          { id: 'pending', label: 'Under Review' },
                          { id: 'approved', label: 'Live' },
                          { id: 'paused', label: 'Paused' },
                          { id: 'rejected', label: 'Rejected' },
                        ] as const).map((pill) => {
                          const count =
                            pill.id === 'all'
                              ? myListings.length
                              : myListings.filter((l) => l.status === pill.id).length;
                          const active = statusFilter === pill.id;
                          return (
                            <button
                              key={pill.id}
                              type="button"
                              onClick={() => setStatusFilter(pill.id)}
                              className={`px-2.5 py-1.5 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#DC2626] text-white'
                                  : 'text-[#52525B] hover:bg-[#F4F4F5]'
                              }`}
                            >
                              {pill.label} ({count})
                            </button>
                          );
                        })}
                      </div>
                      <div className="relative flex-1 min-w-[180px] sm:max-w-[230px]">
                        <Search className="w-3.5 h-3.5 text-[#75757A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          value={listingSearch}
                          onChange={(e) => setListingSearch(e.target.value)}
                          placeholder="Search my products..."
                          className="w-full h-8 pl-8 pr-2.5 text-xs border border-[#E4E4E7] rounded focus:outline-none focus:border-[#DC2626]"
                        />
                      </div>
                    </div>

                    {/* Listings */}
                    {filteredListings.length === 0 ? (
                      <div className="bg-white rounded-md border border-[#EDEDED] p-8 text-center text-xs text-[#75757A]">
                        No listings match this filter.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredListings.map((item) => {
                          const extraPhotosCount = Math.max(0, (item.images?.length || 1) - 1);
                          return (
                            <div
                              key={item.id}
                              className="bg-white rounded-md border border-[#EDEDED] p-3.5 space-y-2.5"
                            >
                              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="relative shrink-0">
                                    {item.image ? (
                                      <img
                                        src={item.image}
                                        alt={item.name}
                                        referrerPolicy="no-referrer"
                                        className="w-16 h-16 rounded object-cover bg-[#F7F7F8] border border-[#EDEDED]"
                                      />
                                    ) : (
                                      <div className="w-16 h-16 rounded bg-[#F7F7F8] border border-[#EDEDED] text-[#75757A] flex items-center justify-center">
                                        <Store className="w-5 h-5" />
                                      </div>
                                    )}
                                    {extraPhotosCount > 0 && (
                                      <span className="absolute -bottom-1 -right-1 bg-[#282828] text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                        +{extraPhotosCount}
                                      </span>
                                    )}
                                  </div>

                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 text-[11px] mb-0.5">
                                      {item.status === 'approved' && (
                                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                          <CheckCircle2 className="w-3.5 h-3.5" /> Live on Store
                                        </span>
                                      )}
                                      {item.status === 'pending' && (
                                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                          <Clock className="w-3.5 h-3.5" /> Under Review (Admin Approval Needed)
                                        </span>
                                      )}
                                      {item.status === 'paused' && (
                                        <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                                          <PauseCircle className="w-3.5 h-3.5" /> Paused
                                        </span>
                                      )}
                                      {item.status === 'rejected' && (
                                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                                          <XCircle className="w-3.5 h-3.5" /> Rejected by Admin
                                        </span>
                                      )}
                                      <span className="text-[#75757A]">
                                        · {item.category} ·{' '}
                                        {categoryUsesAudience(item.category)
                                          ? item.audience
                                          : item.brand}
                                      </span>
                                    </div>

                                    <h4 className="font-semibold text-sm text-[#282828] truncate">
                                      {item.name}
                                    </h4>
                                    <p className="text-xs text-[#75757A] tabular-nums mt-0.5">
                                      <strong className="text-[#282828]">{formatUGX(item.price)}</strong>
                                      {item.negotiable && (
                                        <span className="ml-1.5 text-[10px] font-semibold text-emerald-700">
                                          (Negotiable)
                                        </span>
                                      )}
                                      {' · '}
                                      Stock: <strong>{item.stock}</strong> · {item.condition} · {item.city}
                                    </p>
                                    {item.variants && item.variants.length > 0 && (
                                      <p className="text-[11px] text-[#75757A] mt-0.5 truncate">
                                        Options: {item.variants.map((v) => v.label).join(', ')}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-center">
                                  {(item.status === 'approved' || item.status === 'paused') && (
                                    <div className="inline-flex items-center border border-[#EDEDED] rounded overflow-hidden text-[11px]">
                                      <button
                                        type="button"
                                        onClick={() => onUpdateStock(item.id, Math.max(0, item.stock - 1))}
                                        disabled={item.stock <= 0}
                                        className="px-2 py-1.5 hover:bg-[#F4F4F5] disabled:opacity-40 cursor-pointer"
                                        title="Decrease stock by 1"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="px-2 font-semibold tabular-nums text-[#282828]">
                                        {item.stock}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onUpdateStock(item.id, item.stock + 5)}
                                        className="px-2 py-1.5 hover:bg-[#F4F4F5] cursor-pointer text-emerald-700 font-semibold"
                                        title="Restock +5"
                                      >
                                        +5
                                      </button>
                                    </div>
                                  )}

                                  {(item.status === 'approved' || item.status === 'paused') && (
                                    <button
                                      type="button"
                                      onClick={() => onTogglePause(item)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#EDEDED] hover:border-[#DC2626] rounded text-xs font-medium text-[#282828] cursor-pointer"
                                    >
                                      {item.status === 'paused' ? (
                                        <>
                                          <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                                          <span>Resume</span>
                                        </>
                                      ) : (
                                        <>
                                          <PauseCircle className="w-3.5 h-3.5 text-red-600" />
                                          <span>Pause</span>
                                        </>
                                      )}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => populateFormFromListing(item, false)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded text-xs font-semibold cursor-pointer ${
                                      item.status === 'rejected'
                                        ? 'border-[#DC2626] bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                                        : 'border-[#EDEDED] hover:border-[#DC2626] text-[#282828]'
                                    }`}
                                    title={item.status === 'rejected' ? 'Edit & Resubmit' : 'Edit listing (re-submits for review)'}
                                  >
                                    {item.status === 'rejected' ? (
                                      <>
                                        <RefreshCw className="w-3.5 h-3.5" />
                                        <span>Edit & Resubmit</span>
                                      </>
                                    ) : (
                                      <Pencil className="w-3.5 h-3.5" />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => populateFormFromListing(item, true)}
                                    className="p-2 border border-[#EDEDED] hover:border-[#DC2626] rounded text-[#282828] cursor-pointer"
                                    title="Duplicate as new listing"
                                    aria-label="Duplicate listing"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>

                                  {confirmDeleteId === item.id ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteListing(item.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="px-2.5 py-1.5 bg-rose-600 text-white rounded text-[11px] font-bold cursor-pointer"
                                    >
                                      Confirm Delete
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(item.id)}
                                      className="p-2 border border-[#EDEDED] hover:bg-rose-50 hover:border-rose-200 rounded text-rose-600 cursor-pointer"
                                      aria-label="Delete listing"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {item.status === 'pending' && (
                                <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-[11px] text-amber-900 flex items-center gap-2">
                                  <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                                  <span>
                                    This product is currently <strong>Under Review</strong> and hidden from shoppers until approved in the UGASHOPA Admin Panel.
                                  </span>
                                </div>
                              )}

                              {item.status === 'rejected' && (
                                <div className="bg-rose-50 border border-rose-200 rounded px-3 py-2 text-[11px] text-rose-800 flex items-start gap-2">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                                  <div>
                                    <strong>Admin Review Note:</strong>{' '}
                                    {item.reviewNote || 'Listing did not meet marketplace guidelines. Update details or photos and click Edit & Resubmit.'}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="bg-white rounded-md border border-[#EDEDED] p-5 space-y-5 text-xs"
                >
                  {/* Mandatory Review Notice */}
                  <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="text-[11px] leading-relaxed">
                      <strong>Review Policy:</strong> All submitted or edited seller products remain{' '}
                      <strong>Under Review</strong> and will not appear publicly until approved by the UGASHOPA Admin team. (Stock-only &amp; Pause updates on approved products apply immediately.)
                    </div>
                  </div>

                  {errorMsg && (
                    <div
                      ref={errorBannerRef}
                      className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded text-xs font-medium"
                    >
                      {errorMsg}
                    </div>
                  )}

                  {/* Seller Identity & Product Title */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">
                        Your Shop / Seller Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={sellerName}
                        onChange={(e) => setSellerName(e.target.value)}
                        placeholder="e.g. Nakato Boutique Kampala"
                        className="w-full h-9 px-3 border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">
                        Seller WhatsApp Number (For Customer Confirmation)
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-[#75757A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          required
                          maxLength={30}
                          value={sellerPhone}
                          onChange={(e) => setSellerPhone(e.target.value)}
                          placeholder="e.g. +256 772 000000"
                          className="w-full h-9 pl-8 pr-3 border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                        />
                      </div>
                      <p className="text-[10px] text-[#75757A] mt-0.5">
                        Customers use this WhatsApp number to confirm their orders directly with you.
                      </p>
                    </div>
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">
                        Product Title
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={
                          category === 'Houses'
                            ? 'e.g. 4-Bedroom Bungalow for Sale in Kira / Wakiso'
                            : category === 'Rentals'
                              ? 'e.g. 2-Bedroom Self-Contained Apartment in Ntinda'
                              : category === 'Plots'
                                ? 'e.g. 50x100 ft Titled Plot in Gayaza / Entebbe'
                                : category === 'Motels'
                                  ? 'e.g. Cozy Self-Contained Lodge Room — Jinja Road'
                                  : category === 'Hotels'
                                    ? 'e.g. Deluxe Hotel Suite with Breakfast — Kololo'
                                    : category === 'Cars'
                                      ? 'e.g. Toyota Prado TX 2019 / Subaru Forester XT / Mercedes C200'
                                      : category === 'Phones'
                                        ? 'e.g. iPhone 14 Pro Max 256GB / Samsung Galaxy A55 / Nokia 105'
                            : category === 'Wigs & Hair'
                              ? 'e.g. 24-inch Peruvian Bone Straight Human Hair Wig'
                              : category === 'Beauty & Perfumes' || category === 'Skincare & Body Care'
                                ? 'e.g. Lattafa Khamrah 100ml Perfume / Vitamin C Glow Serum'
                                : category === 'Traditional & Cultural Wear'
                                  ? 'e.g. Silk Gomesi with Sash / Embroidered Men Kanzu'
                                  : category === 'Bridal & Occasion Wear'
                                    ? 'e.g. Satin Mermaid Wedding Gown / 3-Piece Tuxedo Suit'
                                    : category === 'Electronics & Gadgets'
                                      ? 'e.g. JBL Flip 6 Speaker / HP EliteBook 840 G6'
                                      : category === 'Home & Living' || category === 'Kitchen & Dining'
                                        ? 'e.g. 6x6 Egyptian Cotton Beddings / Heavy Duty Blender'
                                        : category === 'Handbags & Backpacks'
                                          ? 'e.g. Leather Office Tote Bag / Anti-Theft Laptop Backpack'
                                          : category === 'Gifts & Hampers'
                                            ? 'e.g. Luxury Perfume & Chocolate Gift Hamper'
                                            : "e.g. Men's Gold Leather Watch"
                        }
                        className="w-full h-9 px-3 border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                      />
                    </div>
                  </div>

                  {/* Classification */}
                  <div
                    className={`grid grid-cols-2 gap-3 ${
                      categoryUsesAudience(category) ||
                      getCompaniesForCategory(category).length > 0
                        ? 'sm:grid-cols-4'
                        : 'sm:grid-cols-3'
                    }`}
                  >
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">Category</label>
                      <select
                        value={category}
                        onChange={(e) => {
                          const nextCat = e.target.value;
                          setCategory(nextCat);
                          if (!categoryUsesAudience(nextCat)) {
                            setAudience('Unisex');
                          }
                        }}
                        className="w-full h-9 px-2.5 border border-[#C7C7CD] rounded bg-white"
                      >
                        {SELLER_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {categoryUsesAudience(category) ? (
                      <div>
                        <label className="font-semibold text-[#282828] block mb-1">For</label>
                        <select
                          value={audience}
                          onChange={(e) => setAudience(e.target.value as ProductAudience)}
                          className="w-full h-9 px-2.5 border border-[#C7C7CD] rounded bg-white"
                        >
                          <option value="Ladies">Ladies</option>
                          <option value="Men">Men</option>
                          <option value="Unisex">Unisex</option>
                        </select>
                      </div>
                    ) : getCompaniesForCategory(category).length > 0 ? (
                      <div>
                        <label className="font-semibold text-[#282828] block mb-1">
                          {getCompanyLabelForCategory(category)}
                        </label>
                        <select
                          value={
                            getCompaniesForCategory(category).includes(brand)
                              ? brand
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) setBrand(e.target.value);
                          }}
                          className="w-full h-9 px-2.5 border border-[#C7C7CD] rounded bg-white"
                        >
                          <option value="">Select company...</option>
                          {getCompaniesForCategory(category).map((company) => (
                            <option key={company} value={company}>
                              {company}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">Condition</label>
                      <select
                        value={condition}
                        onChange={(e) =>
                          setCondition(e.target.value as 'Brand New' | 'Handmade' | 'Pre-Loved')
                        }
                        className="w-full h-9 px-2.5 border border-[#C7C7CD] rounded bg-white"
                      >
                        <option value="Brand New">Brand New</option>
                        <option value="Handmade">Handmade</option>
                        <option value="Pre-Loved">Pre-Loved / UK Used</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">Dispatch City</label>
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full h-9 px-2.5 border border-[#C7C7CD] rounded bg-white"
                      >
                        {UGANDA_DELIVERY_RATES.map((r) => (
                          <option key={r.city} value={r.city}>
                            {r.city}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* All Types of Phones Helper */}
                  {category === 'Phones' && (
                    <div className="p-3.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded space-y-3">
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-[#DC2626]" />
                        <span className="font-bold text-[#282828]">
                          All Types of Phones Supported — Pick Phone Type &amp; Brand
                        </span>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold text-[#52525B] mb-1.5">
                          Phone Type (click to add to specs):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {PHONE_TYPES.map((typeLabel) => (
                            <button
                              key={typeLabel}
                              type="button"
                              onClick={() =>
                                setMaterial((prev) => {
                                  if (!prev.trim()) return typeLabel;
                                  if (prev.toLowerCase().includes(typeLabel.toLowerCase())) return prev;
                                  return `${typeLabel} · ${prev}`.slice(0, 100);
                                })
                              }
                              className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                                material.includes(typeLabel)
                                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                                  : 'bg-white text-[#282828] border-[#E4E4E7] hover:border-[#DC2626]'
                              }`}
                            >
                              {typeLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold text-[#52525B] mb-1.5">
                          Phone Brand (or type any brand below):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {PHONE_BRANDS.map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => setBrand(b)}
                              className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                                brand === b
                                  ? 'bg-[#282828] text-white border-[#282828]'
                                  : 'bg-white text-[#282828] border-[#E4E4E7] hover:border-[#282828]'
                              }`}
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* All Types of Cars Helper */}
                  {category === 'Cars' && (
                    <div className="p-3.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded space-y-3">
                      <div className="flex items-center gap-2">
                        <Car className="w-4 h-4 text-[#DC2626]" />
                        <span className="font-bold text-[#282828]">
                          All Types of Cars Supported — Pick Body Type &amp; Brand
                        </span>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold text-[#52525B] mb-1.5">
                          Car Type (click to add to specs):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {CAR_TYPES.map((typeLabel) => (
                            <button
                              key={typeLabel}
                              type="button"
                              onClick={() =>
                                setMaterial((prev) => {
                                  if (!prev.trim()) return typeLabel;
                                  if (prev.toLowerCase().includes(typeLabel.toLowerCase())) return prev;
                                  return `${typeLabel} · ${prev}`.slice(0, 100);
                                })
                              }
                              className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                                material.includes(typeLabel)
                                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                                  : 'bg-white text-[#282828] border-[#E4E4E7] hover:border-[#DC2626]'
                              }`}
                            >
                              {typeLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold text-[#52525B] mb-1.5">
                          Car Make / Brand (or type any brand below):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {CAR_BRANDS.map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => setBrand(b)}
                              className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                                brand === b
                                  ? 'bg-[#282828] text-white border-[#282828]'
                                  : 'bg-white text-[#282828] border-[#E4E4E7] hover:border-[#282828]'
                              }`}
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Houses / Rentals / Plots / Motels / Hotels Helper */}
                  {PROPERTY_CATEGORY_IDS.includes(category as (typeof PROPERTY_CATEGORY_IDS)[number]) && (
                    <div className="p-3.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded space-y-2.5">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#DC2626]" />
                        <span className="font-bold text-[#282828]">
                          {category === 'Houses'
                            ? 'Houses for Sale — Pick House Type'
                            : category === 'Rentals'
                              ? 'Rentals — Pick Rental Unit Type'
                              : category === 'Plots'
                                ? 'Plots & Land — Pick Plot Size or Land Tenure'
                                : category === 'Motels'
                                  ? 'Motels & Lodges — Pick Room Type'
                                  : 'Hotels — Pick Room or Stay Package'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#52525B]">
                        Click to add to your property / stay details:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(PROPERTY_TYPES_BY_CATEGORY[category] || []).map((typeLabel) => (
                          <button
                            key={typeLabel}
                            type="button"
                            onClick={() =>
                              setMaterial((prev) => {
                                if (!prev.trim()) return typeLabel;
                                if (prev.toLowerCase().includes(typeLabel.toLowerCase())) return prev;
                                return `${typeLabel} · ${prev}`.slice(0, 100);
                              })
                            }
                            className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                              material.includes(typeLabel)
                                ? 'bg-[#DC2626] text-white border-[#DC2626]'
                                : 'bg-white text-[#282828] border-[#E4E4E7] hover:border-[#DC2626]'
                            }`}
                          >
                            {typeLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pricing & Stock */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">
                        {PROPERTY_CATEGORY_IDS.includes(category as (typeof PROPERTY_CATEGORY_IDS)[number])
                          ? 'Agency / Property / Hotel Name'
                          : category === 'Cars'
                            ? 'Car Make / Brand'
                            : category === 'Phones'
                              ? 'Phone Brand'
                              : 'Brand'}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder={
                          PROPERTY_CATEGORY_IDS.includes(category as (typeof PROPERTY_CATEGORY_IDS)[number])
                            ? 'e.g. Owner Direct / Property Agency / Hotel Name'
                            : category === 'Cars'
                              ? 'e.g. Toyota, Mercedes-Benz, Subaru, Nissan'
                              : category === 'Phones'
                                ? 'e.g. Samsung, Apple iPhone, Tecno, Itel'
                                : 'Optional brand'
                        }
                        className="w-full h-9 px-3 border border-[#C7C7CD] rounded"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">
                        Selling Price (UGX)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        placeholder="e.g. 50000"
                        value={price > 0 ? String(price) : ''}
                        onChange={(e) => {
                          const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                          setPrice(clean ? Math.min(100000000, Number(clean)) : 0);
                        }}
                        className="w-full h-9 px-3 border border-[#C7C7CD] rounded tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">Stock Qty</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={stock > 0 ? String(stock) : ''}
                        onChange={(e) => {
                          const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                          setStock(clean ? Math.min(10000, Number(clean)) : 0);
                        }}
                        className="w-full h-9 px-3 border border-[#C7C7CD] rounded tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Material / Phone Specs, Delivery Option & Negotiable */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">
                        {PROPERTY_CATEGORY_IDS.includes(category as (typeof PROPERTY_CATEGORY_IDS)[number])
                          ? 'Property / Stay Details (Location, Size, Rooms, Amenities)'
                          : category === 'Cars'
                            ? 'Car Type & Specs (Year, Engine, Transmission, Mileage, Fuel)'
                            : category === 'Phones'
                              ? 'Phone Type & Specs (Storage, RAM, SIM, Battery)'
                              : 'Material / Fit Details (Optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={material}
                        onChange={(e) => setMaterial(e.target.value)}
                        placeholder={
                          category === 'Plots'
                            ? 'e.g. 50x100 ft · Mailo Title · Near Tarmac · Ready to Build'
                            : category === 'Houses'
                              ? 'e.g. 4 Bed, 3 Bath · 20 Decimals · Compound · Tiled'
                              : category === 'Rentals'
                                ? 'e.g. 2 Bed Self-Contained · Monthly Rent · Parking · Water'
                                : category === 'Motels' || category === 'Hotels'
                                  ? 'e.g. Per Night · Self-Contained · Wi-Fi · Breakfast · Parking'
                                  : category === 'Cars'
                                    ? 'e.g. SUV / 4x4 · 2019 · 2700cc Petrol · Automatic · 65,000 km'
                                    : category === 'Phones'
                                      ? 'e.g. Smartphone · 128GB / 8GB RAM · Dual SIM · Battery 94%'
                                      : 'e.g. Genuine leather strap, silk blend, glass beads'
                        }
                        className="w-full h-9 px-3 border border-[#C7C7CD] rounded"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#282828] block mb-1">
                        Delivery Option
                      </label>
                      <select
                        value={deliveryOption}
                        onChange={(e) => setDeliveryOption(e.target.value)}
                        className="w-full h-9 px-2.5 border border-[#C7C7CD] rounded bg-white"
                      >
                        {DELIVERY_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={negotiable}
                      onChange={(e) => setNegotiable(e.target.checked)}
                      className="accent-[#DC2626]"
                    />
                    <span className="font-medium text-[#282828]">
                      Price is negotiable / Open to reasonable buyer offers
                    </span>
                  </label>

                  {/* Multi-Photo Upload */}
                  <div className="p-3.5 bg-[#FAFAFA] border border-[#EDEDED] rounded space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#282828]">
                          Product Photos ({images.length}/5)
                        </span>
                        <p className="text-[11px] text-[#75757A]">
                          Upload up to 5 of your own product photos (at least 1 required).
                        </p>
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
                          disabled={images.length >= 5}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#282828] hover:bg-black disabled:opacity-50 text-white font-semibold rounded cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Photos</span>
                        </button>
                      </div>
                    </div>

                    {/* Selected Photos Strip / Empty Upload Prompt */}
                    {images.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {images.map((url, idx) => (
                          <div
                            key={`${url.slice(0, 40)}-${idx}`}
                            className="relative rounded border border-[#EDEDED] bg-white overflow-hidden group"
                          >
                            <img
                              src={url}
                              alt={`Product photo ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-24 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              aria-label="Remove photo"
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer hover:bg-rose-700"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="w-full border border-dashed border-[#C7C7CD] hover:border-[#DC2626] bg-white rounded-md py-6 px-4 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-6 h-6 text-[#75757A]" />
                        <span className="text-xs font-semibold text-[#282828]">
                          Click to upload your own product photos
                        </span>
                        <span className="text-[11px] text-[#75757A]">
                          Add 1 to 5 clear photos from your phone or computer
                        </span>
                      </button>
                    )}

                    {/* Add by URL */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="Or paste your image URL and click Add Photo..."
                        className="flex-1 h-9 px-3 border border-[#C7C7CD] rounded bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        disabled={!urlInput.trim() || images.length >= 5}
                        className="px-3 h-9 border border-[#C7C7CD] hover:border-[#DC2626] bg-white rounded font-semibold text-[#282828] disabled:opacity-40 cursor-pointer"
                      >
                        Add Photo
                      </button>
                    </div>
                  </div>

                  {/* Sizes & Color Variants Builder */}
                  <div className="p-3.5 bg-[#FAFAFA] border border-[#EDEDED] rounded space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#282828] inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-[#DC2626]" />
                          {PROPERTY_CATEGORY_IDS.includes(category as (typeof PROPERTY_CATEGORY_IDS)[number])
                            ? 'Bedrooms / Room Type / Amenities (Optional)'
                            : category === 'Cars'
                              ? 'Transmission / Fuel / Color Options (Optional)'
                              : category === 'Phones'
                                ? 'Storage / Color / SIM Options (Optional)'
                                : 'Sizes / Color Options (Optional)'}
                        </span>
                        <p className="text-[11px] text-[#75757A]">
                          {PROPERTY_CATEGORY_IDS.includes(category as (typeof PROPERTY_CATEGORY_IDS)[number])
                            ? 'Highlight bedroom count, room types, or included amenities.'
                            : category === 'Cars'
                              ? 'Let buyers see transmission, fuel type, or available car colors.'
                              : category === 'Phones'
                                ? 'Let buyers choose phone storage, color, or SIM option.'
                                : 'Let buyers choose sizes or colors on your product page.'}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(PROPERTY_CATEGORY_IDS.includes(category as (typeof PROPERTY_CATEGORY_IDS)[number])
                          ? PROPERTY_VARIANT_PRESETS
                          : category === 'Cars'
                            ? CAR_VARIANT_PRESETS
                            : category === 'Phones'
                              ? PHONE_VARIANT_PRESETS
                              : VARIANT_PRESETS
                        ).map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setVariants(preset.items)}
                            className="px-2 py-1 bg-white border border-[#E4E4E7] hover:border-[#DC2626] rounded text-[10px] font-semibold text-[#282828] cursor-pointer"
                          >
                            + {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={variantLabelInput}
                        onChange={(e) => setVariantLabelInput(e.target.value)}
                        placeholder="Option label (e.g. M, EU 40, Emerald)"
                        className="flex-1 min-w-[160px] h-8 px-2.5 border border-[#C7C7CD] rounded bg-white"
                      />
                      <input
                        type="text"
                        maxLength={20}
                        value={variantColorInput}
                        onChange={(e) => setVariantColorInput(e.target.value)}
                        placeholder="Color hex (optional e.g. #DC2626)"
                        className="w-44 h-8 px-2.5 border border-[#C7C7CD] rounded bg-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddVariant}
                        disabled={!variantLabelInput.trim()}
                        className="px-3 h-8 bg-[#282828] text-white rounded font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Add Option
                      </button>
                    </div>

                    {variants.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {variants.map((v, idx) => (
                          <span
                            key={v.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#E4E4E7] rounded text-[11px] font-medium text-[#282828]"
                          >
                            {v.swatch && (
                              <span
                                className="w-3 h-3 rounded-full border border-black/15"
                                style={{ backgroundColor: v.swatch }}
                              />
                            )}
                            <span>{v.label}</span>
                            <button
                              type="button"
                              onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-[#75757A] hover:text-rose-600 cursor-pointer"
                              aria-label={`Remove ${v.label}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Description */}
                  <div>
                    <label className="font-semibold text-[#282828] block mb-1">
                      Description &amp; Customer Notes
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={5}
                      maxLength={1000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe fit, quality, exact measurements, packaging, or delivery details..."
                      className="w-full p-3 border border-[#C7C7CD] rounded focus:outline-none focus:border-[#DC2626]"
                    />
                  </div>

                  <div className="pt-2 border-t border-[#EDEDED] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        setTab('listings');
                      }}
                      className="px-4 py-2 border border-[#C7C7CD] rounded text-[#282828] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-6 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold uppercase tracking-wider rounded cursor-pointer"
                    >
                      {saving
                        ? 'Submitting for Review...'
                        : editingId
                          ? 'Save & Submit for Review'
                          : 'Submit Product for Review'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
