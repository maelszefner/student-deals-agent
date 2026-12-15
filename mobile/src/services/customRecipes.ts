import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Deal, Recipe, RecipeIngredient } from '@/types';

const CUSTOM_RECIPES_KEY = 'student_deals_custom_recipes_v1';
const GEMINI_KEY_STORAGE = 'student_deals_gemini_key_v1';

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

export async function getSavedGeminiKey(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(GEMINI_KEY_STORAGE)) ?? '';
  } catch {
    return '';
  }
}

export async function saveGeminiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  if (!trimmed) {
    await AsyncStorage.removeItem(GEMINI_KEY_STORAGE);
    return;
  }
  await AsyncStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
}

interface CuisineTemplate {
  key: string;
  keywords: string[];
  titlePrefix: string;
  seasoningName: string;
  seasoningAmount: string;
  prepTimeMinutes: number;
  servings: number;
  methodSummary: string;
  tip: string;
  preferVegan?: boolean;
}

const CUISINE_TEMPLATES: CuisineTemplate[] = [
  {
    key: 'japanese',
    keywords: ['japanese', 'japan', 'teriyaki', 'ramen', 'donburi', 'katsu', 'miso', 'soy'],
    titlePrefix: 'Japanese-Style Teriyaki Donburi',
    seasoningName: 'Soy sauce, garlic, ginger & pinch of sugar (or mirin)',
    seasoningAmount: '2 tbsp soy + 1 tsp garlic/ginger',
    prepTimeMinutes: 20,
    servings: 2,
    methodSummary:
      'Glaze the seared protein/veggies in soy, garlic, and sugar until glossy, then serve hot over steamed rice or noodles.',
    tip: 'Use a splash of rice vinegar or lemon juice at the end to brighten the sweet-savory glaze.',
  },
  {
    key: 'mexican',
    keywords: ['mexican', 'taco', 'burrito', 'tex-mex', 'chili', 'salsa', 'bowl'],
    titlePrefix: 'Mexican-Spiced Skillet Bowl',
    seasoningName: 'Cumin, smoked paprika, chili flakes & lime juice',
    seasoningAmount: '1 tsp each + half lime',
    prepTimeMinutes: 20,
    servings: 3,
    methodSummary:
      'Toast spices with onions, simmer with tomatoes and legumes/protein, and finish with melted cheese.',
    tip: 'Doubles easily as burrito or quesadilla filling if you have tortillas on hand.',
  },
  {
    key: 'asian',
    keywords: ['asian', 'spicy', 'stir fry', 'stir-fry', 'korean', 'thai', 'wok', 'curry'],
    titlePrefix: 'Spicy Asian Wok Stir-Fry',
    seasoningName: 'Soy sauce, chili flakes, garlic & sesame/cooking oil',
    seasoningAmount: '2 tbsp soy + 1 tsp chili',
    prepTimeMinutes: 15,
    servings: 2,
    methodSummary:
      'Flash-fry aromatics and protein on high heat, toss in greens and carbs, and coat in spicy soy glaze.',
    tip: 'Keep the pan smoking hot so greens wilt in 45 seconds without turning soggy.',
  },
  {
    key: 'mediterranean',
    keywords: ['mediterranean', 'italian', 'greek', 'pasta', 'garlic', 'herb', 'med'],
    titlePrefix: 'Mediterranean Herb & Tomato Skillet',
    seasoningName: 'Olive oil, dried oregano, garlic & black pepper',
    seasoningAmount: '1 tbsp oil + 1 tsp oregano',
    prepTimeMinutes: 25,
    servings: 3,
    methodSummary:
      'Saute onions and garlic in olive oil, simmer with crushed tomatoes and herbs, then fold in greens and cheese.',
    tip: 'Save a ladle of starchy pasta/rice water to make the tomato sauce silky without cream.',
  },
  {
    key: 'vegan',
    keywords: ['vegan', 'plant', 'vegetarian', 'meatless', 'veggie'],
    titlePrefix: 'Plant-Powered Student Deal Bowl',
    seasoningName: 'Smoked paprika, garlic powder, cumin & olive oil',
    seasoningAmount: '1 tsp spices + 1 tbsp oil',
    prepTimeMinutes: 20,
    servings: 3,
    methodSummary:
      'Crisp chickpeas or plant protein with onions and spices, simmer with tomatoes, and serve over grains and greens.',
    tip: 'Roasting or pan-searing chickpeas first gives them a crispy, meaty bite.',
    preferVegan: true,
  },
  {
    key: 'protein',
    keywords: ['protein', 'gym', 'bulk', 'muscle', 'macro', 'high-protein', 'high protein'],
    titlePrefix: 'High-Protein Macro Saver Plate',
    seasoningName: 'Garlic powder, smoked paprika, salt & pepper',
    seasoningAmount: '1 tsp each',
    prepTimeMinutes: 22,
    servings: 2,
    methodSummary:
      'Sear high-protein discounted cuts, pair with slow-digesting carbs, greens, and cheese for maximum macros per euro.',
    tip: 'Cook double portions right away so tomorrow’s post-class meal is ready in 90 seconds.',
  },
  {
    key: 'quick',
    keywords: ['15-min', '15 min', 'quick', 'dorm', 'fast', 'lazy', 'microwave', 'easy'],
    titlePrefix: '15-Minute Dorm Pan Fix',
    seasoningName: 'Garlic salt, black pepper & olive oil',
    seasoningAmount: 'pantry pinch',
    prepTimeMinutes: 15,
    servings: 2,
    methodSummary:
      'Dump-and-simmer everything in one pan or pot with minimal chopping and zero fancy equipment.',
    tip: 'One pan + one wooden spoon = 2 minutes of washing up.',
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
    titlePrefix: cleanTopic ? `${cleanTopic} Deal Bowl` : 'Custom Student Deal Bowl',
    seasoningName: 'Garlic, olive oil, paprika, salt & pepper',
    seasoningAmount: 'pantry staples',
    prepTimeMinutes: 20,
    servings: 2,
    methodSummary:
      'Sear aromatics and main discounted ingredients together, simmer with sauce/base, and serve hot.',
    tip: 'Built directly from this week’s cheapest overlapping deals so you spend less per portion.',
  };
}

