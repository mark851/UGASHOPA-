import { CityDeliveryRate, MediaAsset, Product, ProductReview, PromoVoucher } from '../types';

export const WHATSAPP_NUMBER = '256775803896';

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  filterCategory: string;
  onlyFlash?: boolean;
  image: string;
  accentBg: string;
}

export interface StoreCategory {
  id: string;
  name: string;
  shortLabel: string;
  iconName: string;
}

export function formatUGX(amount: number): string {
  return `UGX ${Math.round(amount).toLocaleString('en-US')}`;
}

export const CATEGORIES: StoreCategory[] = [
  { id: 'All', name: 'All Categories', shortLabel: 'All', iconName: 'LayoutGrid' },
  { id: 'Acrylic Beads', name: 'Acrylic Beads', shortLabel: 'Acrylic', iconName: 'Layers' },
  { id: 'Auto & Tools', name: 'Auto & Tools', shortLabel: 'Tools', iconName: 'Wrench' },
  { id: 'Bag Beads', name: 'Bag Beads', shortLabel: 'Bag Beads', iconName: 'Gem' },
  { id: 'Bags & Backpacks', name: 'Bags & Backpacks', shortLabel: 'Backpacks', iconName: 'Briefcase' },
  { id: 'Cars', name: 'Cars & Vehicles', shortLabel: 'Cars', iconName: 'Car' },
  { id: 'Clothes', name: 'Clothes', shortLabel: 'Clothes', iconName: 'Shirt' },
  { id: 'Crystal Beads', name: 'Crystal Beads', shortLabel: 'Crystal', iconName: 'Sparkles' },
  { id: 'Custom Orders', name: 'Custom Orders', shortLabel: 'Custom', iconName: 'Wand2' },
  { id: 'Earrings & Necklaces', name: 'Earrings & Necklaces', shortLabel: 'Jewelry', iconName: 'Sparkles' },
  { id: 'Electronics', name: 'Electronics', shortLabel: 'Tech', iconName: 'Laptop' },
  { id: 'Gifts & Stationery', name: 'Gifts & Stationery', shortLabel: 'Gifts', iconName: 'Gift' },
  { id: 'Groceries & Health', name: 'Groceries & Health', shortLabel: 'Groceries', iconName: 'ShoppingBasket' },
  { id: 'Handmade Bags', name: 'Handmade Bags', shortLabel: 'Bags', iconName: 'ShoppingBag' },
  { id: 'Hotels', name: 'Hotels', shortLabel: 'Hotels', iconName: 'Building2' },
  { id: 'Houses', name: 'Houses for Sale', shortLabel: 'Houses', iconName: 'Home' },
  { id: 'Kids & Home', name: 'Kids & Home', shortLabel: 'Home', iconName: 'Home' },
  { id: 'Kitchen & Dining', name: 'Kitchen & Dining', shortLabel: 'Kitchen', iconName: 'Utensils' },
  { id: 'Motels', name: 'Motels & Lodges', shortLabel: 'Motels', iconName: 'BedDouble' },
  { id: 'Pearl Beads', name: 'Pearl Beads', shortLabel: 'Pearls', iconName: 'CircleDot' },
  { id: 'Phones', name: 'Phones', shortLabel: 'Phones', iconName: 'Smartphone' },
  { id: 'Plots', name: 'Plots & Land', shortLabel: 'Plots', iconName: 'MapPin' },
  { id: 'Rentals', name: 'Rentals', shortLabel: 'Rentals', iconName: 'KeyRound' },
  { id: 'Shoes', name: 'Shoes', shortLabel: 'Shoes', iconName: 'Footprints' },
  { id: 'Traditional & Bridal', name: 'Traditional & Bridal', shortLabel: 'Bridal', iconName: 'Crown' },
  { id: 'Watches', name: 'Watches', shortLabel: 'Watches', iconName: 'Watch' },
  { id: 'Wigs & Beauty', name: 'Wigs & Beauty', shortLabel: 'Beauty', iconName: 'Droplets' },
];

/**
 * Categories where Ladies / Men / Unisex applies (clothes, shoes, fashion accessories, wearables).
 * Categories NOT in this list (Cars, Phones, Electronics, Houses, Rentals, Plots, Motels, Hotels, etc.)
 * hide Ladies / Men / Unisex and show company/brand pickers instead.
 */
export const AUDIENCE_CATEGORIES: string[] = [
  'Handmade Bags',
  'Custom Orders',
  'Clothes',
  'Traditional & Bridal',
  'Shoes',
  'Bags & Backpacks',
  'Watches',
  'Earrings & Necklaces',
  'Wigs & Beauty',
];

export function categoryUsesAudience(category?: string): boolean {
  if (!category) return false;
  return AUDIENCE_CATEGORIES.includes(category);
}

