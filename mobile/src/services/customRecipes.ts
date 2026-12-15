import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Deal, Recipe, RecipeIngredient } from '@/types';

const CUSTOM_RECIPES_KEY = 'student_deals_custom_recipes_v1';
const LOVED_RECIPES_KEY = 'student_deals_loved_recipes_v1';

export async function getSavedCustomRecipes(): Promise<Recipe[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_RECIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recipe[]) : [];
  } catch {
    return [];
  }
}

export async function saveCustomRecipes(recipes: Recipe[]): Promise<void> {
  await AsyncStorage.setItem(CUSTOM_RECIPES_KEY, JSON.stringify(recipes));
}

export async function getLovedRecipes(): Promise<Recipe[]> {
  try {
    const raw = await AsyncStorage.getItem(LOVED_RECIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recipe[]) : [];
  } catch {
    return [];
  }
}

export async function saveLovedRecipes(recipes: Recipe[]): Promise<void> {
  await AsyncStorage.setItem(LOVED_RECIPES_KEY, JSON.stringify(recipes));
}

interface CuisineTemplate {
  key: string;
  keywords: string[];
  titles: string[];
  seasoningName: string;
  seasoningAmount: string;
  prepTimeMinutes: number;
  servings: number;
  methodSummary: string;
  tip: string;
  preferVegan?: boolean;
  preferCarb?: 'rice' | 'pasta';
}

