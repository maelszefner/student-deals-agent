import AsyncStorage from '@react-native-async-storage/async-storage';

import { generateCustomRecipe } from '@/services/customRecipes';
import type { Deal, Recipe, RecipeMacros, SwipeSignals } from '@/types';

const SWIPE_SIGNALS_KEY = 'student_deals_swipe_signals_v1';

export const EMPTY_SWIPE_SIGNALS: SwipeSignals = {
  likedTags: {},
  dislikedTags: {},
  likedIngredients: {},
  dislikedIngredients: {},
  totalRight: 0,
  totalLeft: 0,
};

export async function getSwipeSignals(): Promise<SwipeSignals> {
  try {
    const raw = await AsyncStorage.getItem(SWIPE_SIGNALS_KEY);
    if (!raw) return EMPTY_SWIPE_SIGNALS;
    const parsed = JSON.parse(raw) as Partial<SwipeSignals>;
    return {
      likedTags: parsed.likedTags ?? {},
      dislikedTags: parsed.dislikedTags ?? {},
      likedIngredients: parsed.likedIngredients ?? {},
      dislikedIngredients: parsed.dislikedIngredients ?? {},
      totalRight: parsed.totalRight ?? 0,
      totalLeft: parsed.totalLeft ?? 0,
    };
  } catch {
    return EMPTY_SWIPE_SIGNALS;
  }
}

export async function saveSwipeSignals(signals: SwipeSignals): Promise<void> {
  await AsyncStorage.setItem(SWIPE_SIGNALS_KEY, JSON.stringify(signals));
}

function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase();
}

export function inferRecipeTags(recipe: Recipe): string[] {
  const haystack = [
    recipe.title,
    ...recipe.overlappingDealItems,
    ...recipe.ingredients.map((i) => i.name),
  ]
    .join(' ')
    .toLowerCase();

  const tags = new Set<string>(recipe.tags?.map(normalizeTag) ?? []);
  const rules: Array<[string, string[]]> = [
    ['japanese', ['japanese', 'teriyaki', 'ramen', 'donburi', 'shoyu', 'tokyo', 'soy', 'miso', 'katsu', 'sushi', 'poke']],
    ['italian pasta', ['pasta', 'penne', 'spaghetti', 'italian', 'trattoria', 'arrabbiata', 'oregano', 'pizza', 'baked pasta']],
    ['mexican', ['mexican', 'burrito', 'taco', 'tacos', 'tex-mex', 'fiesta', 'cumin', 'chili']],
    ['high-protein', ['chicken', 'protein', 'gym', 'chickpea', 'cheddar', 'macro', 'steak', 'beef', 'keto', 'low-carb']],
    ['spicy asian', ['spicy', 'wok', 'stir-fry', 'thai', 'korean', 'seoul', 'bangkok', 'pho', 'vietnamese', 'noodles', 'dim sum', 'chinese']],
    ['mediterranean', ['mediterranean', 'greek', 'olive', 'aegean', 'lemon', 'tapas', 'paella', 'lebanese', 'turkish', 'moroccan']],
    ['indian curry', ['curry', 'masala', 'tikka', 'indian']],
    ['vegan', ['vegan', 'plant', 'vegetarian', 'chickpea', 'spinach', 'tofu', 'salad', 'high-fiber', 'healthy']],
    ['cheesy comfort', ['cheddar', 'cheese', 'cheesy', 'bake', 'melt', 'burger', 'sandwich', 'pizza']],
    ['15-min dorm', ['15-min', '15 min', 'dorm', 'one-pan', 'one-pot', 'quick', 'air fryer', 'wrap', 'meal prep', 'budget']],
    ['chicken', ['chicken']],
    ['rice bowls', ['rice', 'bowl', 'bowls', 'donburi', 'poke']],
    ['seafood', ['fish', 'salmon', 'tuna', 'shrimp', 'prawn', 'seafood', 'paella', 'poke']],
    ['soups & stews', ['soup', 'stew', 'broth', 'pho', 'ramen', 'slow cooker']],
    ['breakfast', ['breakfast', 'brunch', 'egg', 'oat', 'pancake', 'smoothie']],
  ];

  for (const [tag, keywords] of rules) {
    if (keywords.some((kw) => haystack.includes(kw))) {
      tags.add(tag);
    }
  }
  return Array.from(tags);
}

