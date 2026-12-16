import type { DealsPayload, UserConfig } from '@/types';

export const GITHUB_OWNER = 'maelszefner';
export const GITHUB_REPO = 'student-deals-agent';
export const GITHUB_BRANCH = 'main';

export const RAW_LATEST_URL = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/data/latest.json`;
export const RAW_CONFIG_URL = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/data/config.json`;

export const STORE_TILES_CDN_BASE = `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/data/stores`;
export const STORE_TILES_RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/data/stores`;

export const GITHUB_CONTENTS_CONFIG_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/data/config.json`;
export const GITHUB_CONTENTS_PREFS_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/data/user_preferences.json`;
export const GITHUB_WORKFLOW_DISPATCH_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/actions/workflows/proactive.yml/dispatches`;

export const PRESET_SUPERMARKETS = [
  'Lidl',
  'Aldi',
  'Mercadona',
  'Carrefour',
  'Dia',
  'Alcampo',
  'Tesco',
  "Sainsbury's",
  'Walmart',
  "Trader Joe's",
];

export const RADIUS_OPTIONS: Array<{ km: number; label: string; hint: string }> = [
  { km: 1, label: '1 km', hint: 'Walk' },
  { km: 2, label: '2 km', hint: 'Quick walk' },
  { km: 5, label: '5 km', hint: 'Bike / Bus' },
  { km: 10, label: '10 km', hint: 'Transit' },
  { km: 15, label: '15 km', hint: 'City-wide' },
];

export const CURRENCY_OPTIONS: Array<{ code: UserConfig['currency']; symbol: string; label: string }> = [
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
];

export function formatMoney(amount: number, currency: string): string {
  const symbol = currency === 'USD' ? '$' : currency === 'GBP' ? '£' : '€';
  return `${symbol}${amount.toFixed(2)}`;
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
  frequency: 'weekly',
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
      title: 'One-Pan Tomato & Spinach Chicken Penne Bake',
      prepTimeMinutes: 30,
      servings: 4,
      estimatedCostPerServing: 1.38,
      totalEstimatedCost: 5.52,
      difficulty: 'Easy',
      overlappingDealItems: [
        'Fresh Chicken Thighs (Bone-in)',
        'Durum Wheat Penne Pasta',
        'Crushed Tomatoes (Tomate Triturado)',
        'Baby Spinach Leaves',
        'Mature Cheddar Grated Cheese',
      ],
      ingredients: [
        { name: 'Chicken thighs (deboned & diced)', amount: '500 g', onSale: true, supermarket: 'Lidl' },
        { name: 'Durum wheat penne pasta', amount: '400 g', onSale: true, supermarket: 'Aldi' },
        { name: 'Crushed tomatoes', amount: '400 g', onSale: true, supermarket: 'Mercadona' },
        { name: 'Baby spinach leaves', amount: '100 g', onSale: true, supermarket: 'Lidl' },
        { name: 'Grated mature cheddar', amount: '100 g', onSale: true, supermarket: 'Aldi' },
        { name: 'Yellow onion, diced', amount: '1 medium', onSale: true, supermarket: 'Mercadona' },
        { name: 'Garlic, olive oil & dried oregano', amount: 'pantry staples', onSale: false, supermarket: null },
      ],
      steps: [
        'Boil penne pasta in salted water for 8 minutes until al dente, then drain.',
        'Sear diced chicken thighs and onion in a large skillet with 1 tbsp olive oil for 6-7 minutes.',
        'Pour in crushed tomatoes, garlic, and oregano; simmer for 5 minutes until thickened.',
        'Fold in baby spinach and cooked penne, top with grated cheddar, cover for 3 minutes until melted, and serve.',
      ],
      studentTip: 'Save half the chicken thighs and tomato jar for Recipe 2 and Recipe 3 to hit zero ingredient waste this week.',
    },
    {
      id: 'recipe-2',
      title: 'Smoky Chickpea, Spinach & Tomato Rice Bowl',
      prepTimeMinutes: 20,
      servings: 3,
      estimatedCostPerServing: 0.95,
      totalEstimatedCost: 2.85,
      difficulty: 'Easy',
      overlappingDealItems: [
        'Cooked Chickpeas (Garbanzos)',
        'Crushed Tomatoes (Tomate Triturado)',
        'Baby Spinach Leaves',
        'Yellow Onions Mesh Bag',
        'Long-Grain Basmati Rice',
      ],
      ingredients: [
        { name: 'Cooked chickpeas (drained)', amount: '1 jar (400 g drained)', onSale: true, supermarket: 'Carrefour' },
        { name: 'Crushed tomatoes', amount: '400 g (remaining half jar)', onSale: true, supermarket: 'Mercadona' },
        { name: 'Baby spinach leaves', amount: '100 g (remaining half bag)', onSale: true, supermarket: 'Lidl' },
        { name: 'Long-grain basmati rice', amount: '250 g', onSale: true, supermarket: 'Carrefour' },
        { name: 'Yellow onion, sliced', amount: '1 large', onSale: true, supermarket: 'Mercadona' },
        { name: 'Smoked paprika, cumin & salt', amount: '1 tsp each', onSale: false, supermarket: null },
      ],
      steps: [
        'Rinse basmati rice and simmer in 500 ml salted water for 12 minutes until tender.',
        'Saute sliced onion with smoked paprika and cumin in a pan for 4 minutes.',
        'Add drained chickpeas and remaining crushed tomatoes; simmer for 8 minutes.',
        'Stir in remaining baby spinach until wilted and spoon over hot basmati rice.',
      ],
      studentTip: 'Packs cleanly into meal-prep containers and stays fresh in the fridge for up to 4 days.',
    },
    {
      id: 'recipe-3',
      title: 'Cheesy Skillet Chicken & Onion Rice',
      prepTimeMinutes: 25,
      servings: 3,
      estimatedCostPerServing: 1.29,
      totalEstimatedCost: 3.87,
      difficulty: 'Easy',
      overlappingDealItems: [
        'Fresh Chicken Thighs (Bone-in)',
        'Long-Grain Basmati Rice',
        'Yellow Onions Mesh Bag',
        'Mature Cheddar Grated Cheese',
      ],
      ingredients: [
        { name: 'Chicken thighs (remaining half pack)', amount: '500 g', onSale: true, supermarket: 'Lidl' },
        { name: 'Long-grain basmati rice', amount: '250 g', onSale: true, supermarket: 'Carrefour' },
        { name: 'Yellow onions, finely chopped', amount: '2 medium', onSale: true, supermarket: 'Mercadona' },
        { name: 'Grated mature cheddar (remaining half pack)', amount: '100 g', onSale: true, supermarket: 'Aldi' },
        { name: 'Chicken stock cube & black pepper', amount: '1 cube + 600 ml water', onSale: false, supermarket: null },
      ],
      steps: [
        'Brown seasoned chicken thighs skin-side down in a deep skillet for 6 minutes, then set aside.',
        'Cook chopped onions in the same pan for 4 minutes until golden.',
        'Stir in basmati rice and hot stock, nestle chicken thighs on top, cover and simmer on low for 14 minutes.',
        'Sprinkle remaining grated cheddar over the rice and rest 2 minutes before serving.',
      ],
      studentTip: 'Cooking the rice directly in the chicken pan absorbs all the flavor and leaves only one pot to wash.',
    },
  ],
};