export const CATEGORY_COMPANIES: Record<string, string[]> = {
  Cars: [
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
  ],
  Phones: [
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
  ],
  Electronics: [
    'Samsung',
    'Apple',
    'LG',
    'Sony',
    'Hisense',
    'HP',
    'Dell',
    'Lenovo',
    'JBL',
    'TCL',
    'Philips',
    'Bosch',
  ],
  'Auto & Tools': [
    'Toyota',
    'Bosch',
    'Makita',
    'DeWalt',
    'Michelin',
    'Shell',
    'Castrol',
    'TotalEnergies',
    'Subaru',
    'Nissan',
    'Honda',
    'Isuzu',
  ],
};

export function getCompaniesForCategory(category?: string): string[] {
  if (!category) return [];
  return CATEGORY_COMPANIES[category] || [];
}

export function getCompanyLabelForCategory(category?: string): string {
  switch (category) {
    case 'Cars':
      return 'Car Make / Company';
    case 'Phones':
      return 'Phone Company / Brand';
    case 'Electronics':
      return 'Company / Brand';
    case 'Auto & Tools':
      return 'Brand / Company';
    case 'Houses':
    case 'Rentals':
    case 'Plots':
      return 'Agency / Developer';
    case 'Motels':
    case 'Hotels':
      return 'Hotel / Lodge Group';
    default:
      return 'Company / Brand';
  }
}

export const UGANDA_DELIVERY_RATES: CityDeliveryRate[] = [
  { city: 'Kampala', bodaFee: 5000, taxiFee: 3000, eta: 'Same Day (2–5 hrs)' },
  { city: 'Wakiso', bodaFee: 8000, taxiFee: 5000, eta: 'Same Day (3–6 hrs)' },
  { city: 'Entebbe', bodaFee: 15000, taxiFee: 8000, eta: 'Same / Next Day' },
  { city: 'Mukono', bodaFee: 12000, taxiFee: 6000, eta: 'Same / Next Day' },
  { city: 'Jinja', bodaFee: 20000, taxiFee: 10000, eta: '1–2 Days' },
  { city: 'Mbarara', bodaFee: 30000, taxiFee: 15000, eta: '1–2 Days' },
  { city: 'Gulu', bodaFee: 35000, taxiFee: 18000, eta: '2–3 Days' },
  { city: 'Mbale', bodaFee: 28000, taxiFee: 12000, eta: '1–2 Days' },
  { city: 'Fort Portal', bodaFee: 32000, taxiFee: 15000, eta: '2–3 Days' },
  { city: 'Lira', bodaFee: 35000, taxiFee: 18000, eta: '2–3 Days' },
];

export const VOUCHERS: PromoVoucher[] = [
  {
    code: 'DORAH10',
    title: '10% Off Your Order',
    description: 'Save 10% on orders of UGX 50,000 or more across Uganda.',
    discountType: 'percent',
    value: 10,
    minSubtotal: 50000,
  },
];

export const HERO_SLIDES: HeroSlide[] = [
  {
    "id": "flash",
    "eyebrow": "JUMIA-STYLE FLASH DEALS · UP TO 30% OFF",
    "title": "Beaded Bags & Atelier Supplies",
    "subtitle": "Handcrafted clutches, bridal pearl bags, crystal assortments & gold hardware delivered across Uganda.",
    "ctaLabel": "Shop Flash Sales",
    "filterCategory": "All",
    "onlyFlash": true,
    "image": "/images/uploaded/banner_flash_sale_1797285138497.jpg",
    "accentBg": "from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent"
  },
  {
    "id": "slide-1797623411525",
    "eyebrow": "SEASONAL PROMOTION",
    "title": "Featured Fashion & Atelier Collection",
    "subtitle": "Highlight flsh deals, new arrivals, or wholesale maker packs.",
    "ctaLabel": "Shop Now",
    "filterCategory": "All",
    "image": "/images/uploaded/u_aa85210b43ac.jpg",
    "accentBg": "from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent"
  },
  {
    "id": "beads",
    "eyebrow": "OFFICIAL UGASHOPA STORE",
    "title": "Curated Bag Beads & Maker Kits",
    "subtitle": "High-luster acrylic, pearl, crystal & seed beads packaged for professional bag weavers and hobbyists.",
    "ctaLabel": "Explore Bag Beads",
    "filterCategory": "Bag Beads",
    "image": "/images/hero-beads.jpg",
    "accentBg": "from-[#282018]/85 via-[#282018]/45 to-transparent"
  },
  {
    "id": "slide-1797623863869",
    "eyebrow": "UGANDA SHOPPING ONLINE ",
    "title": "Featured Fashion & Atelier Collection",
    "subtitle": "Highlight flash deals, new arrivals, or wholesale maker packs.",
    "ctaLabel": "Shop Now",
    "filterCategory": "All",
    "image": "/images/hero-beads.jpg",
    "accentBg": "from-[#1C1B1A]/85 via-[#1C1B1A]/50 to-transparent"
  },
  {
    "id": "bridal",
    "eyebrow": "NEW BRIDAL & EVENING ARRIVALS",
    "title": "Ivory Pearl & Champagne Clutches",
    "subtitle": "Signature hand-threaded bridal handbags and crystal statement sets ready for same-day Kampala dispatch.",
    "ctaLabel": "Shop Pearls & Bridal",
    "filterCategory": "Pearl Beads",
    "image": "/images/uploaded/product_bridal_pearl_bag_1797285137184.jpg",
    "accentBg": "from-[#231D16]/80 via-[#231D16]/40 to-transparent"
  }
];

