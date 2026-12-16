import AsyncStorage from '@react-native-async-storage/async-storage';

import { RECIPE_CATALOG, type CatalogDish } from '@/data/recipeCatalog';
import { syncRecipesToCloud } from '@/services/cloudSync';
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
  void syncRecipesToCloud('custom', recipes);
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
  void syncRecipesToCloud('loved', recipes);
}

function scoreDealFit(deal: Deal, anchorKeywords: string[]): number {
  const hay = `${deal.item} ${deal.category}`.toLowerCase();
  let matchScore = 0;
  for (let i = 0; i < anchorKeywords.length; i += 1) {
    if (hay.includes(anchorKeywords[i])) {
      matchScore += 30 - i * 4;
    }
  }
  return matchScore + deal.discountPercent * 0.4;
}

/**
 * Picks 1-2 compatible discounted hero items for a real dish.
 * Strongly prioritizes pairing 2 compatible deals from the SAME supermarket chain first;
 * falls back to 1 strong anchor from 1 chain rather than forcing unrelated mixed stores.
 */
export function selectCompatibleDeals(
  deals: Deal[],
  anchorKeywords: string[],
  preferVegan?: boolean
): Deal[] {
  if (deals.length === 0 || anchorKeywords.length === 0) return [];

  const filtered = deals.filter((d) => {
    if (!preferVegan) return true;
    const cat = d.category.toLowerCase();
    const item = d.item.toLowerCase();
    return (
      !cat.includes('meat') &&
      !cat.includes('dairy') &&
      !item.includes('chicken') &&
      !item.includes('cheese') &&
      !item.includes('beef') &&
      !item.includes('pork')
    );
  });

  const pool = filtered.length > 0 ? filtered : deals;
  const scored = pool
    .map((d) => ({ deal: d, score: scoreDealFit(d, anchorKeywords) }))
    .sort((a, b) => b.score - a.score);

  const compatible = scored.filter((s) => s.score >= 28);
  const candidateList = compatible.length > 0 ? compatible : scored.slice(0, 2);

  // Priority 1: Best pair of compatible discounted ingredients from the SAME supermarket chain
  const byStore = new Map<string, Array<{ deal: Deal; score: number }>>();
  for (const entry of candidateList) {
    const key = entry.deal.supermarket.trim().toLowerCase();
    const list = byStore.get(key) ?? [];
    list.push(entry);
    byStore.set(key, list);
  }

  let bestSameStorePair: { pair: Deal[]; totalScore: number } | null = null;
  for (const entries of byStore.values()) {
    if (entries.length >= 2) {
      const topTwo = entries.slice(0, 2);
      const totalScore = topTwo[0].score + topTwo[1].score;
      if (!bestSameStorePair || totalScore > bestSameStorePair.totalScore) {
        bestSameStorePair = {
          pair: [topTwo[0].deal, topTwo[1].deal],
          totalScore,
        };
      }
    }
  }

  if (bestSameStorePair) {
    return bestSameStorePair.pair;
  }

  if (candidateList.length > 0) {
    return [candidateList[0].deal];
  }

  return [];
}

export interface InstantiateDishOptions {
  isWildcard?: boolean;
  wildcardStyle?: string;
  idPrefix?: string;
}