export function extractSupermarketsUsed(recipe: Recipe): string[] {
  const stores = new Set<string>();
  for (const ing of recipe.ingredients) {
    if (ing.onSale && ing.supermarket) {
      stores.add(ing.supermarket.trim());
    }
  }
  return Array.from(stores);
}

export function computeRecipeMacros(recipe: Recipe, deals: Deal[]): RecipeMacros {
  if (recipe.macros) return recipe.macros;

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFiber = 0;
  let matchedCount = 0;

  for (const ing of recipe.ingredients) {
    const ingLower = ing.name.toLowerCase();
    const matchedDeal = deals.find((d) => {
      const dLower = d.item.toLowerCase();
      return (
        dLower.includes(ingLower.split('(')[0].trim()) ||
        ingLower.includes(dLower.split('(')[0].trim()) ||
        (ingLower.includes('chicken') && dLower.includes('chicken')) ||
        (ingLower.includes('penne') && dLower.includes('penne')) ||
        (ingLower.includes('tomato') && dLower.includes('tomato')) ||
        (ingLower.includes('spinach') && dLower.includes('spinach')) ||
        (ingLower.includes('chickpea') && dLower.includes('chickpea')) ||
        (ingLower.includes('cheddar') && dLower.includes('cheddar')) ||
        (ingLower.includes('rice') && dLower.includes('rice')) ||
        (ingLower.includes('onion') && dLower.includes('onion'))
      );
    });

    if (matchedDeal?.macros) {
      matchedCount += 1;
      // Estimate ~150g average ingredient contribution across the recipe batch
      const factor = matchedDeal.category === 'Produce' ? 1.0 : 1.8;
      totalCalories += matchedDeal.macros.caloriesPer100g * factor;
      totalProtein += matchedDeal.macros.proteinG * factor;
      totalCarbs += matchedDeal.macros.carbsG * factor;
      totalFat += matchedDeal.macros.fatG * factor;
      totalFiber += matchedDeal.macros.fiberG * factor;
    }
  }

  if (matchedCount === 0) {
    return {
      caloriesPerServing: 460,
      proteinG: 26,
      carbsG: 52,
      fatG: 14,
      fiberG: 6,
    };
  }

  const servings = Math.max(1, recipe.servings);
  // Add small ~55 kcal/serving pantry oil/seasoning allowance
  return {
    caloriesPerServing: Math.round(totalCalories / servings + 55),
    proteinG: Math.round((totalProtein / servings) * 10) / 10,
    carbsG: Math.round((totalCarbs / servings) * 10) / 10,
    fatG: Math.round((totalFat / servings + 4) * 10) / 10,
    fiberG: Math.round((totalFiber / servings) * 10) / 10,
  };
}

export function enrichRecipe(recipe: Recipe, deals: Deal[]): Recipe {
  const supermarketsUsed = extractSupermarketsUsed(recipe);
  return {
    ...recipe,
    macros: computeRecipeMacros(recipe, deals),
    tags: inferRecipeTags(recipe),
    supermarketsUsed,
    isSingleStore: supermarketsUsed.length <= 1,
  };
}

export async function recordRecipeSwipe(
  recipe: Recipe,
  direction: 'right' | 'left'
): Promise<SwipeSignals> {
  const signals = await getSwipeSignals();
  const tags = inferRecipeTags(recipe);
  const delta = 2;

  if (direction === 'right') {
    signals.totalRight += 1;
    for (const tag of tags) {
      signals.likedTags[tag] = (signals.likedTags[tag] ?? 0) + delta;
    }
    for (const item of recipe.overlappingDealItems) {
      const key = normalizeTag(item);
      signals.likedIngredients[key] = (signals.likedIngredients[key] ?? 0) + delta;
    }
  } else {
    signals.totalLeft += 1;
    for (const tag of tags) {
      signals.dislikedTags[tag] = (signals.dislikedTags[tag] ?? 0) + delta;
    }
    for (const item of recipe.overlappingDealItems) {
      const key = normalizeTag(item);
      signals.dislikedIngredients[key] = (signals.dislikedIngredients[key] ?? 0) + delta;
    }
  }

  await saveSwipeSignals(signals);
  return signals;
}

