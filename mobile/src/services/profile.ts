import AsyncStorage from '@react-native-async-storage/async-storage';

import { deleteSupabaseAccount, signOutSupabase } from '@/services/auth';
import { clearOnboardingDraft, syncProfileToCloud } from '@/services/cloudSync';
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
  alcoholOffersUnlocked: true,
  weeklySpend: 65,
  goals: [],
  foodLikes: [],
};

export interface SavingsRewardOption {
  id: string;
  emoji: string;
  label: string;
  wheelLabel: string;
  tagline: string;
}

export const SAVINGS_REWARD_OPTIONS: SavingsRewardOption[] = [
  {
    id: 'flights',
    emoji: '✈️',
    label: 'Weekend flights & travel',
    wheelLabel: '✈️  Weekend flights',
    tagline: 'Turn supermarket deals into boarding passes',
  },
  {
    id: 'nights_out',
    emoji: '🎉',
    label: 'Nights out & festivals',
    wheelLabel: '🎉  Nights out & gigs',
    tagline: 'Guilt-free weekends paid for by smarter groceries',
  },
  {
    id: 'gym_protein',
    emoji: '💪',
    label: 'Gym & high-protein fuel',
    wheelLabel: '💪  Gym & protein',
    tagline: 'Hit your daily macros without blowing student rent',
  },
  {
    id: 'rent_cushion',
    emoji: '🏠',
    label: 'Rent & bills cushion',
    wheelLabel: '🏠  Rent cushion',
    tagline: 'Breathe easier every month when rent hits',
  },
  {
    id: 'tech_upgrade',
    emoji: '🎮',
    label: 'New tech & gear',
    wheelLabel: '🎮  New tech & gear',
    tagline: 'Fund your next laptop, headphones, or console',
  },
  {
    id: 'summer_trip',
    emoji: '🏖️',
    label: 'Summer road trip',
    wheelLabel: '🏖️  Summer road trip',
    tagline: 'Stack up a real summer fund before finals end',
  },
  {
    id: 'emergency_fund',
    emoji: '💰',
    label: 'Rainy-day savings',
    wheelLabel: '💰  Emergency fund',
    tagline: 'Keep real cash sitting safely in your account',
  },
  {
    id: 'tuition_books',
    emoji: '🎓',
    label: 'Tuition & uni books',
    wheelLabel: '🎓  Tuition & books',
    tagline: 'Cut uni stress by keeping groceries dirt cheap',
  },
];

export const GOAL_OPTIONS: Array<{ id: string; icon: string; label: string }> = [
  { id: 'cut_bill', icon: 'wallet-outline', label: 'Cut my grocery bill by 35%' },
  { id: 'hit_macros', icon: 'barbell-outline', label: 'Hit daily protein & macros' },
  { id: 'stop_takeout', icon: 'bicycle-outline', label: 'Stop ordering expensive takeout' },
  { id: 'quick_meals', icon: 'flash-outline', label: 'Cook 15-min student meals' },
  { id: 'fewer_stores', icon: 'storefront-outline', label: 'Shop at fewer supermarkets' },
  { id: 'zero_waste', icon: 'leaf-outline', label: 'Zero food waste every week' },
];

