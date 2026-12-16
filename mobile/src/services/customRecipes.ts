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
  tags: string[];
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
    tags: ['japanese', 'rice bowls', 'bento boxes', 'teriyaki'],
    keywords: ['japanese', 'japan', 'teriyaki', 'donburi', 'katsu', 'izakaya', 'bento'],
    titles: [
      'Japanese Teriyaki Deal Donburi',
      'Tokyo-Style Soy Glazed Bento Bowl',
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
    tags: ['ramen', 'noodles', 'soups & stews', 'japanese'],
    keywords: ['ramen', 'miso', 'udon', 'noodle', 'noodles', 'malaysian'],
    titles: [
      '15-Min Student Shoyu Broth Bowl',
      'Umami Garlic-Soy Noodle Skillet',
      'Rich Comfort Deal Ramen',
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
    tags: ['korean bbq', 'spicy asian', 'rice bowls', 'fermented'],
    keywords: ['korean', 'gochujang', 'bibimbap', 'kimchi', 'seoul', 'fermented'],
    titles: [
      'Seoul-Style Spicy Rice Bowl',
      'Korean Sweet-Heat BBQ Skillet',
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
    key: 'chinese_wok',
    tags: ['chinese wok', 'stir-fry', 'sichuan', 'cantonese', 'taiwanese'],
    keywords: ['chinese', 'sichuan', 'cantonese', 'taiwanese', 'stir-fry', 'wok', 'dumplings', 'dim sum'],
    titles: [
      'Sichuan-Style Chili Garlic Stir-Fry',
      'Cantonese Crispy Skillet Rice',
      'Wok-Seared Savory Glaze Bowl',
    ],
    seasoningName: 'Soy sauce, chili crisp/flakes, garlic & scallion/onion',
    seasoningAmount: '2 tbsp soy + 1 tsp chili',
    prepTimeMinutes: 18,
    servings: 2,
    methodSummary:
      'Blister aromatics on high heat, toss in protein and vegetables for 4 minutes, then glaze in soy & spices over hot rice.',
    tip: 'Keep the pan smoking hot and dry ingredients before adding them so everything sears instead of steaming.',
    preferCarb: 'rice',
  },
  {
    key: 'thai',
    tags: ['thai', 'spicy asian', 'rice bowls', 'indonesian', 'filipino'],
    keywords: ['thai', 'peanut', 'spicy', 'asian', 'indonesian', 'filipino'],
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
    key: 'vietnamese_pho',
    tags: ['vietnamese pho', 'soups & stews', 'noodles'],
    keywords: ['vietnamese', 'pho', 'broth', 'soup', 'soups', 'stews'],
    titles: [
      'Aromatic 20-Min Pho-Style Deal Bowl',
      'Ginger-Spiced Student Broth Pot',
      'Warming Herb & Tomato Comfort Soup',
    ],
    seasoningName: 'Cinnamon/five-spice pinch, onion, garlic, soy sauce & lime',
    seasoningAmount: '1 stock cube + 1 tsp aromatics',
    prepTimeMinutes: 20,
    servings: 2,
    methodSummary:
      'Char onion briefly in the pot, add stock and aromatics, simmer for 10 minutes, and ladle over cooked noodles/rice and greens.',
    tip: 'Charring the halved onion in a dry pan first unlocks deep restaurant broth aroma for €0 extra.',
    preferCarb: 'pasta',
  },
  {
    key: 'indian',
    tags: ['indian curry', 'soups & stews', 'high-fiber'],
    keywords: ['indian', 'masala', 'tikka', 'dal', 'biryani', 'curry', 'spiced'],
    titles: [
      'Student Masala Tomato & Rice Pot',
      'Spiced Chickpea & Spinach Curry',
      '20-Min Tikka-Style Deal Skillet',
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
    key: 'mexican',
    tags: ['mexican', 'tacos', 'tex-mex', 'fajitas', 'quesadillas'],
    keywords: ['mexican', 'taco', 'tacos', 'burrito', 'tex-mex', 'chili', 'fajita', 'fajitas', 'quesadillas'],
    titles: [
      'Mexican-Spiced Cheesy Rice Skillet',
      'Sizzling Student Fajita Deal Bowl',
      'Smoky Fiesta Bean & Cheddar Melt',
    ],
    seasoningName: 'Cumin, smoked paprika, chili flakes & lime/lemon',
    seasoningAmount: '1 tsp each + citrus squeeze',
    prepTimeMinutes: 20,
    servings: 3,
    methodSummary:
      'Toast spices with onions, simmer with tomatoes and beans/protein, then top with melted cheese.',
    tip: 'Scoop leftovers into toasted wraps or crisped quesadillas for zero-effort lunch.',
    preferCarb: 'rice',
  },
  {
    key: 'italian',
    tags: ['italian pasta', 'baked pasta', 'lasagna', 'gnocchi', 'risotto', 'cheesy comfort'],
    keywords: ['italian', 'pasta', 'carbonara', 'bolognese', 'arrabbiata', 'penne', 'pizza', 'baked pasta', 'lasagna', 'gnocchi', 'risotto'],
    titles: [
      'Trattoria Tomato & Cheese Penne',
      'Garlicky Tuscan Baked Pasta Skillet',
      'Creamy Risotto-Style Tomato & Herb Rice',
    ],
    seasoningName: 'Olive oil, oregano, garlic, chili flakes & black pepper',
    seasoningAmount: '1 tbsp oil + 1 tsp herbs',
    prepTimeMinutes: 22,
    servings: 3,
    methodSummary:
      'Simmer garlic and herbs into crushed tomatoes, toss with al dente pasta/rice and melted cheese.',
    tip: 'Save 3 tbsp of starchy pasta cooking water to emulsify the sauce so it clings to every piece.',
    preferCarb: 'pasta',
  },
  {
    key: 'spanish_tapas',
    tags: ['spanish tapas', 'paella', 'pintxos', 'mediterranean'],
    keywords: ['spanish', 'tapas', 'paella', 'pintxos', 'portuguese'],
    titles: [
      'One-Pan Smoky Spanish Deal Rice',
      'Crispy Garlic-Paprika Tapas Skillet',
      'Student Weeknight Paella-Style Pan',
    ],
    seasoningName: 'Smoked paprika (pimentón), garlic, olive oil & bay/oregano',
    seasoningAmount: '1.5 tsp paprika + 1 tbsp olive oil',
    prepTimeMinutes: 25,
    servings: 3,
    methodSummary:
      'Sauté garlic and onions in olive oil with smoked paprika, stir in crushed tomatoes and rice, and let the bottom crisp lightly (socarrat).',
    tip: 'Don’t stir the rice during the final 3 minutes on medium-low heat to build toasted flavor on the bottom.',
    preferCarb: 'rice',
  },
  {
    key: 'mediterranean',
    tags: ['mediterranean', 'greek', 'salads', 'healthy bowls'],
    keywords: ['mediterranean', 'greek', 'med', 'herb', 'lemon', 'olive', 'salad', 'salads'],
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
    key: 'middle_eastern',
    tags: ['lebanese', 'turkish', 'moroccan', 'persian', 'israeli', 'ethiopian'],
    keywords: ['lebanese', 'turkish', 'moroccan', 'persian', 'israeli', 'ethiopian', 'georgian', 'balkan'],
    titles: [
      'Lebanese Garlic-Cumin Chickpea Skillet',
      'Moroccan Spiced Tomato & Rice Tagine',
      'Turkish-Inspired Smoky Hero Plate',
    ],
    seasoningName: 'Cumin, coriander/paprika, garlic, olive oil & lemon juice',
    seasoningAmount: '1.5 tsp warm spices + lemon',
    prepTimeMinutes: 22,
    servings: 3,
    methodSummary:
      'Toast warm spices with caramelized onions, simmer with tomatoes and chickpeas/protein until thick, and finish with herbs & citrus.',
    tip: 'A spoonful of plain yogurt or melted cheese on top balances the warm cumin spice.',
    preferCarb: 'rice',
  },
  {
    key: 'latin_grill',
    tags: ['peruvian', 'brazilian', 'argentinian', 'caribbean', 'bbq grill', 'cajun', 'southern bbq'],
    keywords: ['peruvian', 'brazilian', 'argentinian', 'caribbean', 'cajun', 'bbq', 'grill', 'steak', 'beef', 'soul food'],
    titles: [
      'Peruvian Citrus & Garlic Skillet Rice',
      'Cajun-Spiced Crispy Deal Roast',
      'Chimichurri-Style Seared Protein Bowl',
    ],
    seasoningName: 'Oregano, smoked paprika, garlic, vinegar/lemon & olive oil',
    seasoningAmount: '2 tsp herb-garlic rub',
    prepTimeMinutes: 22,
    servings: 3,
    methodSummary:
      'Sear main protein hard for char, then toss sautéed onions, tomatoes, and greens with vinegar-herb oil over hot rice.',
    tip: 'Pat meat dry before searing so it browns deeply instead of steaming.',
    preferCarb: 'rice',
  },
  {
    key: 'french_european',
    tags: ['french bistro', 'polish', 'german', 'nordic', 'british pub', 'oven roast'],
    keywords: ['french', 'bistro', 'polish', 'german', 'nordic', 'british', 'oven roast', 'slow cooker'],
    titles: [
      'Bistro Garlic & Herb One-Pot Roast',
      'Rustic Farmhouse Skillet Gratin',
      'Savory Mustard-Herb Student Bake',
    ],
    seasoningName: 'Thyme/oregano, garlic, mustard/pepper & olive oil',
    seasoningAmount: '1 tsp herbs + garlic',
    prepTimeMinutes: 25,
    servings: 3,
    methodSummary:
      'Brown protein and sweet onions slowly until golden, simmer in tomato-herb stock, and melt cheese cleanly over the top.',
    tip: 'Cooking onions on medium-low for 6 minutes turns a €1 onion into rich bistro flavor.',
  },
  {
    key: 'seafood_poke',
    tags: ['seafood', 'sushi', 'poke bowls', 'hawaiian', 'pescatarian'],
    keywords: ['seafood', 'sushi', 'poke', 'hawaiian', 'pescatarian', 'salmon', 'tuna', 'shrimp'],
    titles: [
      'Hawaiian Sesame-Soy Poke Rice Bowl',
      'Nordic-Inspired Lemon Herb Deal Bowl',
      'Crispy Pan-Seared Coastal Rice Plate',
    ],
    seasoningName: 'Soy sauce/lemon, garlic, olive oil & black pepper',
    seasoningAmount: '1 tbsp citrus/soy + oil',
    prepTimeMinutes: 15,
    servings: 2,
    methodSummary:
      'Layer warm seasoned rice with crisp sautéed onions, fresh spinach, and high-value proteins glazed in citrus soy.',
    tip: 'Let warm rice cool for 3 minutes before topping with fresh greens so they stay crisp.',
    preferCarb: 'rice',
  },
  {
    key: 'vegan',
    tags: ['vegan', 'vegetarian', 'dairy-free', 'nut-free', 'high-fiber'],
    keywords: ['vegan', 'plant', 'vegetarian', 'meatless', 'veggie', 'tofu', 'dairy-free', 'nut-free', 'high-fiber'],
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
    tags: ['high-protein', 'meal prep', 'keto', 'low-carb', 'gluten-free'],
    keywords: ['protein', 'gym', 'bulk', 'muscle', 'macro', 'high-protein', 'keto', 'low-carb', 'meal prep', 'gluten-free'],
    titles: [
      'High-Protein Macro Saver Plate',
      'Gym-Prep Power Skillet',
      'Low-Carb Double-Protein Melt',
    ],
    seasoningName: 'Garlic powder, smoked paprika, salt & black pepper',
    seasoningAmount: '1 tsp each',
    prepTimeMinutes: 22,
    servings: 2,
    methodSummary:
      'Sear high-protein discounted cuts, pair with greens, beans/carbs, and melted cheese for max protein per euro.',
    tip: 'Split immediately into 2 meal-prep boxes so tomorrow’s post-gym dinner takes 90 seconds.',
  },
  {
    key: 'quick',
    tags: ['15-min dorm', 'air fryer', 'sheet pan', 'one-pot', '5-ingredient', 'zero-waste', 'budget student', 'late-night eats'],
    keywords: ['15-min', '15 min', 'quick', 'dorm', 'fast', 'easy', 'air fryer', 'sheet pan', 'one-pot', '5-ingredient', 'zero-waste', 'budget', 'late-night', 'street food', 'griddled', 'wraps', 'burgers', 'sandwiches', 'breakfast', 'brunch', 'smoothies', 'sweet treats', 'protein shakes'],
    titles: [
      '15-Min One-Pan Dorm Fix',
      'Sheet-Pan Zero-Waste Deal Feast',
      '5-Ingredient Late-Night Skillet',
    ],
    seasoningName: 'Garlic salt, smoked paprika, black pepper & olive oil',
    seasoningAmount: 'pantry pinch',
    prepTimeMinutes: 15,
    servings: 2,
    methodSummary:
      'Toss chopped deal ingredients into one hot pan or air-fryer basket, cook 10–12 minutes until golden, and serve straight away.',
    tip: 'One pan + one spatula = under 2 minutes of cleanup after studying.',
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
    tags: cleanTopic ? [cleanTopic.toLowerCase()] : ['budget student'],
    keywords: [],
    titles: [
      cleanTopic ? `${cleanTopic}-Style Deal Bowl` : 'Custom Student Deal Bowl',
      cleanTopic ? `${cleanTopic} One-Pan Skillet` : 'Custom One-Pan Skillet',
      cleanTopic ? `${cleanTopic} Budget Feast` : 'Custom Budget Feast',
    ],
    seasoningName: 'Garlic, olive oil, smoked paprika, salt & pepper',
    seasoningAmount: 'pantry staples',
    prepTimeMinutes: 20,
    servings: 2,
    methodSummary:
      'Sear aromatics and main discounted ingredients together, simmer with sauce/base, and serve hot.',
    tip: 'Built directly from this week’s cheapest overlapping deals so you spend less per portion.',
  };
}

export interface GenerateCustomOptions {
  isWildcard?: boolean;
  wildcardStyle?: string;
}

export function generateCustomRecipe(
  prompt: string,
  deals: Deal[],
  variantSeed = 0,
  options: GenerateCustomOptions = {}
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

  const baseTitle =
    tpl.key === 'custom'
      ? tpl.titles[variantSeed % tpl.titles.length]
      : options.wildcardStyle && !tpl.titles[variantSeed % tpl.titles.length].toLowerCase().includes(options.wildcardStyle.toLowerCase())
        ? `${options.wildcardStyle}-Style ${tpl.titles[variantSeed % tpl.titles.length]}`
        : tpl.titles[variantSeed % tpl.titles.length];

  const styleTag = (options.wildcardStyle || cleanPrompt).trim().toLowerCase();
  const ingredientTags = chosen
    .map((d) => d.item.split('(')[0].trim().toLowerCase())
    .slice(0, 3);
  const structuredTags = Array.from(
    new Set([styleTag, ...tpl.tags, ...ingredientTags].filter(Boolean))
  );

  let wildcardHighlight: string | undefined;
  if (options.isWildcard && chosen.length > 0) {
    const dealSnippets = chosen
      .slice(0, 2)
      .map((d) => `${d.item.split('(')[0].trim()} (-${d.discountPercent}% at ${d.supermarket})`);
    wildcardHighlight = `Cheap to try today thanks to ${dealSnippets.join(' & ')}`;
  }

  return {
    id: `${options.isWildcard ? 'wildcard' : 'custom'}-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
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
    studentTip: wildcardHighlight ? `${wildcardHighlight}. ${tpl.tip}` : tpl.tip,
    tags: structuredTags,
    isWildcard: Boolean(options.isWildcard),
    wildcardStyle: options.wildcardStyle,
    wildcardHighlight,
  };
}