export const PRODUCTS: Product[] = [
  {
    "id": "1797631343916",
    "name": "Mixed White & Yellow Bead Bag",
    "brand": "UGASHOPA",
    "category": "Bag Beads",
    "price": 40000,
    "image": "/images/uploaded/u_b0afb6871660.jpg",
    "images": [
      "/images/uploaded/u_b0afb6871660.jpg"
    ],
    "description": "",
    "specs": [
      {
        "label": "Origin",
        "value": "Kampala Atelier"
      }
    ],
    "rating": 4.8,
    "reviewCount": 0,
    "stock": 20,
    "initialStock": 20,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "101",
    "name": "Bead Bag Mixed White & Yellow",
    "brand": "UGASHOPA Atelier",
    "category": "Bag Beads",
    "audience": "Ladies",
    "price": 40000,
    "discountPercent": 22,
    "image": "/images/uploaded/u_c41e6d04df7e.jpg",
    "images": [
      "/images/uploaded/u_c41e6d04df7e.jpg",
      "/images/uploaded/u_f23152c4cbc7.jpg"
    ],
    "description": "Quality Bags",
    "specs": [
      {
        "label": "Pack Weight",
        "value": "500g (approx. 950 beads)"
      },
      {
        "label": "Bead Diameter",
        "value": "8mm & 10mm assorted"
      },
      {
        "label": "Material",
        "value": "High-grade acrylic & resin pearl"
      },
      {
        "label": "Hole Size",
        "value": "1.8mm (fits 0.6mm–0.8mm fishing line)"
      }
    ],
    "variants": [
      {
        "id": "jewel",
        "label": "Jewel & Pearl Mix",
        "swatch": "#0D9488"
      },
      {
        "id": "amber",
        "label": "Warm Amber Gold",
        "swatch": "#D97706"
      },
      {
        "id": "crimson",
        "label": "Ruby Crimson",
        "swatch": "#BE123C"
      }
    ],
    "rating": 4.9,
    "reviewCount": 48,
    "stock": 14,
    "initialStock": 40,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "102",
    "name": "Pearl White Bead Bag",
    "brand": "UGASHOPA Signature",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 70000,
    "discountPercent": 21,
    "image": "/images/uploaded/u_e09dc0984fdf.jpg",
    "images": [
      "/images/uploaded/u_e09dc0984fdf.jpg"
    ],
    "description": "Intricately hand-threaded artisan evening clutch crafted with coral, champagne, and bronze micro-beads on a structured gold kiss-lock frame with detachable chain.",
    "specs": [
      {
        "label": "Dimensions",
        "value": "22cm × 14cm × 6cm"
      },
      {
        "label": "Closure",
        "value": "Beaded kiss-lock brass clasp"
      },
      {
        "label": "Strap",
        "value": "110cm detachable gold chain"
      },
      {
        "label": "Lining",
        "value": "Satin champagne interior"
      }
    ],
    "variants": [
      {
        "id": "coral",
        "label": "Sahara Coral & Gold",
        "swatch": "#EA580C"
      },
      {
        "id": "champagne",
        "label": "Champagne Bronze",
        "swatch": "#B45309"
      }
    ],
    "rating": 4.8,
    "reviewCount": 31,
    "stock": 6,
    "initialStock": 20,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "103",
    "name": "Blue Bead Bag",
    "brand": "UGASHOPA Signature",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 50000,
    "discountPercent": 18,
    "image": "/images/uploaded/u_5209c057a96b.jpg",
    "images": [
      "/images/uploaded/u_5209c057a96b.jpg"
    ],
    "description": "High-refraction emerald, sapphire, and amber faceted crystal beads woven into a structured top-handle mini tote with gold turn-lock clasp.",
    "specs": [
      {
        "label": "Dimensions",
        "value": "19cm × 15cm × 8cm"
      },
      {
        "label": "Bead Cut",
        "value": "10mm 32-facet bicone & round crystal"
      },
      {
        "label": "Hardware",
        "value": "Anti-tarnish gold turn-lock"
      },
      {
        "label": "Includes",
        "value": "Crossbody chain + dust bag"
      }
    ],
    "variants": [
      {
        "id": "emerald",
        "label": "Emerald Multi-Jewel",
        "swatch": "#047857"
      },
      {
        "id": "sapphire",
        "label": "Royal Sapphire",
        "swatch": "#1D4ED8"
      }
    ],
    "rating": 4.9,
    "reviewCount": 27,
    "stock": 9,
    "initialStock": 25,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "104",
    "name": "Pink Bead Bag",
    "brand": "UGASHOPA Bridal",
    "category": "Handmade Bags",
    "price": 60000,
    "discountPercent": 18,
    "image": "/images/uploaded/u_0b7ded5f2dba.jpg",
    "images": [
      "/images/uploaded/u_0b7ded5f2dba.jpg"
    ],
    "description": "Good quality Bags ",
    "specs": [
      {
        "label": "Dimensions",
        "value": "24cm × 19cm × 9cm"
      },
      {
        "label": "Handle",
        "value": "Pearl-studded arch top handle"
      },
      {
        "label": "Finish",
        "value": "Hand-sewn baroque & seed pearls"
      },
      {
        "label": "Care",
        "value": "Includes velvet storage pouch"
      }
    ],
    "variants": [
      {
        "id": "ivory",
        "label": "Ivory & 24k Gold Tone",
        "swatch": "#F5EFE6"
      }
    ],
    "rating": 5,
    "reviewCount": 42,
    "stock": 5,
    "initialStock": 18,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "105",
    "name": "Bead Bag Mixed White & Red",
    "brand": "UGASHOPA Atelier",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 40000,
    "discountPercent": 24,
    "image": "/images/uploaded/u_b17e8e4ff7f1.jpg",
    "images": [
      "/images/uploaded/u_b17e8e4ff7f1.jpg"
    ],
    "description": "Good quality ",
    "specs": [
      {
        "label": "Contents",
        "value": "5 storage jars + 2 brass handles + clasps"
      },
      {
        "label": "Cord Included",
        "value": "100m 0.7mm clear monofilament"
      },
      {
        "label": "Skill Level",
        "value": "Beginner to studio maker"
      },
      {
        "label": "Makes",
        "value": "Up to 2 medium beaded bags"
      }
    ],
    "variants": [
      {
        "id": "complete",
        "label": "5-Jar Complete Studio Kit",
        "swatch": "#C28E4E"
      }
    ],
    "rating": 4.8,
    "reviewCount": 64,
    "stock": 11,
    "initialStock": 35,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "106",
    "name": "Bead Bag White",
    "brand": "UGASHOPA Hardware",
    "category": "Handmade Bags",
    "price": 100000,
    "discountPercent": 22,
    "image": "/images/uploaded/u_52bd8bd33475.jpg",
    "images": [
      "/images/uploaded/u_52bd8bd33475.jpg"
    ],
    "description": "Super quality Bags ",
    "specs": [
      {
        "label": "Plating",
        "value": "18k electroplated brass alloy"
      },
      {
        "label": "Set Pieces",
        "value": "12 hardware pieces + pearl drops"
      },
      {
        "label": "Compatibility",
        "value": "Fits beaded & crochet bags"
      }
    ],
    "variants": [
      {
        "id": "gold",
        "label": "Brushed 18k Gold Tone",
        "swatch": "#CA8A04"
      }
    ],
    "rating": 4.7,
    "reviewCount": 22,
    "stock": 28,
    "initialStock": 50,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "107",
    "name": "Gold Bead Bag",
    "brand": "UGASHOPA Bridal",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 50000,
    "discountPercent": 20,
    "image": "/images/uploaded/u_af4c634f8779.jpg",
    "images": [
      "/images/uploaded/u_af4c634f8779.jpg"
    ],
    "description": "Lustrous 10mm ivory pearl mini bag with reinforced double-stranded nylon weave, brass turn lock, and detachable gold curb chain.",
    "specs": [
      {
        "label": "Dimensions",
        "value": "17cm × 12cm × 7cm"
      },
      {
        "label": "Capacity",
        "value": "Fits smartphone, lipstick & cards"
      },
      {
        "label": "Chain Length",
        "value": "115cm crossbody gold chain"
      }
    ],
    "variants": [
      {
        "id": "ivory-pearl",
        "label": "Classic Bridal Ivory",
        "swatch": "#FAF5EE"
      },
      {
        "id": "blush-pearl",
        "label": "Soft Champagne",
        "swatch": "#E7D5C4"
      }
    ],
    "rating": 4.9,
    "reviewCount": 37,
    "stock": 8,
    "initialStock": 24,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "108",
    "name": "Bead Bag Pearl White",
    "brand": "UGASHOPA Atelier",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 50000,
    "discountPercent": 24,
    "image": "/images/uploaded/u_6680ac1a95af.jpg",
    "images": [
      "/images/uploaded/u_6680ac1a95af.jpg"
    ],
    "description": "Hand made bead Bag good quality ",
    "specs": [
      {
        "label": "Bead Size",
        "value": "3mm (8/0) uniform glass seed beads"
      },
      {
        "label": "Total Count",
        "value": "Approx. 12,000 seed beads"
      },
      {
        "label": "Extras",
        "value": "6 beading needles + 100m 0.2mm cord + clasp"
      }
    ],
    "variants": [
      {
        "id": "jewel-box",
        "label": "5-Tone Jewel Box",
        "swatch": "#1D4ED8"
      }
    ],
    "rating": 4.7,
    "reviewCount": 53,
    "stock": 19,
    "initialStock": 45,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "109",
    "name": "Bead Bag Purple",
    "brand": "UGASHOPA Artisan",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 80000,
    "discountPercent": 17,
    "image": "/images/uploaded/u_acdc4aabc701.jpg",
    "images": [
      "/images/uploaded/u_acdc4aabc701.jpg"
    ],
    "description": "Good quality ",
    "specs": [
      {
        "label": "Dimensions",
        "value": "25cm × 19cm × 10cm"
      },
      {
        "label": "Handles",
        "value": "Resin tortoise-shell D-rings"
      },
      {
        "label": "Material",
        "value": "Polished natural hardwood beads"
      }
    ],
    "variants": [
      {
        "id": "walnut",
        "label": "Walnut & Honey",
        "swatch": "#78350F"
      }
    ],
    "rating": 4.8,
    "reviewCount": 19,
    "stock": 7,
    "initialStock": 16,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "110",
    "name": "Bead Bag",
    "brand": "UGASHOPA Jewelry",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 70000,
    "discountPercent": 24,
    "image": "/images/uploaded/u_965644fdedba.jpg",
    "images": [
      "/images/uploaded/u_965644fdedba.jpg"
    ],
    "description": "Good quality Bags ",
    "specs": [
      {
        "label": "Set Includes",
        "value": "1 pair chandelier earrings + 1 bracelet"
      },
      {
        "label": "Drop Length",
        "value": "6.5cm lightweight wire weave"
      },
      {
        "label": "Hooks",
        "value": "Hypoallergenic gold-plated brass"
      }
    ],
    "variants": [
      {
        "id": "emerald-gold",
        "label": "Emerald & Champagne",
        "swatch": "#059669"
      }
    ],
    "rating": 4.9,
    "reviewCount": 29,
    "stock": 16,
    "initialStock": 30,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "111",
    "name": "Bead Bag Red",
    "brand": "UGASHOPA Artisan",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 70000,
    "discountPercent": 21,
    "image": "/images/uploaded/u_aba4e9e85f59.jpg",
    "images": [
      "/images/uploaded/u_aba4e9e85f59.jpg"
    ],
    "description": "Good quality ",
    "specs": [
      {
        "label": "Dimensions",
        "value": "24cm × 18cm (plus 7cm fringe)"
      },
      {
        "label": "Strap",
        "value": "Adjustable woven cotton strap"
      },
      {
        "label": "Lining",
        "value": "Cotton canvas inner pocket"
      }
    ],
    "variants": [
      {
        "id": "natural-cream",
        "label": "Natural Cream & Cowrie",
        "swatch": "#E5DCCB"
      }
    ],
    "rating": 4.6,
    "reviewCount": 15,
    "stock": 12,
    "initialStock": 22,
    "isFlashSale": false,
    "isOfficialStore": false,
    "isExpress": true
  },
  {
    "id": "112",
    "name": "Black Bead Bag",
    "brand": "UGASHOPA Atelier",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 185000,
    "discountPercent": 16,
    "image": "/images/uploaded/u_11710975892d.jpg",
    "images": [
      "/images/uploaded/u_11710975892d.jpg"
    ],
    "description": "Good quality ",
    "specs": [
      {
        "label": "Lead Time",
        "value": "5–7 business days handcrafted"
      },
      {
        "label": "Customization",
        "value": "Colour palette, handle style, initials"
      },
      {
        "label": "Consultation",
        "value": "Included via WhatsApp or in-studio"
      }
    ],
    "variants": [
      {
        "id": "custom-bridal",
        "label": "Bridal Custom Palette",
        "swatch": "#F5EFE6"
      },
      {
        "id": "custom-evening",
        "label": "Custom Jewel Palette",
        "swatch": "#991B1B"
      }
    ],
    "rating": 5,
    "reviewCount": 34,
    "stock": 10,
    "initialStock": 15,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "201",
    "name": "Multicolour Bead Bag",
    "brand": "UGASHOPA Fashion",
    "category": "Handmade Bags",
    "audience": "Ladies",
    "price": 80000,
    "discountPercent": 18,
    "image": "/images/uploaded/u_9ee8e8cab8e8.jpg",
    "images": [
      "/images/uploaded/u_9ee8e8cab8e8.jpg"
    ],
    "description": "Good quality ",
    "specs": [
      {
        "label": "Fabric",
        "value": "100% breathable European flax linen"
      },
      {
        "label": "Sizes",
        "value": "S, M, L, XL (Tailored fit)"
      },
      {
        "label": "Audience",
        "value": "Ladies Apparel"
      }
    ],
    "variants": [
      {
        "id": "champagne-s",
        "label": "Champagne · Size S",
        "swatch": "#E5D3B3"
      },
      {
        "id": "champagne-m",
        "label": "Champagne · Size M",
        "swatch": "#D4BE98"
      },
      {
        "id": "champagne-l",
        "label": "Champagne · Size L",
        "swatch": "#C2AA80"
      }
    ],
    "rating": 4.9,
    "reviewCount": 38,
    "stock": 15,
    "initialStock": 30,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "202",
    "name": "Men's Tailored Navy Linen Shirt & Sand Chinos",
    "brand": "UGASHOPA Menswear",
    "category": "Clothes",
    "audience": "Men",
    "price": 60000,
    "discountPercent": 18,
    "image": "/images/uploaded/product_mens_fashion_shirt_1797286456916.jpg",
    "images": [
      "/images/uploaded/product_mens_fashion_shirt_1797286456916.jpg"
    ],
    "description": "Crisp navy cotton-linen button-down shirt paired with slim-tapered sand cotton chinos. Sharp smart-casual attire for office, weddings, and weekend dinners.",
    "specs": [
      {
        "label": "Material",
        "value": "Cotton-linen blend shirt + twill chinos"
      },
      {
        "label": "Sizes",
        "value": "M/32, L/34, XL/36"
      },
      {
        "label": "Audience",
        "value": "Men Apparel"
      }
    ],
    "variants": [
      {
        "id": "navy-m",
        "label": "Navy & Sand · Size M",
        "swatch": "#1E3A5F"
      },
      {
        "id": "navy-l",
        "label": "Navy & Sand · Size L",
        "swatch": "#172554"
      },
      {
        "id": "navy-xl",
        "label": "Navy & Sand · Size XL",
        "swatch": "#0F172A"
      }
    ],
    "rating": 4.8,
    "reviewCount": 26,
    "stock": 18,
    "initialStock": 32,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "203",
    "name": "Aurelia Rose-Gold Slim Ladies Dress Watch",
    "brand": "UGASHOPA Timepieces",
    "category": "Watches",
    "audience": "Ladies",
    "price": 35000,
    "discountPercent": 21,
    "image": "/images/uploaded/product_luxury_watches_1797286455518.jpg",
    "images": [
      "/images/uploaded/product_luxury_watches_1797286455518.jpg"
    ],
    "description": "Refined 32mm rose-gold stainless steel ladies timepiece with fluted bezel, mother-of-pearl white dial, Roman hour markers, and Japanese quartz movement.",
    "specs": [
      {
        "label": "Case Size",
        "value": "32mm stainless steel rose-gold"
      },
      {
        "label": "Water Resistance",
        "value": "3 ATM splash-resistant"
      },
      {
        "label": "Audience",
        "value": "Ladies Watches"
      }
    ],
    "variants": [
      {
        "id": "rose-gold",
        "label": "Rose Gold Bracelet",
        "swatch": "#D49A89"
      },
      {
        "id": "yellow-gold",
        "label": "Classic Gold Bracelet",
        "swatch": "#CA8A04"
      }
    ],
    "rating": 4.9,
    "reviewCount": 44,
    "stock": 11,
    "initialStock": 24,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "205",
    "name": "Soleil Cream Leather Ladies Block-Heel Slingbacks",
    "brand": "UGASHOPA Footwear",
    "category": "Shoes",
    "audience": "Ladies",
    "price": 125000,
    "discountPercent": 19,
    "image": "/images/uploaded/product_ladies_heels_shoes_1797286455866.jpg",
    "images": [
      "/images/uploaded/product_ladies_heels_shoes_1797286455866.jpg"
    ],
    "description": "Pointed-toe cream soft-grain leather slingback heels with cushioned insole, adjustable gold buckle strap, and walkable 5.5cm stacked block heel.",
    "specs": [
      {
        "label": "Upper",
        "value": "Supple full-grain leather"
      },
      {
        "label": "Heel Height",
        "value": "5.5cm comfort block heel"
      },
      {
        "label": "Sizes",
        "value": "EU 37, 38, 39, 40, 41"
      }
    ],
    "variants": [
      {
        "id": "eu38",
        "label": "Cream Ivory · EU 38",
        "swatch": "#F5F0E6"
      },
      {
        "id": "eu39",
        "label": "Cream Ivory · EU 39",
        "swatch": "#EDE4D3"
      },
      {
        "id": "eu40",
        "label": "Cream Ivory · EU 40",
        "swatch": "#E2D5BE"
      }
    ],
    "rating": 4.8,
    "reviewCount": 33,
    "stock": 14,
    "initialStock": 28,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "206",
    "name": "Artisan Cognac Leather Men's Penny Loafers",
    "brand": "UGASHOPA Footwear",
    "category": "Shoes",
    "audience": "Men",
    "price": 175000,
    "discountPercent": 19,
    "image": "/images/uploaded/product_mens_leather_shoes_1797286458409.jpg",
    "images": [
      "/images/uploaded/product_mens_leather_shoes_1797286458409.jpg"
    ],
    "description": "Hand-burnished cognac brown leather penny loafers featuring hand-stitched moccasin apron, breathable leather lining, and stacked dress sole.",
    "specs": [
      {
        "label": "Material",
        "value": "Hand-burnished calfskin leather"
      },
      {
        "label": "Sole",
        "value": "Stitched leather & rubber grip heel"
      },
      {
        "label": "Sizes",
        "value": "EU 41, 42, 43, 44, 45"
      }
    ],
    "variants": [
      {
        "id": "cognac-42",
        "label": "Cognac · EU 42",
        "swatch": "#7C2D12"
      },
      {
        "id": "cognac-43",
        "label": "Cognac · EU 43",
        "swatch": "#9A3412"
      },
      {
        "id": "cognac-44",
        "label": "Cognac · EU 44",
        "swatch": "#6C2710"
      }
    ],
    "rating": 4.9,
    "reviewCount": 28,
    "stock": 12,
    "initialStock": 22,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "207",
    "name": "18k Gold Layered Pendant Necklace & Hoop Earrings Set",
    "brand": "UGASHOPA Jewelry",
    "category": "Earrings & Necklaces",
    "audience": "Ladies",
    "price": 68000,
    "discountPercent": 23,
    "image": "/images/uploaded/product_earrings_necklace_set_1797286456539.jpg",
    "images": [
      "/images/uploaded/product_earrings_necklace_set_1797286456539.jpg"
    ],
    "description": "Waterproof 18k PVD gold-plated 3-tier disc & teardrop pendant necklace paired with sculpted hammered hoop drop earrings. Tarnish-free everyday luxury.",
    "specs": [
      {
        "label": "Finish",
        "value": "18k PVD gold over surgical steel"
      },
      {
        "label": "Set Includes",
        "value": "Layered necklace + pair of hoop earrings"
      },
      {
        "label": "Audience",
        "value": "Ladies Earrings & Necklaces"
      }
    ],
    "variants": [
      {
        "id": "18k-gold",
        "label": "18k Gold Plated Set",
        "swatch": "#D97706"
      }
    ],
    "rating": 4.9,
    "reviewCount": 51,
    "stock": 22,
    "initialStock": 40,
    "isFlashSale": true,
    "isOfficialStore": true,
    "isExpress": true
  },
  {
    "id": "208",
    "name": "Men's Cuban Link Chain Necklace & Matte Stud Earrings",
    "brand": "UGASHOPA Jewelry",
    "category": "Earrings & Necklaces",
    "audience": "Men",
    "price": 62000,
    "discountPercent": 23,
    "image": "/images/gold-hardware.jpg",
    "images": [
      "/images/gold-hardware.jpg"
    ],
    "description": "5mm stainless steel 18k gold Cuban link chain necklace (55cm) paired with classic brushed gold stud earrings. Sweatproof, hypoallergenic, and durable.",
    "specs": [
      {
        "label": "Chain Length",
        "value": "55cm × 5mm Cuban link"
      },
      {
        "label": "Material",
        "value": "316L stainless steel, 18k PVD gold"
      },
      {
        "label": "Audience",
        "value": "Men Earrings & Necklaces"
      }
    ],
    "variants": [
      {
        "id": "gold-55",
        "label": "18k Gold · 55cm Chain + Studs",
        "swatch": "#B45309"
      },
      {
        "id": "silver-55",
        "label": "Brushed Silver · 55cm + Studs",
        "swatch": "#94A3B8"
      }
    ],
    "rating": 4.7,
    "reviewCount": 21,
    "stock": 19,
    "initialStock": 35,
    "isFlashSale": false,
    "isOfficialStore": true,
    "isExpress": true
  }
];

