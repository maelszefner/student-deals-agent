import type { DealsPayload, UserConfig } from '@/types';

export const GITHUB_OWNER = 'maelszefner';
export const GITHUB_REPO = 'student-deals-agent';
export const GITHUB_BRANCH = 'main';

export const RAW_LATEST_URL = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/data/latest.json`;
export const RAW_CONFIG_URL = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/data/config.json`;

export const STORE_TILES_CDN_BASE = `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/data/stores`;
export const STORE_TILES_RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/data/stores`;

export const FLYERS_CDN_BASE = `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/data/flyers`;
export const FLYERS_RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/data/flyers`;

export const GITHUB_CONTENTS_CONFIG_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/data/config.json`;
export const GITHUB_CONTENTS_PREFS_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/data/user_preferences.json`;
export const GITHUB_WORKFLOW_DISPATCH_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/actions/workflows/proactive.yml/dispatches`;

export const PRESET_SUPERMARKETS = [
  'Migros',
  'Coop',
  'Denner',
  'Lidl',
  'Aldi',
  'Mercadona',
  'Carrefour',
  'E.Leclerc',
  'Intermarché',
  'Auchan',
  'Dia',
  'Alcampo',
  'Rewe',
  'Tesco',
  'Walmart',
];

export const RADIUS_OPTIONS: Array<{ km: number; label: string; hint: string }> = [
  { km: 1, label: '1 km', hint: 'Walk' },
  { km: 2, label: '2 km', hint: 'Quick walk' },
  { km: 5, label: '5 km', hint: 'Bike / Bus' },
  { km: 10, label: '10 km', hint: 'Transit' },
  { km: 15, label: '15 km', hint: 'City-wide' },
];

export const CURRENCY_OPTIONS: Array<{ code: string; symbol: string; label: string }> = [
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'CHF', symbol: 'CHF ', label: 'CHF' },
];

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  CHF: 'CHF ',
  AUD: 'A$',
  CAD: 'C$',
  NZD: 'NZ$',
  JPY: '¥',
  CNY: '¥',
  KRW: '₩',
  INR: '₹',
  BRL: 'R$',
  MXN: 'MX$',
  PLN: 'zł',
  SEK: 'kr ',
  NOK: 'kr ',
  DKK: 'kr ',
  ISK: 'kr ',
  CZK: 'Kč',
  HUF: 'Ft ',
  RON: 'lei ',
  BGN: 'лв ',
  RSD: 'din ',
  BAM: 'KM ',
  ALL: 'L ',
  MKD: 'den ',
  MDL: 'L ',
  RUB: '₽',
  BYN: 'Br ',
  UAH: '₴',
  KZT: '₸',
  GEL: '₾',
  AMD: '֏',
  AZN: '₼',
  UZS: 'soʻm ',
  KGS: 'с ',
  TJS: 'SM ',
  TMT: 'm ',
  ZAR: 'R',
  TRY: '₺',
  SGD: 'S$',
  HKD: 'HK$',
  TWD: 'NT$',
  THB: '฿',
  VND: '₫',
  IDR: 'Rp ',
  PHP: '₱',
  MYR: 'RM ',
  BND: 'B$',
  KHR: '៛',
  LAK: '₭',
  MMK: 'K ',
  MNT: '₮',
  PKR: 'Rs ',
  BDT: '৳',
  LKR: 'Rs ',
  NPR: 'Rs ',
  AFN: '؋',
  MVR: 'Rf ',
  BTN: 'Nu ',
  AED: 'AED ',
  SAR: 'SAR ',
  QAR: 'QAR ',
  KWD: 'KD ',
  BHD: 'BD ',
  OMR: 'OMR ',
  JOD: 'JD ',
  LBP: 'L£',
  IQD: 'IQD ',
  IRR: 'IRR ',
  YER: 'YER ',
  SYP: '£S',
  ILS: '₪',
  EGP: 'E£',
  MAD: 'MAD ',
  DZD: 'DA ',
  TND: 'DT ',
  LYD: 'LD ',
  SDG: 'SDG ',
  NGN: '₦',
  KES: 'KSh ',
  GHS: '₵',
  ETB: 'Br ',
  TZS: 'TSh ',
  UGX: 'USh ',
  RWF: 'FRw ',
  MUR: 'Rs ',
  MGA: 'Ar ',
  AOA: 'Kz ',
  MZN: 'MT ',
  ZMW: 'ZK ',
  BWP: 'P ',
  NAD: 'N$',
  XOF: 'CFA ',
  XAF: 'CFA ',
  ARS: '$',
  CLP: '$',
  COP: '$',
  PEN: 'S/',
  UYU: '$U',
  PYG: '₲',
  BOB: 'Bs ',
  VES: 'Bs ',
  GYD: 'G$',
  SRD: 'Sr$',
  PAB: 'B/.',
  CRC: '₡',
  NIO: 'C$',
  HNL: 'L ',
  GTQ: 'Q',
  BZD: 'BZ$',
  CUP: '$',
  DOP: 'RD$',
  HTG: 'G ',
  JMD: 'J$',
  TTD: 'TT$',
  BSD: 'B$',
  BBD: 'Bds$',
  FJD: 'FJ$',
  PGK: 'K ',
  WST: 'WS$',
  TOP: 'T$',
  VUV: 'VT ',
  SBD: 'SI$',
};

const FX_PER_EUR: Record<string, number> = {
  EUR: 1,
  USD: 1.1,
  GBP: 0.85,
  CHF: 0.96,
  AUD: 1.65,
  CAD: 1.5,
  NZD: 1.8,
  SGD: 1.45,
  HKD: 8.5,
  BND: 1.45,
  AED: 4,
  SAR: 4,
  QAR: 4,
  ILS: 4,
  OMR: 0.42,
  BHD: 0.41,
  KWD: 0.34,
  JOD: 0.78,
  MYR: 4.7,
  RON: 5,
  BGN: 1.95,
  PLN: 4.3,
  GEL: 3,
  TND: 3.4,
  PEN: 4,
  BYN: 3.5,
  AZN: 1.85,
  BBD: 2.2,
  BSD: 1.1,
  BZD: 2.2,
  PAB: 1.1,
  GTQ: 8.5,
  TTD: 7.4,
  FJD: 2.45,
  PGK: 4.3,
  WST: 3,
  TOP: 2.6,
  CNY: 7.8,
  TWD: 35,
  THB: 37,
  TRY: 37,
  ZAR: 20,
  MAD: 10.8,
  BRL: 5.8,
  MXN: 21,
  BOB: 7.5,
  SEK: 11.4,
  NOK: 11.6,
  DKK: 7.45,
  BAM: 1.95,
  MDL: 19.5,
  GHS: 17,
  BWP: 14.8,
  NAD: 20,
  SRD: 39,
  NIO: 40,
  HNL: 27,
  CZK: 25,
  UAH: 45,
  UYU: 45,
  EGP: 53,
  PHP: 62,
  INR: 90,
  RUB: 100,
  ALL: 100,
  MKD: 61,
  MUR: 50,
  ETB: 130,
  KES: 140,
  BDT: 130,
  DZD: 145,
  ISK: 150,
  JPY: 165,
  JMD: 170,
  RSD: 117,
  DOP: 66,
  HTG: 144,
  MVR: 17,
  LKR: 320,
  NPR: 145,
  PKR: 300,
  AFN: 77,
  TJS: 11.8,
  TMT: 3.85,
  KGS: 95,
  AMD: 425,
  HUF: 400,
  KZT: 530,
  CRC: 560,
  AOA: 1000,
  CLP: 1020,
  ARS: 1100,
  KRW: 1500,
  NGN: 1700,
  RWF: 1480,
  TZS: 2800,
  MNT: 3750,
  MMK: 2300,
  IQD: 1440,
  KHR: 4400,
  COP: 4600,
  MGA: 5000,
  PYG: 8500,
  UGX: 4050,
  UZS: 14000,
  IDR: 17000,
  LAK: 24000,
  VND: 27000,
  XOF: 655,
  XAF: 655,
};

const BASE_EUR_SPEND = [15, 20, 25, 35, 45, 55, 65, 75, 90, 110, 130, 150, 175, 200];

function roundNiceAmount(raw: number): number {
  if (raw < 50) return Math.max(5, Math.round(raw / 5) * 5);
  if (raw < 200) return Math.round(raw / 10) * 10;
  if (raw < 1000) return Math.round(raw / 50) * 50;
  if (raw < 5000) return Math.round(raw / 250) * 250;
  if (raw < 25000) return Math.round(raw / 1000) * 1000;
  if (raw < 100000) return Math.round(raw / 5000) * 5000;
  if (raw < 500000) return Math.round(raw / 25000) * 25000;
  return Math.round(raw / 100000) * 100000;
}

export function getCurrencySymbol(currency: string): string {
  const code = (currency || '').trim().toUpperCase();
  return CURRENCY_SYMBOLS[code] ?? (code ? `${code} ` : '€');
}

export function getWeeklySpendProfile(currency: string): {
  values: number[];
  defaultValue: number;
  flightCost: number;
} {
  const code = (currency || 'EUR').trim().toUpperCase();
  const rate = FX_PER_EUR[code] ?? 1;

  const seen = new Set<number>();
  const values: number[] = [];
  for (const base of BASE_EUR_SPEND) {
    const scaled = roundNiceAmount(base * rate);
    if (!seen.has(scaled)) {
      seen.add(scaled);
      values.push(scaled);
    }
  }
  values.sort((a, b) => a - b);

  const targetDefault = roundNiceAmount(65 * rate);
  let defaultValue = values[0] ?? 65;
  let bestDiff = Infinity;
  for (const v of values) {
    const diff = Math.abs(v - targetDefault);
    if (diff < bestDiff) {
      bestDiff = diff;
      defaultValue = v;
    }
  }

  const flightCost = Math.max(10, roundNiceAmount(95 * rate));
  return { values, defaultValue, flightCost };
}

export function convertAmount(amount: number, fromCurrency: string, toCurrency: string): number {
  const from = (fromCurrency || 'EUR').trim().toUpperCase();
  const to = (toCurrency || 'EUR').trim().toUpperCase();
  if (from === to) return Math.round(amount * 100) / 100;
  const fromRate = FX_PER_EUR[from] ?? 1;
  const toRate = FX_PER_EUR[to] ?? 1;
  const converted = (amount / fromRate) * toRate;
  return Math.round(converted * 100) / 100;
}

export function formatMoney(amount: number, currency: string): string {
  return `${getCurrencySymbol(currency)}${amount.toFixed(2)}`;
}

export const DEFAULT_CONFIG: UserConfig = {
  city: 'Madrid',
  postalCode: '28015',
  country: 'Spain',
  currency: 'EUR',
  radiusKm: 5,
  latitude: 40.4289,
  longitude: -3.7089,
  supermarkets: ['Lidl', 'Aldi', 'Mercadona', 'Carrefour'],
  frequency: 'twice_weekly',
  expoPushToken: '',
  updatedAt: '2026-12-15T00:00:00Z',
};

export const DEFAULT_DEALS_PAYLOAD: DealsPayload = {
  generatedAt: '2026-12-15T00:00:00Z',
  location: {
    city: 'Madrid',
    postalCode: '28015',
  },
  currency: 'EUR',
  summary:
    'Weekly student deals across Lidl, Aldi, Mercadona, and Carrefour save up to 44% on chicken thighs, penne pasta, crushed tomatoes, chickpeas, spinach, and cheddar.',
  deals: [
    {
      id: 'deal-1',
      supermarket: 'Lidl',
      item: 'Fresh Chicken Thighs (Bone-in)',
      originalPrice: 4.99,
      salePrice: 2.99,
      discountPercent: 40,
      unit: '1 kg pack',
      validUntil: '2026-12-22',
      category: 'Meat & Poultry',
      sourceUrl: 'https://www.lidl.es',
      specs: {
        brand: 'Lidl Fresh Butcher',
        pricePerUnit: '€2.99 / kg',
        storage: 'Chilled (0-4°C)',
        notes: 'Family value tray, skin-on bone-in thighs ideal for batch cooking.',
      },
      macros: {
        caloriesPer100g: 179,
        proteinG: 18.6,
        carbsG: 0.0,
        fatG: 11.4,
        fiberG: 0.0,
      },
    },
    {
      id: 'deal-2',
      supermarket: 'Aldi',
      item: 'Durum Wheat Penne Pasta',
      originalPrice: 1.35,
      salePrice: 0.79,
      discountPercent: 41,
      unit: '500 g bag',
      validUntil: '2026-12-21',
      category: 'Pantry',
      sourceUrl: 'https://www.aldi.es',
      specs: {
        brand: 'Cucina Nobile',
        pricePerUnit: '€1.58 / kg',
        storage: 'Dry Pantry',
        notes: '100% durum wheat semolina, cooks al dente in 8-10 minutes.',
      },
      macros: {
        caloriesPer100g: 355,
        proteinG: 12.0,
        carbsG: 71.0,
        fatG: 1.5,
        fiberG: 3.2,
      },
    },
    {
      id: 'deal-3',
      supermarket: 'Mercadona',
      item: 'Crushed Tomatoes (Tomate Triturado)',
      originalPrice: 1.2,
      salePrice: 0.75,
      discountPercent: 38,
      unit: '800 g jar',
      validUntil: '2026-12-23',
      category: 'Pantry',
      sourceUrl: 'https://www.mercadona.es',
      specs: {
        brand: 'Hacendado',
        pricePerUnit: '€0.94 / kg',
        storage: 'Pantry (refrigerate 4 days once opened)',
        notes: 'Natural crushed tomatoes with no added sugar.',
      },
      macros: {
        caloriesPer100g: 26,
        proteinG: 1.3,
        carbsG: 4.2,
        fatG: 0.2,
        fiberG: 1.4,
      },
    },
    {
      id: 'deal-4',
      supermarket: 'Lidl',
      item: 'Baby Spinach Leaves',
      originalPrice: 1.79,
      salePrice: 0.99,
      discountPercent: 44,
      unit: '200 g bag',
      validUntil: '2026-12-22',
      category: 'Produce',
      sourceUrl: 'https://www.lidl.es',
      specs: {
        brand: 'Lidl Bio',
        pricePerUnit: '€4.95 / kg',
        storage: 'Chilled (2-5°C)',
        notes: 'Pre-washed tender baby spinach ready for pans or bowls.',
      },
      macros: {
        caloriesPer100g: 23,
        proteinG: 2.9,
        carbsG: 3.6,
        fatG: 0.4,
        fiberG: 2.2,
      },
    },
    {
      id: 'deal-5',
      supermarket: 'Carrefour',
      item: 'Cooked Chickpeas (Garbanzos)',
      originalPrice: 1.15,
      salePrice: 0.69,
      discountPercent: 40,
      unit: '570 g jar',
      validUntil: '2026-12-22',
      category: 'Pantry',
      sourceUrl: 'https://www.carrefour.es',
      specs: {
        brand: 'Carrefour Classic',
        pricePerUnit: '€1.73 / kg drained (400 g)',
        storage: 'Dry Pantry',
        notes: 'Pre-cooked in water & salt; drain and use straight in curries or bowls.',
      },
      macros: {
        caloriesPer100g: 120,
        proteinG: 6.5,
        carbsG: 17.5,
        fatG: 2.0,
        fiberG: 5.4,
      },
    },
    {
      id: 'deal-6',
      supermarket: 'Aldi',
      item: 'Mature Cheddar Grated Cheese',
      originalPrice: 2.49,
      salePrice: 1.59,
      discountPercent: 36,
      unit: '200 g pack',
      validUntil: '2026-12-21',
      category: 'Dairy',
      sourceUrl: 'https://www.aldi.es',
      specs: {
        brand: 'Milfina',
        pricePerUnit: '€7.95 / kg',
        storage: 'Chilled (2-6°C)',
        notes: 'Resealable pouch, aged 9 months for strong melt flavor.',
      },
      macros: {
        caloriesPer100g: 402,
        proteinG: 25.0,
        carbsG: 1.3,
        fatG: 33.0,
        fiberG: 0.0,
      },
    },
    {
      id: 'deal-7',
      supermarket: 'Mercadona',
      item: 'Yellow Onions Mesh Bag',
      originalPrice: 1.85,
      salePrice: 1.15,
      discountPercent: 38,
      unit: '2 kg bag',
      validUntil: '2026-12-23',
      category: 'Produce',
      sourceUrl: 'https://www.mercadona.es',
      specs: {
        brand: 'Mercadona Huerta',
        pricePerUnit: '€0.58 / kg',
        storage: 'Cool, dark dry place',
        notes: 'Spanish sweet-yellow cooking onions, long pantry shelf life.',
      },
      macros: {
        caloriesPer100g: 40,
        proteinG: 1.1,
        carbsG: 9.3,
        fatG: 0.1,
        fiberG: 1.7,
      },
    },
    {
      id: 'deal-8',
      supermarket: 'Carrefour',
      item: 'Long-Grain Basmati Rice',
      originalPrice: 2.39,
      salePrice: 1.49,
      discountPercent: 38,
      unit: '1 kg bag',
      validUntil: '2026-12-22',
      category: 'Pantry',
      sourceUrl: 'https://www.carrefour.es',
      specs: {
        brand: 'Carrefour Original',
        pricePerUnit: '€1.49 / kg',
        storage: 'Dry Pantry',
        notes: 'Aromatic long-grain white basmati rice, 12-minute boil.',
      },
      macros: {
        caloriesPer100g: 350,
        proteinG: 7.5,
        carbsG: 77.0,
        fatG: 0.8,
        fiberG: 1.3,
      },
    },
  ],
  recipes: [
    {
      id: 'recipe-1',
      title: 'Teriyaki Chicken & Wilted Spinach Donburi',
      prepTimeMinutes: 20,
      servings: 2,
      estimatedCostPerServing: 1.72,
      totalEstimatedCost: 3.44,
      difficulty: 'Easy',
      overlappingDealItems: ['Fresh Chicken Thighs (Bone-in)', 'Baby Spinach Leaves'],
      ingredients: [
        { name: 'Fresh Chicken Thighs (deboned)', amount: '500 g', onSale: true, supermarket: 'Lidl' },
        { name: 'Baby Spinach Leaves', amount: '100 g', onSale: true, supermarket: 'Lidl' },
        { name: 'Steamed jasmine or sushi rice', amount: '240 g', onSale: false, supermarket: null },
        { name: 'Soy sauce, honey & rice vinegar', amount: '3 tbsp soy + 1 tbsp honey', onSale: false, supermarket: null },
        { name: 'Fresh ginger, garlic & scallions', amount: '2 cloves + 2 stalks', onSale: false, supermarket: null },
      ],
      steps: [
        'Steam rice cleanly for 12 minutes while deboning and slicing the Lidl chicken thighs.',
        'Sear chicken skin-side down in a hot skillet for 5 minutes until golden and crisp.',
        'Pour in soy sauce, honey, grated ginger, garlic, and vinegar; bubble 2 minutes into a glossy glaze.',
        'Toss in Lidl baby spinach for 30 seconds until wilted, ladle over hot rice, and finish with scallions.',
      ],
      studentTip: 'Both sale items come straight from Lidl — grab regular scallions & ginger to make an authentic Japanese donburi.',
      tags: ['japanese', 'rice bowls', 'high-protein', 'chicken'],
    },
    {
      id: 'recipe-2',
      title: 'Creamy Garlic & Aged Cheddar Penne',
      prepTimeMinutes: 18,
      servings: 3,
      estimatedCostPerServing: 0.95,
      totalEstimatedCost: 2.85,
      difficulty: 'Easy',
      overlappingDealItems: ['Durum Wheat Penne Pasta', 'Mature Cheddar Grated Cheese'],
      ingredients: [
        { name: 'Durum Wheat Penne Pasta', amount: '400 g', onSale: true, supermarket: 'Aldi' },
        { name: 'Mature Cheddar Grated Cheese', amount: '150 g', onSale: true, supermarket: 'Aldi' },
        { name: 'Butter & extra-virgin olive oil', amount: '1 tbsp butter + 1 tbsp oil', onSale: false, supermarket: null },
        { name: 'Fresh garlic & cracked black pepper', amount: '3 cloves + 1 tsp', onSale: false, supermarket: null },
        { name: 'Lemon zest & splash of milk', amount: '60 ml + 1/2 lemon zest', onSale: false, supermarket: null },
      ],
      steps: [
        'Boil Aldi penne in well-salted water for 8 minutes until al dente, saving 1 cup starchy pasta water.',
        'Warm crushed garlic gently in butter and olive oil for 60 seconds without browning.',
        'Off the heat, toss pasta with 1/2 cup pasta water, milk splash, and Aldi cheddar until glossy and emulsified.',
        'Finish with fresh lemon zest and cracked black pepper.',
      ],
      studentTip: 'Melting cheddar off direct heat with starchy pasta water creates a creamy bistro emulsion with zero cream.',
      tags: ['italian pasta', 'cheesy comfort', '15-min dorm'],
    },
    {
      id: 'recipe-3',
      title: 'Caramelized Onion & Crushed Tomato Shakshuka',
      prepTimeMinutes: 22,
      servings: 2,
      estimatedCostPerServing: 1.32,
      totalEstimatedCost: 2.64,
      difficulty: 'Easy',
      overlappingDealItems: ['Crushed Tomatoes (Tomate Triturado)', 'Yellow Onions Mesh Bag'],
      ingredients: [
        { name: 'Crushed Tomatoes (Tomate Triturado)', amount: '500 g', onSale: true, supermarket: 'Mercadona' },
        { name: 'Yellow Onions, thinly sliced', amount: '2 medium', onSale: true, supermarket: 'Mercadona' },
        { name: '4 fresh eggs', amount: '4 large eggs', onSale: false, supermarket: null },
        { name: 'Crusty sourdough bread slices', amount: '4 slices', onSale: false, supermarket: null },
        { name: 'Smoked paprika, cumin, garlic & olive oil', amount: '1 tsp spices + 1 tbsp oil', onSale: false, supermarket: null },
      ],
      steps: [
        'Caramelize sliced Mercadona onions slowly in olive oil for 6 minutes until sweet and golden.',
        'Bloom smoked paprika, cumin, and minced garlic, then pour in Mercadona crushed tomatoes and simmer 6 minutes.',
        'Make 4 wells in the sauce, crack in eggs, cover on low for 4-5 minutes until whites set and yolks jiggle.',
        'Serve straight from the pan with toasted crusty bread for scooping.',
      ],
      studentTip: 'Both Mercadona deal items build the entire rich sauce base — just add 4 eggs & bread for a true cafe brunch.',
      tags: ['mediterranean', 'spanish tapas', 'brunch', 'vegetarian'],
    },
    {
      id: 'recipe-4',
      title: 'Spiced Chickpea & Basmati Curry Pulao',
      prepTimeMinutes: 22,
      servings: 3,
      estimatedCostPerServing: 0.92,
      totalEstimatedCost: 2.76,
      difficulty: 'Easy',
      overlappingDealItems: ['Cooked Chickpeas (Garbanzos)', 'Long-Grain Basmati Rice'],
      ingredients: [
        { name: 'Cooked Chickpeas (drained)', amount: '1 jar (400 g)', onSale: true, supermarket: 'Carrefour' },
        { name: 'Long-Grain Basmati Rice', amount: '250 g', onSale: true, supermarket: 'Carrefour' },
        { name: 'Curry powder, cumin & fresh garlic', amount: '2 tsp + 2 cloves', onSale: false, supermarket: null },
        { name: 'Plain yogurt or coconut milk splash', amount: '80 ml', onSale: false, supermarket: null },
        { name: 'Fresh lemon wedge & coriander', amount: '1/2 lemon', onSale: false, supermarket: null },
      ],
      steps: [
        'Rinse Carrefour basmati rice and steam in 500 ml salted water for 12 minutes until fluffy.',
        'Toast curry powder, cumin, and garlic in oil for 45 seconds until aromatic.',
        'Toss in drained Carrefour chickpeas and yogurt/coconut milk, simmering 6 minutes until creamy.',
        'Spoon over fluffy basmati rice with a bright squeeze of fresh lemon.',
      ],
      studentTip: 'One stop at Carrefour gets you both hero pantry deals; yogurt/coconut milk turns it into rich comfort food.',
      tags: ['indian curry', 'vegan', 'rice bowls', 'high-fiber'],
    },
    {
      id: 'recipe-5',
      title: 'Moroccan Honey-Paprika Chicken Tagine',
      prepTimeMinutes: 25,
      servings: 3,
      estimatedCostPerServing: 1.54,
      totalEstimatedCost: 4.62,
      difficulty: 'Easy',
      overlappingDealItems: ['Fresh Chicken Thighs (Bone-in)'],
      ingredients: [
        { name: 'Fresh Chicken Thighs (Bone-in)', amount: '500 g', onSale: true, supermarket: 'Lidl' },
        { name: 'Couscous (or jasmine rice)', amount: '220 g', onSale: false, supermarket: null },
        { name: 'Raisins or dried apricots & honey', amount: '35 g + 1 tbsp honey', onSale: false, supermarket: null },
        { name: 'Cumin, cinnamon pinch, ginger & lemon', amount: '1.5 tsp total + 1/2 lemon', onSale: false, supermarket: null },
      ],
      steps: [
        'Rub Lidl chicken thighs with cumin, smoked paprika, ginger, and a pinch of cinnamon, then sear deeply in oil.',
        'Add couscous/rice, 350 ml stock/water, honey, and raisins; cover and simmer gently for 14 minutes.',
        'Rest 4 minutes off heat, fluff with a fork, and finish with bright fresh lemon juice.',
      ],
      studentTip: 'Cheap to try today thanks to Fresh Chicken Thighs (-40% at Lidl). Sweet raisins & warm spices transform everyday chicken.',
      tags: ['moroccan', 'chicken', 'high-protein'],
      isWildcard: true,
      wildcardStyle: 'Moroccan',
      wildcardHighlight: 'Cheap to try today thanks to Fresh Chicken Thighs (-40% at Lidl)',
    },
  ],
};