/**
 * 101 cooking styles arranged in an Apple Watch hex spiral (61 core rings + 40 outer discovery styles).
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

  // Ring 5 discovery expansion (+40 styles -> 101 total)
  { id: 'argentinian', emoji: '🥩', label: 'Argentinian', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'ethiopian', emoji: '🫓', label: 'Ethiopian', color: '#FF9500', textColor: '#070924' },
  { id: 'filipino', emoji: '🍖', label: 'Filipino', color: '#34C759', textColor: '#070924' },
  { id: 'indonesian', emoji: '🍛', label: 'Indonesian', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'malaysian', emoji: '🍜', label: 'Malaysian', color: '#FFD60A', textColor: '#070924' },
  { id: 'taiwanese', emoji: '🧋', label: 'Taiwanese', color: '#9B6BFF', textColor: '#FFFFFF' },
  { id: 'cantonese', emoji: '🥢', label: 'Cantonese', color: '#2AC3B2', textColor: '#070924' },
  { id: 'sichuan', emoji: '🌶️', label: 'Sichuan', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'persian', emoji: '🍚', label: 'Persian', color: '#FFFFFF', textColor: '#070924' },
  { id: 'israeli', emoji: '🧆', label: 'Israeli', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'polish', emoji: '🥟', label: 'Polish', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'german', emoji: '🥨', label: 'German', color: '#FFD60A', textColor: '#070924' },
  { id: 'nordic', emoji: '🐟', label: 'Nordic', color: '#2AC3B2', textColor: '#070924' },
  { id: 'british-pub', emoji: '🥧', label: 'British Pub', color: '#FF9500', textColor: '#070924' },
  { id: 'portuguese', emoji: '🍮', label: 'Portuguese', color: '#34C759', textColor: '#070924' },
  { id: 'balkan', emoji: '🫑', label: 'Balkan', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'georgian', emoji: '🧀', label: 'Georgian', color: '#D5CEFF', textColor: '#070924' },
  { id: 'hawaiian', emoji: '🍍', label: 'Hawaiian', color: '#2AC3B2', textColor: '#070924' },
  { id: 'soul-food', emoji: '🍗', label: 'Soul Food', color: '#FF9500', textColor: '#070924' },
  { id: 'southern-bbq', emoji: '🔥', label: 'Southern BBQ', color: '#FF3B30', textColor: '#FFFFFF' },
  { id: 'pintxos', emoji: '🍢', label: 'Pintxos', color: '#FFD60A', textColor: '#070924' },
  { id: 'risotto', emoji: '🍄', label: 'Risotto', color: '#FFFFFF', textColor: '#070924' },
  { id: 'gnocchi', emoji: '🥔', label: 'Gnocchi', color: '#34C759', textColor: '#070924' },
  { id: 'lasagna', emoji: '🍝', label: 'Lasagna', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'fajitas', emoji: '🌶️', label: 'Fajitas', color: '#FF9500', textColor: '#070924' },
  { id: 'quesadillas', emoji: '🫓', label: 'Quesadillas', color: '#FFD60A', textColor: '#070924' },
  { id: 'dumplings', emoji: '🥟', label: 'Dumplings', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'bento-boxes', emoji: '🍱', label: 'Bento Boxes', color: '#9B6BFF', textColor: '#FFFFFF' },
  { id: 'stir-fry', emoji: '🥘', label: 'Stir-Fry', color: '#34C759', textColor: '#070924' },
  { id: 'sheet-pan', emoji: '🍽️', label: 'Sheet Pan', color: '#2AC3B2', textColor: '#070924' },
  { id: 'oven-roast', emoji: '♨️', label: 'Oven Roast', color: '#FF9500', textColor: '#070924' },
  { id: 'griddled', emoji: '🍳', label: 'Griddled', color: '#FFFFFF', textColor: '#070924' },
  { id: 'fermented', emoji: '🫙', label: 'Fermented', color: '#D5CEFF', textColor: '#070924' },
  { id: 'dairy-free', emoji: '🥥', label: 'Dairy-Free', color: '#2AC3B2', textColor: '#070924' },
  { id: 'nut-free', emoji: '🌻', label: 'Nut-Free', color: '#FFD60A', textColor: '#070924' },
  { id: 'pescatarian', emoji: '🐠', label: 'Pescatarian', color: '#0A84FF', textColor: '#FFFFFF' },
  { id: 'zero-waste', emoji: '♻️', label: 'Zero-Waste', color: '#34C759', textColor: '#070924' },
  { id: 'five-ingredient', emoji: '🖐️', label: '5-Ingredient', color: '#FF4D8D', textColor: '#FFFFFF' },
  { id: 'late-night', emoji: '🌙', label: 'Late-Night Eats', color: '#9B6BFF', textColor: '#FFFFFF' },
  { id: 'protein-shakes', emoji: '🥤', label: 'Protein Shakes', color: '#0A84FF', textColor: '#FFFFFF' },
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

export async function saveUserProfile(
  profile: UserProfile,
  onboardingCompleted?: boolean
): Promise<boolean> {
  await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  return syncProfileToCloud(profile, onboardingCompleted);
}

export async function signOutUser(): Promise<void> {
  await signOutSupabase();
  await clearOnboardingDraft();
  const existing = await getUserProfile();
  await AsyncStorage.setItem(
    PROFILE_STORAGE_KEY,
    JSON.stringify({
      ...existing,
      isSignedIn: false,
    })
  );
}

export async function deleteUserAccount(): Promise<void> {
  try {
    await deleteSupabaseAccount();
  } catch (err) {
    // Only block if there is an active cloud session that failed deletion
    throw err;
  }
  await clearOnboardingDraft();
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
