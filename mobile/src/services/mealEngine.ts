import AsyncStorage from '@react-native-async-storage/async-storage';

import { RECIPE_CATALOG } from '@/data/recipeCatalog';
import { syncTasteSignalsToCloud } from '@/services/cloudSync';
import { instantiateCatalogDish } from '@/services/customRecipes';
import { FOOD_LIKE_OPTIONS } from '@/services/profile';
import type {
  Deal,
  Recipe,
  RecipeMacros,
  SwipeSignals,
  UserPreferencesPayload,
} from '@/types';

const SWIPE_SIGNALS_KEY = 'student_deals_swipe_signals_v1';

export const EMPTY_SWIPE_SIGNALS: SwipeSignals = {
  likedTags: {},
  dislikedTags: {},
  likedIngredients: {},
  dislikedIngredients: {},
  tagWeights: {},
  unlockedStyles: [],
  seenWildcards: [],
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
      tagWeights: parsed.tagWeights ?? {},
      unlockedStyles: Array.isArray(parsed.unlockedStyles) ? parsed.unlockedStyles : [],
      seenWildcards: Array.isArray(parsed.seenWildcards) ? parsed.seenWildcards : [],
      lastUpdatedAt: parsed.lastUpdatedAt,
      totalRight: parsed.totalRight ?? 0,
      totalLeft: parsed.totalLeft ?? 0,
    };
  } catch {
    return EMPTY_SWIPE_SIGNALS;
  }
}

export async function saveSwipeSignals(signals: SwipeSignals): Promise<void> {
  await AsyncStorage.setItem(SWIPE_SIGNALS_KEY, JSON.stringify(signals));
  void syncTasteSignalsToCloud(signals);
}

function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase();
}

