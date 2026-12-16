import AsyncStorage from '@react-native-async-storage/async-storage';

import type { UserProfile } from '@/types';

const PROFILE_STORAGE_KEY = 'student_deals_profile_v1';

export interface FoodStyleOption {
  id: string;
  emoji: string;
  label: string;
  color: string;
  textColor?: string;
}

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

/**
 * 61 cooking styles arranged in an exact 4-ring Apple Watch hex spiral (1 + 6 + 12 + 18 + 24 = 61).
 * Center bubble mimics WatchOS's crisp white hero icon; surrounding rings fan across vibrant WatchOS hues.
 */
export const FOOD_LIKE_OPTIONS: FoodStyleOption[] = [
  // Center (1)
  { id: 'japanese', emoji: '🍜', label: 'Japanese', color: '#FFFFFF', textColor: '#070924' },

  // Ring 1 (6)
  { id: 'italian', emoji: '🍝', label: 'Italian Pasta', color: '#FF9500', textColor: '#070924' },
  { id: 'mexican', emoji: '🌮', label: 'Mexican', color: '#34C759', textColor: '#070924' },
  { id: 'high-protein', emoji: '💪', label: 'High-Protein', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'mediterranean', emoji: '🫒', label: 'Mediterranean', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'spicy-asian', emoji: '🌶️', label: 'Spicy Asian', color: '#FF9500', textColor: '#070924' },
  { id: 'spanish-tapas', emoji: '🥘', label: 'Spanish Tapas', color: '#FFD60A', textColor: '#070924' },

  // Ring 2 (12)
  { id: 'thai', emoji: '🍛', label: 'Thai', color: '#2AC3B2', textColor: '#070924' },
  { id: 'korean-bbq', emoji: '🥢', label: 'Korean BBQ', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'indian-curry', emoji: '🍲', label: 'Indian Curry', color: '#FF9500', textColor: '#070924' },
  { id: 'french-bistro', emoji: '🥐', label: 'French Bistro', color: '#9B6BFF', textColor: '#FFFFFF' },
  { id: 'greek', emoji: '🥗', label: 'Greek', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'ramen', emoji: '🍥', label: 'Ramen', color: '#FFD60A', textColor: '#070924' },
  { id: 'tacos', emoji: '🌯', label: 'Tacos', color: '#34C759', textColor: '#070924' },
  { id: 'rice-bowls', emoji: '🍚', label: 'Rice Bowls', color: '#FFFFFF', textColor: '#070924' },
  { id: 'dorm-quick', emoji: '⚡', label: '15-Min Dorm', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'air-fryer', emoji: '🔥', label: 'Air Fryer', color: '#FF9500', textColor: '#070924' },
  { id: 'one-pot', emoji: '🍳', label: 'One-Pot', color: '#D5CEFF', textColor: '#070924' },
  { id: 'chicken', emoji: '🍗', label: 'Chicken', color: '#34C759', textColor: '#070924' },

  // Ring 3 (18)
  { id: 'vietnamese-pho', emoji: '🥣', label: 'Vietnamese Pho', color: '#2AC3B2', textColor: '#070924' },
  { id: 'chinese-wok', emoji: '🥡', label: 'Chinese Wok', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'sushi', emoji: '🍣', label: 'Sushi', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'burgers', emoji: '🍔', label: 'Burgers', color: '#FF9500', textColor: '#070924' },
  { id: 'pizza', emoji: '🍕', label: 'Pizza', color: '#FFD60A', textColor: '#070924' },
  { id: 'bbq-grill', emoji: '🥩', label: 'BBQ Grill', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'vegan', emoji: '🌱', label: 'Vegan', color: '#34C759', textColor: '#070924' },
  { id: 'vegetarian', emoji: '🥦', label: 'Vegetarian', color: '#2AC3B2', textColor: '#070924' },
  { id: 'cheesy', emoji: '🧀', label: 'Cheesy Comfort', color: '#FFD60A', textColor: '#070924' },
  { id: 'meal-prep', emoji: '🍱', label: 'Meal Prep', color: '#9B6BFF', textColor: '#FFFFFF' },
  { id: 'wraps', emoji: '🥙', label: 'Wraps', color: '#FF9500', textColor: '#070924' },
  { id: 'salads', emoji: '🥬', label: 'Salads', color: '#34C759', textColor: '#070924' },
  { id: 'soups-stews', emoji: '🍵', label: 'Soups & Stews', color: '#D5CEFF', textColor: '#070924' },
  { id: 'noodles', emoji: '🥢', label: 'Noodles', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'seafood', emoji: '🍤', label: 'Seafood', color: '#2AC3B2', textColor: '#070924' },
  { id: 'steak-beef', emoji: '🍖', label: 'Steak & Beef', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'breakfast', emoji: '🥞', label: 'Breakfast', color: '#FFD60A', textColor: '#070924' },
  { id: 'budget-student', emoji: '🪙', label: 'Budget Student', color: '#FFFFFF', textColor: '#070924' },

  // Ring 4 (24)
  { id: 'lebanese', emoji: '🧆', label: 'Lebanese', color: '#34C759', textColor: '#070924' },
  { id: 'turkish', emoji: '🍢', label: 'Turkish', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'moroccan', emoji: '🫕', label: 'Moroccan', color: '#FF9500', textColor: '#070924' },
  { id: 'peruvian', emoji: '🍋', label: 'Peruvian', color: '#FFD60A', textColor: '#070924' },
  { id: 'brazilian', emoji: '🍖', label: 'Brazilian', color: '#34C759', textColor: '#070924' },
  { id: 'caribbean', emoji: '🥥', label: 'Caribbean', color: '#2AC3B2', textColor: '#070924' },
  { id: 'cajun', emoji: '🦐', label: 'Cajun', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'tex-mex', emoji: '🧀', label: 'Tex-Mex', color: '#FF9500', textColor: '#070924' },
  { id: 'dim-sum', emoji: '🥟', label: 'Dim Sum', color: '#FFFFFF', textColor: '#070924' },
  { id: 'poke-bowls', emoji: '🐟', label: 'Poke Bowls', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'paella', emoji: '🦐', label: 'Paella', color: '#FFD60A', textColor: '#070924' },
  { id: 'baked-pasta', emoji: '🧈', label: 'Baked Pasta', color: '#FF9500', textColor: '#070924' },
  { id: 'sandwiches', emoji: '🥪', label: 'Sandwiches', color: '#D5CEFF', textColor: '#070924' },
  { id: 'smoothies', emoji: '🥤', label: 'Smoothies', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'healthy-bowls', emoji: '🥑', label: 'Healthy Bowls', color: '#34C759', textColor: '#070924' },
  { id: 'keto', emoji: '🥓', label: 'Keto', color: '#9B6BFF', textColor: '#FFFFFF' },
  { id: 'low-carb', emoji: '🥚', label: 'Low-Carb', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'gluten-free', emoji: '🌾', label: 'Gluten-Free', color: '#2AC3B2', textColor: '#070924' },
  { id: 'high-fiber', emoji: '🫘', label: 'High-Fiber', color: '#34C759', textColor: '#070924' },
  { id: 'tofu-soy', emoji: '🧈', label: 'Tofu & Soy', color: '#FFFFFF', textColor: '#070924' },
  { id: 'slow-cooker', emoji: '🥘', label: 'Slow Cooker', color: '#FF9500', textColor: '#070924' },
  { id: 'street-food', emoji: '🌭', label: 'Street Food', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'brunch', emoji: '🧇', label: 'Brunch', color: '#FFD60A', textColor: '#070924' },
  { id: 'sweet-treats', emoji: '🍪', label: 'Sweet Treats', color: '#FF4D8D', textColor: '#FFFFFF' },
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
