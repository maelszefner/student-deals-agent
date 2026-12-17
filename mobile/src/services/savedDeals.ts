import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Deal } from '@/types';

const FAVORITE_DEALS_KEY = 'snatch_favorite_deals_v1';

export async function getFavoriteDeals(): Promise<Deal[]> {
  try {
    const raw = await AsyncStorage.getItem(FAVORITE_DEALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Deal[]) : [];
  } catch {
    return [];
  }
}

export async function saveFavoriteDeals(deals: Deal[]): Promise<void> {
  await AsyncStorage.setItem(FAVORITE_DEALS_KEY, JSON.stringify(deals));
}

export async function toggleFavoriteDeal(deal: Deal): Promise<Deal[]> {
  const current = await getFavoriteDeals();
  const exists = current.some((d) => d.id === deal.id);
  const next = exists ? current.filter((d) => d.id !== deal.id) : [deal, ...current];
  await saveFavoriteDeals(next);
  return next;
}
