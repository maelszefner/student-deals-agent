import AsyncStorage from '@react-native-async-storage/async-storage';

import { generateCustomRecipe } from '@/services/customRecipes';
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
    ['italian pasta', ['pasta', 'penne', 'spaghetti', 'italian', 'trattoria', 'arrabbiata', 'oregano', 'pizza', 'baked pasta', 'lasagna', 'gnocchi', 'risotto']],
    ['mexican', ['mexican', 'burrito', 'taco', 'tacos', 'tex-mex', 'fajita', 'quesadilla', 'fiesta', 'cumin', 'chili']],
    ['high-protein', ['chicken', 'protein', 'gym', 'chickpea', 'cheddar', 'macro', 'steak', 'beef', 'keto', 'low-carb']],
    ['spicy asian', ['spicy', 'wok', 'stir-fry', 'thai', 'korean', 'seoul', 'bangkok', 'pho', 'vietnamese', 'noodles', 'dim sum', 'chinese', 'sichuan', 'cantonese', 'malaysian']],
    ['mediterranean', ['mediterranean', 'greek', 'olive', 'aegean', 'lemon', 'tapas', 'paella', 'lebanese', 'turkish', 'moroccan', 'israeli', 'pintxos']],
    ['indian curry', ['curry', 'masala', 'tikka', 'indian', 'indonesian']],
    ['vegan', ['vegan', 'plant', 'vegetarian', 'chickpea', 'spinach', 'tofu', 'salad', 'high-fiber', 'healthy', 'dairy-free']],
    ['cheesy comfort', ['cheddar', 'cheese', 'cheesy', 'bake', 'melt', 'burger', 'sandwich', 'pizza', 'lasagna', 'georgian']],
    ['15-min dorm', ['15-min', '15 min', 'dorm', 'one-pan', 'one-pot', 'quick', 'air fryer', 'sheet pan', 'wrap', 'meal prep', 'budget', '5-ingredient', 'zero-waste']],
    ['chicken', ['chicken']],
    ['rice bowls', ['rice', 'bowl', 'bowls', 'donburi', 'poke']],
    ['seafood', ['fish', 'salmon', 'tuna', 'shrimp', 'prawn', 'seafood', 'paella', 'poke', 'nordic', 'pescatarian']],
    ['soups & stews', ['soup', 'stew', 'broth', 'pho', 'ramen', 'slow cooker']],
    ['breakfast', ['breakfast', 'brunch', 'egg', 'oat', 'pancake', 'smoothie']],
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
  const discountedRatio = computeDiscountedRatio(recipe);
  return {
    ...recipe,
    macros: computeRecipeMacros(recipe, deals),
    tags: inferRecipeTags(recipe),
    supermarketsUsed,
    isSingleStore: supermarketsUsed.length <= 1,
    discountedRatio,
  };
}

/**
 * Seeds initial positive weights from onboarding/honeycomb foodLikes (+3.0 each)
 * unless already penalized below zero by explicit left swipes.
 */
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