export const DEFAULT_MEDIA_LIBRARY: MediaAsset[] = [
  {
    "id": "img-prod-1797631343916",
    "label": "Mixed White & Yellow Bead Bag",
    "url": "/images/uploaded/u_b0afb6871660.jpg",
    "category": "Bag Beads",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-prod-101",
    "label": "Bead Bag Mixed White & Yellow",
    "url": "/images/uploaded/u_c41e6d04df7e.jpg",
    "category": "Bag Beads",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-prod-202",
    "label": "Men's Tailored Navy Linen Shirt & Sand Chinos",
    "url": "/images/uploaded/product_mens_fashion_shirt_1797286456916.jpg",
    "category": "Clothes",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-prod-203",
    "label": "Aurelia Rose-Gold Slim Ladies Dress Watch",
    "url": "/images/uploaded/product_luxury_watches_1797286455518.jpg",
    "category": "Watches",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-prod-205",
    "label": "Soleil Cream Leather Ladies Block-Heel Slingbacks",
    "url": "/images/uploaded/product_ladies_heels_shoes_1797286455866.jpg",
    "category": "Shoes",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-prod-206",
    "label": "Artisan Cognac Leather Men's Penny Loafers",
    "url": "/images/uploaded/product_mens_leather_shoes_1797286458409.jpg",
    "category": "Shoes",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-prod-207",
    "label": "18k Gold Layered Pendant Necklace & Hoop Earrings Set",
    "url": "/images/uploaded/product_earrings_necklace_set_1797286456539.jpg",
    "category": "Earrings & Necklaces",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-prod-208",
    "label": "Men's Cuban Link Chain Necklace & Matte Stud Earrings",
    "url": "/images/gold-hardware.jpg",
    "category": "Earrings & Necklaces",
    "createdAtMs": 1797631343916
  },
  {
    "id": "img-1797626242550-nax4",
    "label": "Ladies Tailored Champagne Linen Midi Dress & Belt",
    "url": "/images/uploaded/u_9ee8e8cab8e8.jpg",
    "category": "Clothes",
    "createdAtMs": 1797626242550
  },
  {
    "id": "img-1797626157950-yr41",
    "label": "Bespoke Custom Beaded Bag & Bridal Commission",
    "url": "/images/uploaded/u_11710975892d.jpg",
    "category": "Custom Orders",
    "createdAtMs": 1797626157950
  },
  {
    "id": "img-1797626005453-dh88",
    "label": "Cowrie Shell & Cotton Macrame Crossbody",
    "url": "/images/uploaded/u_aba4e9e85f59.jpg",
    "category": "Handmade Bags",
    "createdAtMs": 1797626005453
  },
  {
    "id": "img-1797625855068-9s0w",
    "label": "Emerald & Champagne Crystal Chandelier Jewelry Set",
    "url": "/images/uploaded/u_965644fdedba.jpg",
    "category": "Earrings & Necklaces",
    "createdAtMs": 1797625855068
  },
  {
    "id": "img-1797625751493-6gdf",
    "label": "Walnut & Tortoise Handle Wooden Bead Tote",
    "url": "/images/uploaded/u_acdc4aabc701.jpg",
    "category": "Handmade Bags",
    "createdAtMs": 1797625751493
  },
  {
    "id": "img-1797625661746-2onr",
    "label": "Bead Bag Pearl White",
    "url": "/images/uploaded/u_6680ac1a95af.jpg",
    "category": "Acrylic Beads",
    "createdAtMs": 1797625661746
  },
  {
    "id": "img-1797625563514-97fs",
    "label": "Ivory Faux-Pearl Bridal Mini Handbag",
    "url": "/images/uploaded/u_af4c634f8779.jpg",
    "category": "Pearl Beads",
    "createdAtMs": 1797625563514
  },
  {
    "id": "img-1797625480971-dki2",
    "label": "Bead Bag White",
    "url": "/images/uploaded/u_52bd8bd33475.jpg",
    "category": "Bead Accessories",
    "createdAtMs": 1797625480971
  },
  {
    "id": "img-1797625361442-mt75",
    "label": "Atelier Acrylic Beads & Hardware Starter Kit",
    "url": "/images/uploaded/u_b17e8e4ff7f1.jpg",
    "category": "Acrylic Beads",
    "createdAtMs": 1797625361442
  },
  {
    "id": "img-1797625282718-3pte",
    "label": "Pink Bead Bag",
    "url": "/images/uploaded/u_0b7ded5f2dba.jpg",
    "category": "Handmade Bags",
    "createdAtMs": 1797625282719
  },
  {
    "id": "img-1797625172933-lrtt",
    "label": "Zaria Faceted Crystal Mini Tote",
    "url": "/images/uploaded/u_5209c057a96b.jpg",
    "category": "Crystal Beads",
    "createdAtMs": 1797625172933
  },
  {
    "id": "img-1797625064693-xrmc",
    "label": "Sahara Handwoven Beaded Evening Clutch",
    "url": "/images/uploaded/u_e09dc0984fdf.jpg",
    "category": "Handmade Bags",
    "createdAtMs": 1797625064693
  },
  {
    "id": "img-hero-beads",
    "label": "Assorted Bag Beads",
    "url": "/images/hero-beads.jpg",
    "category": "Beads",
    "createdAtMs": 1797625000000
  },
  {
    "id": "img-crystal-bag",
    "label": "Crystal Mini Tote",
    "url": "/images/crystal-bag.jpg",
    "category": "Bags",
    "createdAtMs": 1797625000000
  },
  {
    "id": "img-pearl-tote",
    "label": "Pearl & Gold Tote",
    "url": "/images/pearl-tote.jpg",
    "category": "Bags",
    "createdAtMs": 1797625000000
  },
  {
    "id": "img-beaded-clutch",
    "label": "Sahara Beaded Clutch",
    "url": "/images/beaded-clutch.jpg",
    "category": "Bags",
    "createdAtMs": 1797625000000
  },
  {
    "id": "img-bridal-pearl",
    "label": "Bridal Pearl Bag",
    "url": "/images/uploaded/product_bridal_pearl_bag_1797285137184.jpg",
    "category": "Bags",
    "createdAtMs": 1797625000000
  },
  {
    "id": "img-1797624910485-f36h",
    "label": "Luxe Bag-Making Beads Assortment (500g Mix)",
    "url": "/images/uploaded/u_f23152c4cbc7.jpg",
    "category": "Bag Beads",
    "createdAtMs": 1797624910486
  },
  {
    "id": "img-1797623454313-mc2o",
    "label": "IMG 20261216 WA0007",
    "url": "/images/uploaded/u_aa85210b43ac.jpg",
    "category": "Banners",
    "createdAtMs": 1797623454313
  }
];

export const SEEDED_REVIEWS: ProductReview[] = [];