const CUISINE_TEMPLATES: CuisineTemplate[] = [
  {
    key: 'japanese_teriyaki',
    keywords: ['japanese', 'japan', 'teriyaki', 'donburi', 'katsu', 'izakaya', 'sushi'],
    titles: [
      'Japanese Teriyaki Deal Donburi',
      'Tokyo-Style Soy Glazed Rice Bowl',
      'Crispy Pan-Seared Katsu-Style Bowl',
    ],
    seasoningName: 'Soy sauce, minced garlic, ginger & 1 tsp honey/sugar',
    seasoningAmount: '2 tbsp soy + 1 tsp garlic/ginger',
    prepTimeMinutes: 20,
    servings: 2,
    methodSummary:
      'Simmer the seared protein and onions in soy, garlic, and sugar until glossy, then spoon over steamed rice with wilted greens.',
    tip: 'Add a splash of rice vinegar or lemon juice right before serving for authentic izakaya balance.',
    preferCarb: 'rice',
  },
  {
    key: 'japanese_ramen',
    keywords: ['ramen', 'miso', 'udon', 'noodle', 'broth', 'soup'],
    titles: [
      '15-Min Student Shoyu Broth Bowl',
      'Umami Garlic-Soy Noodle Skillet',
      'Miso-Style Comfort Deal Ramen',
    ],
    seasoningName: 'Soy sauce, stock cube, garlic & sesame/cooking oil',
    seasoningAmount: '1 stock cube + 2 tbsp soy',
    prepTimeMinutes: 15,
    servings: 2,
    methodSummary:
      'Simmer garlic and stock in 500 ml water with soy sauce, drop in cooked pasta/noodles and protein, and finish with fresh greens.',
    tip: 'Top with a soft-boiled egg or melted cheese slice to turn it into rich cafe-style ramen.',
    preferCarb: 'pasta',
  },
  {
    key: 'korean',
    keywords: ['korean', 'gochujang', 'bibimbap', 'kimchi', 'seoul'],
    titles: [
      'Seoul-Style Spicy Rice Bowl',
      'Korean Sweet-Heat Skillet',
      'Crispy Bibimbap Student Bowl',
    ],
    seasoningName: 'Chili flakes, soy sauce, garlic & pinch of sugar',
    seasoningAmount: '2 tbsp soy + 1 tsp chili',
    prepTimeMinutes: 20,
    servings: 2,
    methodSummary:
      'Sear protein until caramelized in spicy-sweet soy glaze, pile over hot rice with greens and crisp onions.',
    tip: 'Press the rice into the hot oiled pan for 2 minutes untouched for crispy bibimbap edges.',
    preferCarb: 'rice',
  },
  {
    key: 'mexican',
    keywords: ['mexican', 'taco', 'burrito', 'tex-mex', 'chili', 'salsa', 'fajita'],
    titles: [
      'Mexican-Spiced Cheesy Rice Bowl',
      'Student Burrito Skillet',
      'Smoky Fiesta Bean & Tomato Pan',
    ],
    seasoningName: 'Cumin, smoked paprika, chili flakes & lime/lemon',
    seasoningAmount: '1 tsp each + citrus squeeze',
    prepTimeMinutes: 20,
    servings: 3,
    methodSummary:
      'Toast spices with onions, simmer with tomatoes and beans/protein, then top with melted cheese.',
    tip: 'Scoop leftovers into toasted wraps or over tortilla chips for zero-effort lunch.',
    preferCarb: 'rice',
  },
  {
    key: 'italian',
    keywords: ['italian', 'pasta', 'carbonara', 'bolognese', 'arrabbiata', 'penne', 'pizza'],
    titles: [
      'Trattoria Tomato & Cheese Penne',
      'Garlicky Tuscan Student Skillet',
      'Creamy Arrabbiata Deal Pasta',
    ],
    seasoningName: 'Olive oil, oregano, garlic, chili flakes & black pepper',
    seasoningAmount: '1 tbsp oil + 1 tsp herbs',
    prepTimeMinutes: 22,
    servings: 3,
    methodSummary:
      'Simmer garlic and herbs into crushed tomatoes, toss with al dente pasta and melted cheese.',
    tip: 'Save 3 tbsp of starchy pasta cooking water to emulsify the sauce so it clings to every piece.',
    preferCarb: 'pasta',
  },
  {
    key: 'mediterranean',
    keywords: ['mediterranean', 'greek', 'med', 'herb', 'lemon', 'olive'],
    titles: [
      'Mediterranean Herb & Tomato Bowl',
      'Aegean Chickpea & Greens Pan',
      'Lemon-Oregano Student Skillet',
    ],
    seasoningName: 'Olive oil, dried oregano, garlic & lemon juice',
    seasoningAmount: '1 tbsp oil + 1 tsp oregano',
    prepTimeMinutes: 20,
    servings: 3,
    methodSummary:
      'Saute onions and garlic in olive oil, simmer with tomatoes and herbs, then fold in greens and cheese.',
    tip: 'Finish with cracked black pepper and a drizzle of olive oil right off the heat.',
  },
  {
    key: 'thai',
    keywords: ['thai', 'curry', 'peanut', 'spicy', 'asian', 'stir fry', 'stir-fry', 'wok'],
    titles: [
      'Bangkok Street-Style Wok Bowl',
      'Spicy Ginger-Soy Rice Stir-Fry',
      'Crispy Thai-Spiced Deal Skillet',
    ],
    seasoningName: 'Soy sauce, chili flakes, garlic & ginger/lime',
    seasoningAmount: '2 tbsp soy + 1 tsp chili',
    prepTimeMinutes: 15,
    servings: 2,
    methodSummary:
      'Flash-fry aromatics and main protein on high heat, toss with greens and rice, and glaze in spicy soy.',
    tip: 'Stir a spoon of peanut butter into the pan sauce if you have a jar in your dorm cupboard.',
    preferCarb: 'rice',
  },
  {
    key: 'indian',
    keywords: ['indian', 'masala', 'tikka', 'dal', 'biryani', 'spiced'],
    titles: [
      'Student Masala Tomato Rice',
      'Spiced Chickpea & Spinach Curry',
      '20-Min Tikka-Style Skillet',
    ],
    seasoningName: 'Cumin, curry powder/paprika, garlic & ginger',
    seasoningAmount: '1.5 tsp spices + garlic',
    prepTimeMinutes: 25,
    servings: 3,
    methodSummary:
      'Bloom spices with onions until fragrant, simmer in crushed tomatoes, and fold in protein/chickpeas and spinach over rice.',
    tip: 'Tastes even richer on day two after the spices settle overnight.',
    preferCarb: 'rice',
  },
  {
    key: 'vegan',
    keywords: ['vegan', 'plant', 'vegetarian', 'meatless', 'veggie'],
    titles: [
      'Plant-Powered Deal Crunch Bowl',
      'Vegan Crispy Chickpea Skillet',
      'Green Goddess Student Rice Pan',
    ],
    seasoningName: 'Smoked paprika, garlic powder, cumin & olive oil',
    seasoningAmount: '1 tsp spices + 1 tbsp oil',
    prepTimeMinutes: 20,
    servings: 3,
    methodSummary:
      'Crisp chickpeas and onions with spices, simmer with crushed tomatoes, and serve over grains and fresh greens.',
    tip: 'Pat chickpeas dry before searing so they turn crunchy on the outside.',
    preferVegan: true,
    preferCarb: 'rice',
  },
  {
    key: 'protein',
    keywords: ['protein', 'gym', 'bulk', 'muscle', 'macro', 'high-protein', 'fitness'],
    titles: [
      'High-Protein Macro Saver Plate',
      'Gym-Prep Power Skillet',
      'Double-Protein Student Meal Prep',
    ],
    seasoningName: 'Garlic powder, smoked paprika, salt & black pepper',
    seasoningAmount: '1 tsp each',
    prepTimeMinutes: 22,
    servings: 2,
    methodSummary:
      'Sear high-protein discounted cuts, pair with slow-digesting carbs, greens, and cheese for max protein per euro.',
    tip: 'Split immediately into 2 meal-prep boxes so tomorrow’s post-gym dinner takes 90 seconds.',
  },
  {
    key: 'quick',
    keywords: ['15-min', '15 min', 'quick', 'dorm', 'fast', 'lazy', 'easy', 'microwave'],
    titles: [
      '15-Min One-Pan Dorm Fix',
      'Late-Night Study Rescue Bowl',
      'Zero-Effort Deal Skillet',
    ],
    seasoningName: 'Garlic salt, black pepper & olive oil',
    seasoningAmount: 'pantry pinch',
    prepTimeMinutes: 15,
    servings: 2,
    methodSummary:
      'Toss chopped deal ingredients into one hot pan, simmer for 8 minutes, and serve straight away.',
    tip: 'One pan + one spoon = under 2 minutes of dishes.',
  },
];