export async function undoRecipeSwipe(
  recipe: Recipe,
  direction: 'right' | 'left'
): Promise<SwipeSignals> {
  const signals = await getSwipeSignals();
  const tags = inferRecipeTags(recipe);

  if (direction === 'right') {
    signals.totalRight = Math.max(0, signals.totalRight - 1);
    for (const tag of tags) {
      signals.likedTags[tag] = Math.max(0, (signals.likedTags[tag] ?? 0) - 2);
    }
  } else {
    signals.totalLeft = Math.max(0, signals.totalLeft - 1);
    for (const tag of tags) {
      signals.dislikedTags[tag] = Math.max(0, (signals.dislikedTags[tag] ?? 0) - 2);
    }
  }

  await saveSwipeSignals(signals);
  return signals;
}

function buildSingleStoreCandidates(
  deals: Deal[],
  foodLikes: string[],
  batchNumber: number
): Recipe[] {
  const byStore = new Map<string, Deal[]>();
  for (const deal of deals) {
    const list = byStore.get(deal.supermarket) ?? [];
    list.push(deal);
    byStore.set(deal.supermarket, list);
  }

  const candidates: Recipe[] = [];
  let idx = 0;
  for (const [store, storeDeals] of byStore.entries()) {
    if (storeDeals.length < 2) continue;
    const vibe =
      foodLikes[(idx + batchNumber) % Math.max(1, foodLikes.length)] || 'High-Protein';
    const generated = generateCustomRecipe(vibe, storeDeals, idx + batchNumber);
    candidates.push({
      ...generated,
      id: `auto-single-${store.toLowerCase()}-b${batchNumber}-${idx}`,
      title: `${store} One-Stop ${generated.title}`,
      studentTip: `Every discounted item here comes from ${store}—one trip, zero detours.`,
    });
    idx += 1;
  }
  return candidates;
}

function buildFoodLikeCandidates(
  deals: Deal[],
  foodLikes: string[],
  signals: SwipeSignals,
  batchNumber: number
): Recipe[] {
  const rankedTags = Object.entries(signals.likedTags)
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag);

  const vibes = Array.from(new Set([...foodLikes, ...rankedTags, 'Japanese', 'Mexican', 'Mediterranean', '15-Min Dorm']));
  const results: Recipe[] = [];
  const startOffset = batchNumber * 3;

  for (let i = 0; i < 4; i += 1) {
    const vibe = vibes[(startOffset + i) % vibes.length] || 'High-Protein';
    const generated = generateCustomRecipe(vibe, deals, startOffset + i);
    results.push({
      ...generated,
      id: `auto-batch${batchNumber}-${vibe.toLowerCase().replace(/[^a-z0-9]/g, '')}-${i}`,
    });
  }
  return results;
}