function buildLocalRecipeFromDeals(prompt: string, deals: Deal[]): Recipe {
  const tpl = pickMatchingTemplate(prompt);

  const usableDeals = deals.filter((d) => {
    if (!tpl.preferVegan) return true;
    const cat = d.category.toLowerCase();
    const item = d.item.toLowerCase();
    return !cat.includes('meat') && !cat.includes('dairy') && !item.includes('chicken') && !item.includes('cheese');
  });

  const pool = usableDeals.length >= 2 ? usableDeals : deals;

  // Prefer rice for Japanese/Asian, pasta for Mediterranean/Italian, otherwise pick top 4 deals
  const lower = prompt.toLowerCase();
  const prioritized = [...pool].sort((a, b) => {
    const score = (d: Deal) => {
      const name = d.item.toLowerCase();
      let s = d.discountPercent;
      if ((lower.includes('japanese') || lower.includes('asian')) && name.includes('rice')) s += 40;
      if ((lower.includes('italian') || lower.includes('pasta')) && name.includes('pasta')) s += 40;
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

  const title =
    prompt.trim().length > 3 && tpl.key !== 'custom'
      ? `${tpl.titlePrefix} (${prompt.trim().slice(0, 28)})`
      : tpl.titlePrefix;

  return {
    id: `custom-${Date.now()}`,
    title,
    prepTimeMinutes: tpl.prepTimeMinutes,
    servings: tpl.servings,
    estimatedCostPerServing: perServing,
    totalEstimatedCost: totalRounded,
    difficulty: 'Easy',
    overlappingDealItems: chosen.map((d) => d.item),
    ingredients,
    steps: [
      `Prep half packs of ${firstItem} and ${secondItem} while heating 1 tbsp oil in a deep skillet.`,
      `Cook ${firstItem} for 5-7 minutes until browned or tender.`,
      `Add ${thirdItem} and ${tpl.seasoningName}; ${tpl.methodSummary}`,
      `Serve hot in ${tpl.servings} bowls and refrigerate any leftovers for tomorrow.`,
    ],
    studentTip: tpl.tip,
  };
}

function extractJson(text: string): unknown {
  const cleaned = text.trim();
  const match = cleaned.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/);
  if (match) return JSON.parse(match[1]);
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return JSON.parse(cleaned.slice(start, end + 1));
  }
  return JSON.parse(cleaned);
}

export async function generateCustomRecipe(
  prompt: string,
  deals: Deal[],
  currency: string,
  geminiApiKey?: string
): Promise<{ recipe: Recipe; mode: 'gemini' | 'instant' }> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    throw new Error('Describe what kind of recipe you want first (e.g. "Japanese chicken bowl").');
  }

  const key = (geminiApiKey ?? '').trim();
  if (key) {
    try {
      const dealsSummary = deals.map((d) => ({
        item: d.item,
        supermarket: d.supermarket,
        salePrice: d.salePrice,
        unit: d.unit,
      }));
      const sysPrompt = `Create 1 budget student recipe matching the user's request "${cleanPrompt}" using as many of these discounted supermarket items as fit naturally: ${JSON.stringify(dealsSummary)}. Currency: ${currency}. Return ONLY valid JSON matching: {"title": string, "prepTimeMinutes": number, "servings": number, "estimatedCostPerServing": number, "totalEstimatedCost": number, "difficulty": "Easy" | "Medium", "overlappingDealItems": string[], "ingredients": [{"name": string, "amount": string, "onSale": boolean, "supermarket": string | null}], "steps": string[], "studentTip": string}.`;

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
          }),
        }
      );

      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        if (text) {
          const parsed = extractJson(text) as Partial<Recipe>;
          if (parsed.title && Array.isArray(parsed.ingredients) && Array.isArray(parsed.steps)) {
            return {
              mode: 'gemini',
              recipe: {
                id: `custom-${Date.now()}`,
                title: parsed.title,
                prepTimeMinutes: Number(parsed.prepTimeMinutes) || 20,
                servings: Number(parsed.servings) || 2,
                estimatedCostPerServing: Number(parsed.estimatedCostPerServing) || 1.5,
                totalEstimatedCost: Number(parsed.totalEstimatedCost) || 3.0,
                difficulty: parsed.difficulty === 'Medium' ? 'Medium' : 'Easy',
                overlappingDealItems: Array.isArray(parsed.overlappingDealItems)
                  ? parsed.overlappingDealItems
                  : [],
                ingredients: parsed.ingredients,
                steps: parsed.steps,
                studentTip:
                  parsed.studentTip ||
                  'Use discounted ingredients across multiple meals this week to save extra.',
              },
            };
          }
        }
      }
    } catch {
      // Fall back cleanly to instant local recipe generator.
    }
  }

  return {
    mode: 'instant',
    recipe: buildLocalRecipeFromDeals(cleanPrompt, deals),
  };
}