export async function recordRecipeSwipe(
  recipe: Recipe,
  direction: 'right' | 'left'
): Promise<{ signals: SwipeSignals; unlockedStyle: string | null }> {
  const signals = await getSwipeSignals();
  const tags = inferRecipeTags(recipe);
  const nextWeights: Record<string, number> = {};

  // Apply gentle time decay on every swipe so old dislikes gradually fade and recent choices lead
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

export async function reconcileDeselectedFoodLikes(
  prevFoodLikes: string[],
  nextFoodLikes: string[]
): Promise<SwipeSignals> {
  const signals = await getSwipeSignals();
  const nextSet = new Set(nextFoodLikes.map(normalizeTag).filter(Boolean));
  const candidatePrev = Array.from(
    new Set([
      ...prevFoodLikes.map(normalizeTag),
      ...(signals.unlockedStyles ?? []).map(normalizeTag),
    ].filter(Boolean))
  );

  const removedKeys = new Set(candidatePrev.filter((key) => !nextSet.has(key)));
  if (removedKeys.size === 0) {
    return signals;
  }

  const nextWeights: Record<string, number> = { ...(signals.tagWeights ?? {}) };
  for (const key of removedKeys) {
    if ((nextWeights[key] ?? 0) > 0) {
      delete nextWeights[key];
    }
  }

  const nextUnlocked = (signals.unlockedStyles ?? []).filter(
    (style) => !removedKeys.has(normalizeTag(style))
  );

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

  // Fall back to anything not currently in user's foodLikes or strongly disliked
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

function buildSingleStoreCandidates(
  deals: Deal[],
  topVibes: string[],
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
    const vibe = topVibes[(idx + batchNumber) % Math.max(1, topVibes.length)] || 'High-Protein';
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

function buildExploitCandidates(
  deals: Deal[],
  topVibes: string[],
  batchNumber: number
): Recipe[] {
  const vibes = topVibes.length > 0 ? topVibes : ['High-Protein', 'Italian Pasta', 'Mexican', '15-Min Dorm'];
  const results: Recipe[] = [];
  const startOffset = batchNumber * 4;

  for (let i = 0; i < 6; i += 1) {
    const vibe = vibes[(startOffset + i) % vibes.length];
    const generated = generateCustomRecipe(vibe, deals, startOffset + i);
    results.push({
      ...generated,
      id: `exploit-b${batchNumber}-${vibe.toLowerCase().replace(/[^a-z0-9]/g, '')}-${i}`,
    });
  }
  return results;
}

function buildWildcardCandidates(
  deals: Deal[],
  foodLikes: string[],
  signals: SwipeSignals,
  batchNumber: number,
  count: number
): Recipe[] {
  const pool = getExplorationCandidates(foodLikes, signals, 12);
  if (pool.length === 0) return [];

  const cards: Recipe[] = [];
  for (let i = 0; i < count; i += 1) {
    const style = pool[(batchNumber * count + i) % pool.length];
    const generated = generateCustomRecipe(style, deals, batchNumber + i, {
      isWildcard: true,
      wildcardStyle: style,
    });
    cards.push({
      ...generated,
      id: `wildcard-b${batchNumber}-${style.toLowerCase().replace(/[^a-z0-9]/g, '')}-${i}`,
    });
  }
  return cards;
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

/**
 * 80/20 Explore-vs-Exploit Meal Engine:
 * - 80% Exploitation (4 of every 5 cards): ranked by tag affinity weights + % discounted ingredients + goals.
 * - 20% Exploration (every 5th card): Wildcard discoveries from untried cooking styles in the 101-style pool.
 */
export function buildPersonalizedMealDeck(
  deals: Deal[],
  baseRecipes: Recipe[],
  customRecipes: Recipe[],
  foodLikes: string[],
  goals: string[],
  signals: SwipeSignals,
  batchNumber = 0
): Recipe[] {
  const effectiveWeights = buildEffectiveWeightVector(foodLikes, signals);
  const topVibes = Object.entries(effectiveWeights)
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag);

  const singleStoreMeals = buildSingleStoreCandidates(deals, topVibes, batchNumber);
  const exploitGenerated = buildExploitCandidates(deals, topVibes, batchNumber);

  const rawExploitPool =
    batchNumber === 0
      ? [...baseRecipes.filter((r) => !r.isWildcard), ...singleStoreMeals, ...exploitGenerated]
      : [...singleStoreMeals, ...exploitGenerated, ...baseRecipes.filter((r) => !r.isWildcard)];

  const seenTitles = new Set(
    batchNumber === 0 ? customRecipes.map((r) => r.title.toLowerCase()) : []
  );

  const enrichedExploit: Recipe[] = [];
  for (const recipe of rawExploitPool) {
    const titleKey = recipe.title.toLowerCase();
    if (seenTitles.has(titleKey)) continue;
    seenTitles.add(titleKey);
    enrichedExploit.push(enrichRecipe(recipe, deals));
  }

  const scoreExploit = (recipe: Recipe): number => {
    let score = 0;

    // 1. Dynamic preference weight vector affinity
    const tags = recipe.tags ?? [];
    for (const tag of tags) {
      const w = effectiveWeights[tag] ?? 0;
      score += w * 14;
    }

    // Also match foodLikes substring if exact tag key differed
    const textHaystack = `${recipe.title} ${tags.join(' ')}`.toLowerCase();
    for (const like of foodLikes) {
      const l = normalizeTag(like);
      if (l.length >= 3 && textHaystack.includes(l) && !tags.includes(l)) {
        score += 18;
      }
    }

    // 2. Anchor deal bonus (reward having 1-2 compatible deal anchors without punishing real pantry ingredients)
    const dealCount = recipe.ingredients.filter((i) => i.onSale).length;
    if (dealCount >= 3) score += 36;
    else if (dealCount === 2) score += 32;
    else if (dealCount === 1) score += 20;

    // 3. Same-supermarket pairing priority when putting ingredients together
    const storeCount = recipe.supermarketsUsed?.length ?? 0;
    if (storeCount === 1) score += 34;
    else if (storeCount === 2) score += 8;
    else if (storeCount >= 3) score -= 6;

    // 4. Goals + ingredient swipe history + cost efficiency
    score += computeGoalScore(recipe, goals);
    for (const item of recipe.overlappingDealItems) {
      const k = normalizeTag(item);
      score += (signals.likedIngredients[k] ?? 0) * 4;
      score -= Math.abs(signals.dislikedIngredients[k] ?? 0) * 4;
    }
    score += Math.max(0, 10 - recipe.estimatedCostPerServing * 3);

    return score;
  };

  const rankedExploit = enrichedExploit
    .map((r) => ({ ...r, matchScore: Math.round(scoreExploit(r)) }))
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));

  // Take 8 Exploitation cards + 2 Exploration (Wildcard) cards -> 10 cards (exact 80/20 split)
  const exploitSlice = rankedExploit.slice(0, 8);
  const cloudWildcards = baseRecipes
    .filter((r) => Boolean(r.isWildcard))
    .map((r) => enrichRecipe(r, deals));
  const generatedWildcards = buildWildcardCandidates(deals, foodLikes, signals, batchNumber, 2).map(
    (r) => enrichRecipe(r, deals)
  );
  const wildcardPool =
    batchNumber === 0 ? [...cloudWildcards, ...generatedWildcards] : generatedWildcards;

  const deck: Recipe[] = [];
  let eIdx = 0;
  let wIdx = 0;

  while (eIdx < exploitSlice.length || wIdx < wildcardPool.length) {
    for (let k = 0; k < 4 && eIdx < exploitSlice.length; k += 1) {
      deck.push(exploitSlice[eIdx]);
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