function computeGoalScore(recipe: Recipe, goals: string[]): number {
  let bonus = 0;
  const macros = recipe.macros;
  const tags = recipe.tags ?? [];
  const titleLower = recipe.title.toLowerCase();

  for (const goal of goals) {
    const g = goal.toLowerCase();
    if (g.includes('bill') || g.includes('35%') || g.includes('cheap') || g.includes('budget')) {
      if (recipe.estimatedCostPerServing <= 1.35) bonus += 24;
      else if (recipe.estimatedCostPerServing <= 1.85) bonus += 12;
    } else if (g.includes('protein') || g.includes('macro') || g.includes('gym')) {
      if ((macros?.proteinG ?? 0) >= 24) bonus += 28;
      else if ((macros?.proteinG ?? 0) >= 18) bonus += 15;
    } else if (g.includes('takeout') || g.includes('restaurant')) {
      if (
        tags.some((t) =>
          ['japanese', 'mexican', 'spicy asian', 'indian curry', 'cheesy comfort'].includes(t)
        )
      ) {
        bonus += 18;
      }
    } else if (g.includes('15-min') || g.includes('quick') || g.includes('fast')) {
      if (recipe.prepTimeMinutes <= 20) bonus += 26;
    } else if (g.includes('fewer supermarkets') || g.includes('fewer stores')) {
      if (recipe.isSingleStore) bonus += 30;
    } else if (g.includes('waste')) {
      bonus += recipe.overlappingDealItems.length * 6;
    } else {
      const words = g.split(/\s+/).filter((w) => w.length > 3);
      if (words.some((w) => titleLower.includes(w) || tags.some((t) => t.includes(w)))) {
        bonus += 18;
      }
    }
  }
  return bonus;
}

export function buildPersonalizedMealDeck(
  deals: Deal[],
  baseRecipes: Recipe[],
  customRecipes: Recipe[],
  foodLikes: string[],
  goals: string[],
  signals: SwipeSignals,
  batchNumber = 0
): Recipe[] {
  const normalizedLikes = foodLikes.map(normalizeTag);

  const singleStoreMeals = buildSingleStoreCandidates(deals, foodLikes, batchNumber);
  const likeMeals = buildFoodLikeCandidates(deals, foodLikes, signals, batchNumber);

  const rawPool =
    batchNumber === 0
      ? [...baseRecipes, ...singleStoreMeals, ...likeMeals]
      : [...singleStoreMeals, ...likeMeals, ...baseRecipes];

  const seenTitles = new Set(batchNumber === 0 ? customRecipes.map((r) => r.title.toLowerCase()) : []);
  const uniquePool: Recipe[] = [];

  for (const recipe of rawPool) {
    const key = recipe.title.toLowerCase();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    uniquePool.push(enrichRecipe(recipe, deals));
  }

  const scoreRecipe = (recipe: Recipe): number => {
    let score = 0;

    // 1. Prioritize same-supermarket meals (while keeping mixed-store meals in deck)
    const storeCount = recipe.supermarketsUsed?.length ?? 0;
    if (storeCount <= 1) score += 35;
    else if (storeCount === 2) score += 15;

    // 2. Match user's onboarding foodLikes (tags + title/ingredient substring fallback across 61 styles)
    const tags = recipe.tags ?? [];
    const textHaystack = `${recipe.title} ${recipe.ingredients.map((i) => i.name).join(' ')}`.toLowerCase();
    for (const like of normalizedLikes) {
      const tokens = like.split(/[\s&/-]+/).filter((t) => t.length >= 3);
      if (
        tags.some((t) => t.includes(like) || like.includes(t)) ||
        tokens.some((tok) => textHaystack.includes(tok))
      ) {
        score += 20;
      }
    }

    // 3. Consider user's onboarding goals
    score += computeGoalScore(recipe, goals);

    // 4. Learn from swipe right / swipe left history
    for (const tag of tags) {
      score += (signals.likedTags[tag] ?? 0) * 8;
      score -= (signals.dislikedTags[tag] ?? 0) * 7;
    }
    for (const item of recipe.overlappingDealItems) {
      const k = normalizeTag(item);
      score += (signals.likedIngredients[k] ?? 0) * 4;
      score -= (signals.dislikedIngredients[k] ?? 0) * 4;
    }

    // 5. Budget efficiency bonus
    score += Math.max(0, 10 - recipe.estimatedCostPerServing * 3);
    return score;
  };

  const rankedPool = uniquePool.sort((a, b) => scoreRecipe(b) - scoreRecipe(a));
  if (batchNumber > 0) {
    return rankedPool.slice(0, 8);
  }

  const enrichedCustom = customRecipes.map((r) => enrichRecipe(r, deals));
  return [...enrichedCustom, ...rankedPool];
}
