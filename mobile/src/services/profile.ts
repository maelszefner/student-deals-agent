import AsyncStorage from '@react-native-async-storage/async-storage';

import type { UserProfile } from '@/types';

const PROFILE_STORAGE_KEY = 'student_deals_profile_v1';

export const DEFAULT_USER_PROFILE: UserProfile = {
  isSignedIn: false,
  authProvider: 'guest',
  email: '',
  name: '',
  birthYear: 2004,
  birthMonth: 6,
  birthDay: 15,
  alcoholOffersUnlocked: true,
  weeklySpend: 65,
  goals: [],
  foodLikes: [],
};

export const GOAL_OPTIONS: Array<{ id: string; icon: string; label: string }> = [
  { id: 'cut_bill', icon: 'wallet-outline', label: 'Cut my grocery bill by 35%' },
  { id: 'hit_macros', icon: 'barbell-outline', label: 'Hit daily protein & macros' },
  { id: 'stop_takeout', icon: 'bicycle-outline', label: 'Stop ordering expensive takeout' },
  { id: 'quick_meals', icon: 'flash-outline', label: 'Cook 15-min student meals' },
  { id: 'fewer_stores', icon: 'storefront-outline', label: 'Shop at fewer supermarkets' },
  { id: 'zero_waste', icon: 'leaf-outline', label: 'Zero food waste every week' },
];

export const FOOD_LIKE_OPTIONS: Array<{ id: string; emoji: string; label: string }> = [
  { id: 'japanese', emoji: '🍜', label: 'Japanese' },
  { id: 'italian', emoji: '🍝', label: 'Italian Pasta' },
  { id: 'mexican', emoji: '🌮', label: 'Mexican' },
  { id: 'high-protein', emoji: '💪', label: 'High-Protein' },
  { id: 'spicy-asian', emoji: '🌶️', label: 'Spicy Asian' },
  { id: 'mediterranean', emoji: '🫒', label: 'Mediterranean' },
  { id: 'indian', emoji: '🍛', label: 'Indian Curry' },
  { id: 'vegan', emoji: '🥗', label: 'Vegan / Plant' },
  { id: 'cheesy', emoji: '🧀', label: 'Cheesy Comfort' },
  { id: 'dorm-quick', emoji: '⚡', label: '15-Min Dorm' },
  { id: 'chicken', emoji: '🍗', label: 'Chicken' },
  { id: 'rice-bowls', emoji: '🍚', label: 'Rice Bowls' },
];

export async function getUserProfile(): Promise<UserProfile> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      ...DEFAULT_USER_PROFILE,
      ...parsed,
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      foodLikes: Array.isArray(parsed.foodLikes) ? parsed.foodLikes : [],
    };
  } catch {
    return DEFAULT_USER_PROFILE;
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export async function signOutUser(): Promise<void> {
  const existing = await getUserProfile();
  await saveUserProfile({
    ...existing,
    isSignedIn: false,
  });
}

export async function deleteUserAccount(): Promise<void> {
  await AsyncStorage.multiRemove([
    PROFILE_STORAGE_KEY,
    'student_deals_config_v1',
    'student_deals_github_pat_v1',
    'student_deals_onboarded_v1',
    'student_deals_custom_recipes_v1',
    'student_deals_loved_recipes_v1',
    'student_deals_swipe_signals_v1',
  ]);
}

export function computeAgeYears(
  year?: number | null,
  month?: number | null,
  day?: number | null
): number | null {
  if (!year || !month || !day) return null;
  const now = new Date();
  let age = now.getFullYear() - year;
  const mDiff = now.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
    age -= 1;
  }
  return age;
}