export function instantiateCatalogDish(
  dish: CatalogDish,
  deals: Deal[],
  options: InstantiateDishOptions = {}
): Recipe {
  const isPureBonus = Boolean(dish.allowNoDealBonus && dish.anchorKeywords.length === 0);
  const chosenDeals = isPureBonus
    ? []
    : selectCompatibleDeals(deals, dish.anchorKeywords, dish.preferVegan);

  const ingredients: RecipeIngredient[] = [
    ...chosenDeals.map((d) => ({
      name: d.item,
      amount: `1/2 pack (${d.unit})`,
      onSale: true,
      supermarket: d.supermarket,
      discountPercent: d.discountPercent,
    })),
    ...dish.realIngredients.map((ing) => ({
      name: ing.name,
      amount: ing.amount,
      onSale: false,
      supermarket: null,
      discountPercent: null,
    })),
  ];

  const dealCost = chosenDeals.reduce((sum, d) => sum + d.salePrice * 0.5, 0);
  const totalRounded = Math.round((dealCost + dish.regularIngredientsCost) * 100) / 100;
  const perServing = Math.round((totalRounded / dish.servings) * 100) / 100;

  const styleTag = (options.wildcardStyle || dish.cuisineStyle).trim().toLowerCase();
  const dealTags = chosenDeals
    .map((d) => d.item.split('(')[0].trim().toLowerCase())
    .slice(0, 2);
  const structuredTags = Array.from(new Set([styleTag, ...dish.tags, ...dealTags].filter(Boolean)));

  let wildcardHighlight: string | undefined;
  if (options.isWildcard) {
    if (chosenDeals.length > 0) {
      const snippets = chosenDeals.map(
        (d) => `${d.item.split('(')[0].trim()} (-${d.discountPercent}% at ${d.supermarket})`
      );
      wildcardHighlight = `Cheap to try today thanks to ${snippets.join(' & ')}`;
    } else {
      wildcardHighlight = `Fresh ${dish.cuisineStyle} bonus craving outside your usual staples`;
    }
  }

  const prefix = options.idPrefix ?? (options.isWildcard ? 'wildcard' : 'catalog');
  return {
    id: `${prefix}-${dish.id}`,
    title: dish.title,
    prepTimeMinutes: dish.prepTimeMinutes,
    servings: dish.servings,
    estimatedCostPerServing: perServing,
    totalEstimatedCost: totalRounded,
    difficulty: dish.difficulty,
    overlappingDealItems: chosenDeals.map((d) => d.item),
    ingredients,
    steps: dish.steps,
    studentTip: wildcardHighlight ? `${wildcardHighlight}. ${dish.tip}` : dish.tip,
    tags: structuredTags,
    isWildcard: Boolean(options.isWildcard),
    wildcardStyle: options.wildcardStyle ?? (options.isWildcard ? dish.cuisineStyle : undefined),
    wildcardHighlight,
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

  const lower = cleanPrompt.toLowerCase();
  const tokens = lower.split(/[\s&,/+-]+/).filter((t) => t.length >= 3);

  const scoredDishes = RECIPE_CATALOG.map((dish) => {
    const hay = `${dish.title} ${dish.cuisineStyle} ${dish.tags.join(' ')}`.toLowerCase();
    let score = 0;
    if (dish.cuisineStyle.toLowerCase() === lower) score += 60;
    if (dish.tags.some((t) => t === lower || t.includes(lower))) score += 35;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 16;
    }
    return { dish, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scoredDishes.length > 0) {
    const picked = scoredDishes[variantSeed % scoredDishes.length].dish;
    return instantiateCatalogDish(picked, deals, {
      isWildcard: options.isWildcard,
      wildcardStyle: options.wildcardStyle,
      idPrefix: options.isWildcard
        ? `wildcard-${Date.now()}`
        : `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    });
  }

  const chosenDeals = selectCompatibleDeals(deals, ['chicken', 'rice', 'tomato', 'onion'], false);
  const fallbackCost = chosenDeals.reduce((sum, d) => sum + d.salePrice * 0.5, 0) + 1.4;
  const totalRounded = Math.round(fallbackCost * 100) / 100;

  return {
    id: `custom-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    title: `${cleanPrompt.slice(0, 32)}-Style Herb Skillet`,
    prepTimeMinutes: 20,
    servings: 2,
    estimatedCostPerServing: Math.round((totalRounded / 2) * 100) / 100,
    totalEstimatedCost: totalRounded,
    difficulty: 'Easy',
    overlappingDealItems: chosenDeals.map((d) => d.item),
    ingredients: [
      ...chosenDeals.map((d) => ({
        name: d.item,
        amount: `1/2 pack (${d.unit})`,
        onSale: true,
        supermarket: d.supermarket,
        discountPercent: d.discountPercent,
      })),
      { name: 'Garlic, lemon, olive oil & herbs', amount: '2 cloves + 1/2 lemon', onSale: false, supermarket: null, discountPercent: null },
      { name: 'Toasted flatbread or sourdough', amount: '2 portions', onSale: false, supermarket: null, discountPercent: null },
    ],
    steps: [
      'Sear your discounted hero ingredients in olive oil with smashed garlic and warm spices until deeply browned.',
      'Deglaze cleanly with fresh lemon juice and herbs.',
      'Serve hot with toasted flatbread or crusty sourdough.',
    ],
    studentTip: 'Pairing fresh herbs & lemon with 1-2 discounted supermarket items makes any custom craving fast and affordable.',
    tags: [lower, 'custom'],
    isWildcard: Boolean(options.isWildcard),
    wildcardStyle: options.wildcardStyle,
  };
}