function pickMatchingTemplate(prompt: string): CuisineTemplate {
  const lower = prompt.toLowerCase();
  const matched = CUISINE_TEMPLATES.find((tpl) =>
    tpl.keywords.some((kw) => lower.includes(kw))
  );
  if (matched) return matched;

  const cleanTopic = prompt.trim().slice(0, 32);
  return {
    key: 'custom',
    keywords: [],
    titles: [
      cleanTopic ? `${cleanTopic} Deal Bowl` : 'Custom Student Deal Bowl',
      cleanTopic ? `${cleanTopic} One-Pan Skillet` : 'Custom One-Pan Skillet',
    ],
    seasoningName: 'Garlic, olive oil, paprika, salt & pepper',
    seasoningAmount: 'pantry staples',
    prepTimeMinutes: 20,
    servings: 2,
    methodSummary:
      'Sear aromatics and main discounted ingredients together, simmer with sauce/base, and serve hot.',
    tip: 'Built directly from this week’s cheapest overlapping deals so you spend less per portion.',
  };
}

export function generateCustomRecipe(
  prompt: string,
  deals: Deal[],
  variantSeed = 0
): Recipe {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    throw new Error('Pick a vibe or type what you are craving first.');
  }

  const tpl = pickMatchingTemplate(cleanPrompt);

  const usableDeals = deals.filter((d) => {
    if (!tpl.preferVegan) return true;
    const cat = d.category.toLowerCase();
    const item = d.item.toLowerCase();
    return (
      !cat.includes('meat') &&
      !cat.includes('dairy') &&
      !item.includes('chicken') &&
      !item.includes('cheese')
    );
  });

  const pool = usableDeals.length >= 2 ? usableDeals : deals;
  const prioritized = [...pool].sort((a, b) => {
    const score = (d: Deal) => {
      const name = d.item.toLowerCase();
      let s = d.discountPercent;
      if (tpl.preferCarb === 'rice' && name.includes('rice')) s += 45;
      if (tpl.preferCarb === 'pasta' && name.includes('pasta')) s += 45;
      if (d.category.toLowerCase().includes('meat') || name.includes('chickpea')) s += 15;
      return s;
    };
    return score(b) - score(a);
  });

  const chosen = prioritized.slice(0, Math.min(4, prioritized.length));
  const ingredients: RecipeIngredient[] = chosen.map((d) => ({
    name: d.item,
    amount: `1/2 pack (${d.unit})`,
    onSale: true,
    supermarket: d.supermarket,
  }));

  ingredients.push({
    name: tpl.seasoningName,
    amount: tpl.seasoningAmount,
    onSale: false,
    supermarket: null,
  });

  const estimatedTotal = chosen.reduce((sum, d) => sum + d.salePrice * 0.5, 0) + 0.35;
  const totalRounded = Math.round(estimatedTotal * 100) / 100;
  const perServing = Math.round((totalRounded / tpl.servings) * 100) / 100;

  const firstItem = chosen[0]?.item ?? 'main deal ingredient';
  const secondItem = chosen[1]?.item ?? 'carb base';
  const thirdItem = chosen[2]?.item ?? 'fresh veggies/sauce';

  const baseTitle = tpl.titles[variantSeed % tpl.titles.length];

  return {
    id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: baseTitle,
    prepTimeMinutes: tpl.prepTimeMinutes,
    servings: tpl.servings,
    estimatedCostPerServing: perServing,
    totalEstimatedCost: totalRounded,
    difficulty: 'Easy',
    overlappingDealItems: chosen.map((d) => d.item),
    ingredients,
    steps: [
      `Prep half packs of ${firstItem} and ${secondItem} while heating 1 tbsp oil in a deep pan.`,
      `Cook ${firstItem} for 5-7 minutes until browned or tender.`,
      `Add ${thirdItem} and ${tpl.seasoningName}. ${tpl.methodSummary}`,
      `Divide into ${tpl.servings} bowls and refrigerate leftovers for up to 3 days.`,
    ],
    studentTip: tpl.tip,
  };
}