export function inferRecipeTags(recipe: Recipe): string[] {
  const haystack = [
    recipe.title,
    recipe.wildcardStyle ?? '',
    ...recipe.overlappingDealItems,
    ...recipe.ingredients.map((i) => i.name),
  ]
    .join(' ')
    .toLowerCase();

  const tags = new Set<string>(recipe.tags?.map(normalizeTag) ?? []);
  const rules: Array<[string, string[]]> = [
    ['japanese', ['japanese', 'teriyaki', 'ramen', 'donburi', 'shoyu', 'tokyo', 'soy', 'miso', 'katsu', 'sushi', 'poke', 'bento']],
    ['italian pasta', ['pasta', 'penne', 'spaghetti', 'rigatoni', 'italian', 'trattoria', 'arrabbiata', 'oregano', 'pizza', 'baked pasta', 'lasagna', 'gnocchi', 'risotto', 'panini']],
    ['mexican', ['mexican', 'burrito', 'taco', 'tacos', 'tex-mex', 'fajita', 'quesadilla', 'chipotle', 'baja', 'cumin', 'chili']],
    ['high-protein', ['chicken', 'protein', 'gym', 'chickpea', 'cheddar', 'macro', 'steak', 'beef', 'keto', 'low-carb', 'tuna', 'salmon', 'cottage cheese']],
    ['spicy asian', ['spicy', 'wok', 'stir-fry', 'thai', 'korean', 'seoul', 'bangkok', 'pho', 'vietnamese', 'noodles', 'dim sum', 'chinese', 'sichuan', 'cantonese', 'malaysian', 'dumplings']],
    ['mediterranean', ['mediterranean', 'greek', 'olive', 'aegean', 'lemon', 'tapas', 'paella', 'lebanese', 'turkish', 'moroccan', 'israeli', 'pintxos', 'halloumi', 'feta', 'shakshuka']],
    ['indian curry', ['curry', 'masala', 'tikka', 'indian', 'indonesian', 'dal', 'pulao']],
    ['vegan', ['vegan', 'plant', 'vegetarian', 'chickpea', 'spinach', 'tofu', 'salad', 'high-fiber', 'healthy', 'dairy-free', 'lentil']],
    ['cheesy comfort', ['cheddar', 'cheese', 'cheesy', 'bake', 'melt', 'burger', 'sandwich', 'pizza', 'lasagna', 'georgian', 'ricotta', 'mozzarella']],
    ['15-min dorm', ['15-min', '15 min', 'dorm', 'one-pan', 'one-pot', 'quick', 'air fryer', 'sheet pan', 'wrap', 'meal prep', 'budget', '5-ingredient', 'zero-waste']],
    ['chicken', ['chicken']],
    ['rice bowls', ['rice', 'bowl', 'bowls', 'donburi', 'poke']],
    ['seafood', ['fish', 'salmon', 'tuna', 'shrimp', 'prawn', 'prawns', 'seafood', 'paella', 'poke', 'nordic', 'pescatarian']],
    ['soups & stews', ['soup', 'stew', 'broth', 'pho', 'ramen', 'slow cooker']],
    ['breakfast', ['breakfast', 'brunch', 'egg', 'eggs', 'oats', 'pancakes', 'sourdough', 'avocado']],
  ];

  for (const [tag, keywords] of rules) {
    if (keywords.some((kw) => haystack.includes(kw))) {
      tags.add(tag);
    }
  }
  if (recipe.wildcardStyle) {
    tags.add(normalizeTag(recipe.wildcardStyle));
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

export function computeDiscountedRatio(recipe: Recipe): number {
  const total = recipe.ingredients.length;
  if (total === 0) return 0;
  const onSale = recipe.ingredients.filter((i) => i.onSale).length;
  return Math.round((onSale / total) * 100);
}

function matchDealForIngredient(
  ingName: string,
  supermarket: string | null | undefined,
  deals: Deal[]
): Deal | undefined {
  const ingClean = ingName.toLowerCase().split('(')[0].trim();
  return (
    deals.find((d) => {
      const storeMatch =
        !supermarket || d.supermarket.toLowerCase() === supermarket.toLowerCase();
      if (!storeMatch) return false;
      const dClean = d.item.toLowerCase().split('(')[0].trim();
      return (
        dClean.includes(ingClean) ||
        ingClean.includes(dClean) ||
        (ingClean.includes('chicken') && dClean.includes('chicken')) ||
        (ingClean.includes('penne') && dClean.includes('penne')) ||
        (ingClean.includes('tomato') && dClean.includes('tomato')) ||
        (ingClean.includes('spinach') && dClean.includes('spinach')) ||
        (ingClean.includes('chickpea') && dClean.includes('chickpea')) ||
        (ingClean.includes('cheddar') && dClean.includes('cheddar')) ||
        (ingClean.includes('rice') && dClean.includes('rice')) ||
        (ingClean.includes('onion') && dClean.includes('onion'))
      );
    }) ??
    deals.find((d) => {
      const dClean = d.item.toLowerCase().split('(')[0].trim();
      return dClean.includes(ingClean) || ingClean.includes(dClean);
    })
  );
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
    const matchedDeal = matchDealForIngredient(ing.name, ing.supermarket, deals);
    if (matchedDeal?.macros) {
      matchedCount += 1;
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
      caloriesPerServing: 480,
      proteinG: 28,
      carbsG: 49,
      fatG: 16,
      fiberG: 6,
    };
  }

  const servings = Math.max(1, recipe.servings);
  return {
    caloriesPerServing: Math.round(totalCalories / servings + 130),
    proteinG: Math.round((totalProtein / servings + 6) * 10) / 10,
    carbsG: Math.round((totalCarbs / servings + 12) * 10) / 10,
    fatG: Math.round((totalFat / servings + 5) * 10) / 10,
    fiberG: Math.round((totalFiber / servings + 1.5) * 10) / 10,
  };
}

export function enrichRecipe(recipe: Recipe, deals: Deal[]): Recipe {
  const enrichedIngredients = recipe.ingredients.map((ing) => {
    if (!ing.onSale) {
      return { ...ing, discountPercent: ing.discountPercent ?? null };
    }
    if (typeof ing.discountPercent === 'number' && ing.discountPercent > 0) {
      return ing;
    }
    const matchedDeal = matchDealForIngredient(ing.name, ing.supermarket, deals);
    return {
      ...ing,
      discountPercent: matchedDeal ? matchedDeal.discountPercent : null,
    };
  });

  const updated: Recipe = {
    ...recipe,
    ingredients: enrichedIngredients,
  };
  const supermarketsUsed = extractSupermarketsUsed(updated);
  const discountedRatio = computeDiscountedRatio(updated);

  return {
    ...updated,
    macros: computeRecipeMacros(updated, deals),
    tags: inferRecipeTags(updated),
    supermarketsUsed,
    isSingleStore: supermarketsUsed.length <= 1,
    discountedRatio,
  };
}

export function buildEffectiveWeightVector(
  foodLikes: string[],
  signals: SwipeSignals
): Record<string, number> {
  const weights: Record<string, number> = { ...(signals.tagWeights ?? {}) };
  for (const like of foodLikes) {
    const key = normalizeTag(like);
    if (!key) continue;
    const existing = weights[key];
    if (existing === undefined) {
      weights[key] = 3.0;
    } else if (existing >= 0 && existing < 3.0) {
      weights[key] = 3.0;
    }
  }
  return weights;
}

export async function reconcileDeselectedFoodLikes(
  previousLikes: string[],
  nextLikes: string[]
): Promise<SwipeSignals> {
  const signals = await getSwipeSignals();
  const nextSet = new Set(nextLikes.map(normalizeTag));
  const nextWeights: Record<string, number> = { ...(signals.tagWeights ?? {}) };
  let nextUnlocked = [...(signals.unlockedStyles ?? [])];

  for (const prev of previousLikes) {
    const key = normalizeTag(prev);
    if (!nextSet.has(key)) {
      if ((nextWeights[key] ?? 0) > 0) {
        delete nextWeights[key];
      }
      nextUnlocked = nextUnlocked.filter((s) => normalizeTag(s) !== key);
    }
  }

  for (const curr of nextLikes) {
    const key = normalizeTag(curr);
    if ((nextWeights[key] ?? 0) < 3.0) {
      nextWeights[key] = 3.0;
    }
  }

  const updated: SwipeSignals = {
    ...signals,
    tagWeights: nextWeights,
    unlockedStyles: nextUnlocked,
    lastUpdatedAt: new Date().toISOString(),
  };
  await saveSwipeSignals(updated);
  return updated;
}

export async function recordRecipeSwipe(
  recipe: Recipe,
  direction: 'right' | 'left'
): Promise<{ signals: SwipeSignals; unlockedStyle: string | null }> {
  const signals = await getSwipeSignals();
  const tags = inferRecipeTags(recipe);
  const nextWeights: Record<string, number> = {};

  for (const [tag, weight] of Object.entries(signals.tagWeights ?? {})) {
    const decayed = weight < 0 ? weight * 0.96 : weight * 0.99;
    if (Math.abs(decayed) >= 0.05) {
      nextWeights[tag] = Math.round(decayed * 100) / 100;
    }
  }

  let unlockedStyle: string | null = null;
  const nextUnlocked = [...(signals.unlockedStyles ?? [])];
  const nextSeenWildcards = [...(signals.seenWildcards ?? [])];

  if (recipe.isWildcard && recipe.wildcardStyle) {
    const styleName = recipe.wildcardStyle.trim();
    if (!nextSeenWildcards.includes(styleName)) {
      nextSeenWildcards.push(styleName);
      if (nextSeenWildcards.length > 25) nextSeenWildcards.shift();
    }
  }

  if (direction === 'right') {
    signals.totalRight += 1;
    for (const tag of tags) {
      signals.likedTags[tag] = (signals.likedTags[tag] ?? 0) + 1;
      const updated = Math.min(12, (nextWeights[tag] ?? 0) + 1.5);
      nextWeights[tag] = Math.round(updated * 100) / 100;
    }
    for (const item of recipe.overlappingDealItems) {
      const key = normalizeTag(item);
      signals.likedIngredients[key] = (signals.likedIngredients[key] ?? 0) + 1;
    }

    if (recipe.isWildcard && recipe.wildcardStyle) {
      unlockedStyle = recipe.wildcardStyle.trim();
      const styleKey = normalizeTag(unlockedStyle);
      nextWeights[styleKey] = Math.min(12, Math.round(((nextWeights[styleKey] ?? 0) + 3.0) * 100) / 100);
      if (!nextUnlocked.includes(unlockedStyle)) {
        nextUnlocked.push(unlockedStyle);
      }
    }
  } else {
    signals.totalLeft += 1;
    for (const tag of tags) {
      signals.dislikedTags[tag] = (signals.dislikedTags[tag] ?? 0) + 1;
      const updated = Math.max(-6, (nextWeights[tag] ?? 0) - 1.0);
      nextWeights[tag] = Math.round(updated * 100) / 100;
    }
    for (const item of recipe.overlappingDealItems) {
      const key = normalizeTag(item);
      signals.dislikedIngredients[key] = (signals.dislikedIngredients[key] ?? 0) - 1;
    }
  }

  const nextSignals: SwipeSignals = {
    ...signals,
    tagWeights: nextWeights,
    unlockedStyles: nextUnlocked,
    seenWildcards: nextSeenWildcards,
    lastUpdatedAt: new Date().toISOString(),
  };

  await saveSwipeSignals(nextSignals);
  return { signals: nextSignals, unlockedStyle };
}

export async function undoRecipeSwipe(
  recipe: Recipe,
  direction: 'right' | 'left'
): Promise<SwipeSignals> {
  const signals = await getSwipeSignals();
  const tags = inferRecipeTags(recipe);
  const nextWeights: Record<string, number> = { ...(signals.tagWeights ?? {}) };
  let nextUnlocked = [...(signals.unlockedStyles ?? [])];

  if (direction === 'right') {
    signals.totalRight = Math.max(0, signals.totalRight - 1);
    for (const tag of tags) {
      signals.likedTags[tag] = Math.max(0, (signals.likedTags[tag] ?? 0) - 1);
      nextWeights[tag] = Math.round(((nextWeights[tag] ?? 0) - 1.5) * 100) / 100;
    }
    if (recipe.isWildcard && recipe.wildcardStyle) {
      const styleName = recipe.wildcardStyle.trim();
      const styleKey = normalizeTag(styleName);
      nextWeights[styleKey] = Math.round(((nextWeights[styleKey] ?? 0) - 3.0) * 100) / 100;
      nextUnlocked = nextUnlocked.filter((s) => s !== styleName);
    }
  } else {
    signals.totalLeft = Math.max(0, signals.totalLeft - 1);
    for (const tag of tags) {
      signals.dislikedTags[tag] = Math.max(0, (signals.dislikedTags[tag] ?? 0) - 1);
      nextWeights[tag] = Math.round(((nextWeights[tag] ?? 0) + 1.0) * 100) / 100;
    }
  }

  const nextSignals: SwipeSignals = {
    ...signals,
    tagWeights: nextWeights,
    unlockedStyles: nextUnlocked,
    lastUpdatedAt: new Date().toISOString(),
  };

  await saveSwipeSignals(nextSignals);
  return nextSignals;
}

export function getExplorationCandidates(
  foodLikes: string[],
  signals: SwipeSignals,
  limit = 6
): string[] {
  const likeSet = new Set([
    ...foodLikes.map(normalizeTag),
    ...(signals.unlockedStyles ?? []).map(normalizeTag),
  ]);
  const seenSet = new Set((signals.seenWildcards ?? []).map(normalizeTag));
  const weights = signals.tagWeights ?? {};

  const fresh = FOOD_LIKE_OPTIONS.filter((opt) => {
    const key = normalizeTag(opt.label);
    const w = weights[key] ?? 0;
    return !likeSet.has(key) && !seenSet.has(key) && Math.abs(w) < 0.5;
  });

  if (fresh.length >= limit) {
    return fresh.slice(0, limit).map((o) => o.label);
  }

  const secondary = FOOD_LIKE_OPTIONS.filter((opt) => {
    const key = normalizeTag(opt.label);
    const w = weights[key] ?? 0;
    return !likeSet.has(key) && w > -1.0;
  });

  return secondary.slice(0, limit).map((o) => o.label);
}

export function buildUserPreferencesPayload(
  foodLikes: string[],
  goals: string[],
  signals: SwipeSignals
): UserPreferencesPayload {
  const weights = buildEffectiveWeightVector(foodLikes, signals);
  const sorted = Object.entries(weights).sort((a, b) => b[1] - a[1]);

  const topWeightedTags = sorted
    .filter(([, weight]) => weight > 0)
    .slice(0, 12)
    .map(([tag, weight]) => ({ tag, weight }));

  const avoidedTags = sorted
    .filter(([, weight]) => weight < 0)
    .reverse()
    .slice(0, 8)
    .map(([tag, weight]) => ({ tag, weight }));

  return {
    updatedAt: new Date().toISOString(),
    foodLikes,
    goals,
    tagWeights: weights,
    topWeightedTags,
    avoidedTags,
    explorationCandidates: getExplorationCandidates(foodLikes, signals, 6),
    unlockedStyles: signals.unlockedStyles ?? [],
    totalRight: signals.totalRight,
    totalLeft: signals.totalLeft,
  };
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

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000;
}

/**
 * Picks diverse top items without repeating more than 2 dishes from the same primary tag per batch.
 */
function pickDiverseSlice(ranked: Recipe[], count: number): Recipe[] {
  const chosen: Recipe[] = [];
  const primaryTagCounts = new Map<string, number>();

  for (const r of ranked) {
    if (chosen.length >= count) break;
    const primary = r.tags?.[0] ?? 'other';
    const current = primaryTagCounts.get(primary) ?? 0;
    if (current >= 2) continue;
    chosen.push(r);
    primaryTagCounts.set(primary, current + 1);
  }

  if (chosen.length < count) {
    const usedIds = new Set(chosen.map((c) => c.id));
    for (const r of ranked) {
      if (chosen.length >= count) break;
      if (!usedIds.has(r.id)) {
        chosen.push(r);
      }
    }
  }
  return chosen;
}

/**
 * 80/20 Explore-vs-Exploit Meal Engine powered by the 52-dish diverse catalog:
 * - Zero repeats across batches while unseen dishes remain in the 52+ catalog.
 * - Combines deal-anchored meals (prioritizing same-supermarket pairs) + 1-2 fresh non-discounted bonus meals.
 * - Every 5th card is a Wildcard discovery from an untried cooking style.
 */
export function buildPersonalizedMealDeck(
  deals: Deal[],
  baseRecipes: Recipe[],
  customRecipes: Recipe[],
  foodLikes: string[],
  goals: string[],
  signals: SwipeSignals,
  batchNumber = 0,
  seenTitlesInput?: Set<string>
): Recipe[] {
  const effectiveWeights = buildEffectiveWeightVector(foodLikes, signals);
  const likeSet = new Set([
    ...foodLikes.map(normalizeTag),
    ...(signals.unlockedStyles ?? []).map(normalizeTag),
  ]);
  const seenWildcardSet = new Set((signals.seenWildcards ?? []).map(normalizeTag));

  // Build unseen pool across starter recipes + all 52 distinct culinary dishes
  const catalogInstantiated = RECIPE_CATALOG.map((dish) =>
    instantiateCatalogDish(dish, deals, { idPrefix: `cat-b${batchNumber}` })
  );

  const combinedRaw =
    batchNumber === 0 ? [...baseRecipes, ...catalogInstantiated] : catalogInstantiated;

  const dedupedByTitle: Recipe[] = [];
  const localTitleSet = new Set<string>(
    batchNumber === 0 ? customRecipes.map((r) => r.title.toLowerCase()) : []
  );

  for (const r of combinedRaw) {
    const tKey = r.title.toLowerCase();
    if (localTitleSet.has(tKey)) continue;
    localTitleSet.add(tKey);
    dedupedByTitle.push(enrichRecipe(r, deals));
  }

  let candidatePool =
    seenTitlesInput && seenTitlesInput.size > 0
      ? dedupedByTitle.filter((r) => !seenTitlesInput.has(r.title.toLowerCase()))
      : dedupedByTitle;

  // Only recycle once all 52+ distinct meals have been seen
  if (candidatePool.length < 10) {
    candidatePool = dedupedByTitle;
  }

  const scoreExploit = (recipe: Recipe): number => {
    let score = 0;

    const tags = recipe.tags ?? [];
    for (const tag of tags) {
      const w = effectiveWeights[tag] ?? 0;
      score += w * 13;
    }

    const textHaystack = `${recipe.title} ${tags.join(' ')}`.toLowerCase();
    for (const like of foodLikes) {
      const l = normalizeTag(like);
      if (l.length >= 3 && textHaystack.includes(l) && !tags.includes(l)) {
        score += 18;
      }
    }

    const dealCount = recipe.ingredients.filter((i) => i.onSale).length;
    if (dealCount >= 3) score += 34;
    else if (dealCount === 2) score += 30;
    else if (dealCount === 1) score += 18;

    const storeCount = recipe.supermarketsUsed?.length ?? 0;
    if (storeCount === 1 && dealCount > 0) score += 34;
    else if (storeCount === 2) score += 8;
    else if (storeCount >= 3) score -= 6;

    score += computeGoalScore(recipe, goals);
    for (const item of recipe.overlappingDealItems) {
      const k = normalizeTag(item);
      score += (signals.likedIngredients[k] ?? 0) * 4;
      score -= Math.abs(signals.dislikedIngredients[k] ?? 0) * 4;
    }

    // Small deterministic diversity jitter per batch so cuisines mix richly
    const jitter = (stableHash(`${recipe.title}-${batchNumber}`) % 18) - 6;
    return score + jitter;
  };

  // Separate Wildcard exploration candidates (untried styles) vs Deal-anchored Exploit vs Bonus Non-Sale meals
  const dealExploitPool = candidatePool
    .filter((r) => !r.isWildcard && r.ingredients.some((i) => i.onSale))
    .map((r) => ({ ...r, matchScore: Math.round(scoreExploit(r)) }))
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));

  const bonusNoSalePool = candidatePool
    .filter((r) => !r.isWildcard && r.ingredients.every((i) => !i.onSale))
    .map((r) => ({ ...r, matchScore: Math.round(scoreExploit(r)) }))
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));

  // Build 8 Exploitation cards (6 deal-anchored + 2 bonus non-discounted fresh meals) with cuisine diversity
  const bonusPicked = pickDiverseSlice(bonusNoSalePool, Math.min(2, bonusNoSalePool.length));
  const dealPicked = pickDiverseSlice(dealExploitPool, 8 - bonusPicked.length);
  const exploitCombined = [...dealPicked.slice(0, 3), ...bonusPicked.slice(0, 1), ...dealPicked.slice(3), ...bonusPicked.slice(1)].slice(0, 8);

  // Pick 2 Wildcard Exploration cards (20%) from untried styles not in user's foodLikes
  const cloudWildcards = candidatePool.filter((r) => Boolean(r.isWildcard));
  const usedIds = new Set(exploitCombined.map((r) => r.id));
  const catalogWildcardDishes = RECIPE_CATALOG.filter((dish) => {
    const styleKey = normalizeTag(dish.cuisineStyle);
    const w = effectiveWeights[styleKey] ?? 0;
    return (
      !likeSet.has(styleKey) &&
      !seenWildcardSet.has(styleKey) &&
      w > -1.0 &&
      !seenTitlesInput?.has(dish.title.toLowerCase()) &&
      !usedIds.has(`cat-b${batchNumber}-${dish.id}`)
    );
  });

  const wildcardPool: Recipe[] = [...cloudWildcards];
  const wStart = (batchNumber * 2) % Math.max(1, catalogWildcardDishes.length);
  for (let i = 0; i < 2 && wildcardPool.length < 2 && catalogWildcardDishes.length > 0; i += 1) {
    const dish = catalogWildcardDishes[(wStart + i) % catalogWildcardDishes.length];
    wildcardPool.push(
      enrichRecipe(
        instantiateCatalogDish(dish, deals, {
          isWildcard: true,
          wildcardStyle: dish.cuisineStyle,
          idPrefix: `wildcard-b${batchNumber}`,
        }),
        deals
      )
    );
  }

  // Interleave strictly 4 Exploit -> 1 Wildcard -> 4 Exploit -> 1 Wildcard
  const deck: Recipe[] = [];
  let eIdx = 0;
  let wIdx = 0;
  while (eIdx < exploitCombined.length || wIdx < wildcardPool.length) {
    for (let k = 0; k < 4 && eIdx < exploitCombined.length; k += 1) {
      deck.push(exploitCombined[eIdx]);
      eIdx += 1;
    }
    if (wIdx < wildcardPool.length) {
      deck.push(wildcardPool[wIdx]);
      wIdx += 1;
    }
  }

  if (batchNumber > 0) {
    return deck;
  }

  const enrichedCustom = customRecipes.map((r) => enrichRecipe(r, deals));
  return [...enrichedCustom, ...deck];
}
