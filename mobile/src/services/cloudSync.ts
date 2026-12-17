import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_CONFIG } from '@/config';
import { supabase } from '@/lib/supabase';
import type { Recipe, SwipeSignals, UserConfig, UserProfile } from '@/types';

const PROFILE_STORAGE_KEY = 'student_deals_profile_v1';
const CONFIG_STORAGE_KEY = 'student_deals_config_v1';
const ONBOARDED_STORAGE_KEY = 'student_deals_onboarded_v1';
const CUSTOM_RECIPES_KEY = 'student_deals_custom_recipes_v1';
const LOVED_RECIPES_KEY = 'student_deals_loved_recipes_v1';
const SWIPE_SIGNALS_KEY = 'student_deals_swipe_signals_v1';
const ONBOARDING_DRAFT_KEY = 'student_deals_onboarding_draft_v1';

export interface OnboardingDraft {
  name: string;
  weeklySpend: number;
  selectedRewardId: string;
  goals: string[];
  foodLikes: string[];
  city: string;
  postalCode: string;
  country: string;
  currency: UserConfig['currency'];
  radiusKm: number;
  latitude: number;
  longitude: number;
  supermarkets: string[];
  frequency: UserConfig['frequency'];
  storesDone: boolean;
  tasteDone: boolean;
  savedAt: string;
}

export async function saveOnboardingDraft(draft: Omit<OnboardingDraft, 'savedAt'>): Promise<void> {
  try {
    const payload: OnboardingDraft = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadOnboardingDraft(maxAgeMs = 45 * 60 * 1000): Promise<OnboardingDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    if (!parsed.savedAt) return null;
    const ageMs = Date.now() - new Date(parsed.savedAt).getTime();
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > maxAgeMs) {
      await AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY).catch(() => {});
      return null;
    }
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      weeklySpend: typeof parsed.weeklySpend === 'number' ? parsed.weeklySpend : 65,
      selectedRewardId: typeof parsed.selectedRewardId === 'string' ? parsed.selectedRewardId : 'gym_protein',
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      foodLikes: Array.isArray(parsed.foodLikes) ? parsed.foodLikes : [],
      city: typeof parsed.city === 'string' ? parsed.city : '',
      postalCode: typeof parsed.postalCode === 'string' ? parsed.postalCode : '',
      country: typeof parsed.country === 'string' ? parsed.country : '',
      currency: (parsed.currency as UserConfig['currency']) || 'EUR',
      radiusKm: typeof parsed.radiusKm === 'number' ? parsed.radiusKm : 5,
      latitude: typeof parsed.latitude === 'number' ? parsed.latitude : 40.4289,
      longitude: typeof parsed.longitude === 'number' ? parsed.longitude : -3.7089,
      supermarkets: Array.isArray(parsed.supermarkets) ? parsed.supermarkets : [],
      frequency: parsed.frequency || 'twice_weekly',
      storesDone: Boolean(parsed.storesDone),
      tasteDone: Boolean(parsed.tasteDone),
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export async function clearOnboardingDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

interface CloudProfileRow {
  id: string;
  email: string;
  name: string;
  auth_provider: 'google' | 'email' | 'guest';
  alcohol_offers_unlocked: boolean;
  weekly_spend: number;
  goals: string[];
  food_likes: string[];
  onboarding_completed: boolean;
}

interface CloudConfigRow {
  user_id: string;
  city: string;
  postal_code: string;
  country: string;
  currency: string;
  radius_km: number;
  latitude: number | null;
  longitude: number | null;
  supermarkets: string[];
  frequency: 'daily' | 'twice_weekly' | 'weekly';
  expo_push_token: string;
  updated_at: string;
}

interface CloudRecipeRow {
  kind: 'loved' | 'custom';
  recipe_id: string;
  recipe_data: Recipe;
}

interface CloudTasteRow {
  user_id: string;
  liked_tags: Record<string, number>;
  disliked_tags: Record<string, number>;
  liked_ingredients: Record<string, number>;
  disliked_ingredients: Record<string, number>;
  tag_weights: Record<string, number>;
  unlocked_styles: string[];
  seen_wildcards: string[];
  total_right: number;
  total_left: number;
  updated_at: string;
}

async function getSignedInUserId(): Promise<{
  userId: string;
  email: string;
  provider: 'google' | 'email';
  fullName: string;
} | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const rawProvider = String(user.app_metadata?.provider || 'email').toLowerCase();
    const provider: 'google' | 'email' = rawProvider === 'google' ? 'google' : 'email';
    const meta = user.user_metadata ?? {};
    const fullName = String(meta.full_name || meta.name || '').trim();
    return {
      userId: user.id,
      email: user.email || '',
      provider,
      fullName,
    };
  } catch {
    return null;
  }
}

export async function syncProfileToCloud(
  profile: UserProfile,
  onboardingCompleted?: boolean
): Promise<boolean> {
  const authUser = await getSignedInUserId();
  if (!authUser) return true;

  try {
    const payload: Record<string, unknown> = {
      id: authUser.userId,
      email: profile.email || authUser.email,
      name: profile.name || authUser.fullName,
      auth_provider: profile.authProvider === 'guest' ? authUser.provider : profile.authProvider,
      alcohol_offers_unlocked: profile.alcoholOffersUnlocked,
      weekly_spend: Math.round(profile.weeklySpend || 65),
      goals: profile.goals ?? [],
      food_likes: profile.foodLikes ?? [],
    };
    if (typeof onboardingCompleted === 'boolean') {
      payload.onboarding_completed = onboardingCompleted;
    }

    const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
    if (error) {
      console.warn('[Snatch] syncProfileToCloud failed:', error.message);
      return false;
    }
    return true;
  } catch {
    // Keep local save resilient if offline
    return false;
  }
}

export async function syncOnboardingFlagToCloud(completed: boolean): Promise<boolean> {
  const authUser = await getSignedInUserId();
  if (!authUser) return true;

  try {
    const { error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: authUser.userId,
          email: authUser.email,
          onboarding_completed: completed,
        },
        { onConflict: 'id' }
      );
    if (error) {
      console.warn('[Snatch] syncOnboardingFlagToCloud failed:', error.message);
      return false;
    }
    return true;
  } catch {
    // Ignore offline errors
    return false;
  }
}

export async function syncConfigToCloud(config: UserConfig): Promise<void> {
  const authUser = await getSignedInUserId();
  if (!authUser) return;

  try {
    await supabase.from('user_configs').upsert(
      {
        user_id: authUser.userId,
        city: config.city,
        postal_code: config.postalCode ?? '',
        country: config.country || 'Spain',
        currency: config.currency || 'EUR',
        radius_km: config.radiusKm || 5,
        latitude: config.latitude ?? null,
        longitude: config.longitude ?? null,
        supermarkets: config.supermarkets ?? [],
        frequency: config.frequency || 'weekly',
        expo_push_token: config.expoPushToken ?? '',
      },
      { onConflict: 'user_id' }
    );
  } catch {
    // Keep local save resilient if offline
  }
}

export async function syncRecipesToCloud(
  kind: 'loved' | 'custom',
  recipes: Recipe[]
): Promise<void> {
  const authUser = await getSignedInUserId();
  if (!authUser) return;

  try {
    const keepIds = new Set(recipes.map((r) => r.id));
    const { data: existingRows } = await supabase
      .from('saved_recipes')
      .select('recipe_id')
      .eq('user_id', authUser.userId)
      .eq('kind', kind);

    const toDelete = (existingRows ?? [])
      .map((row: { recipe_id: string }) => row.recipe_id)
      .filter((id: string) => !keepIds.has(id));

    if (toDelete.length > 0) {
      await supabase
        .from('saved_recipes')
        .delete()
        .eq('user_id', authUser.userId)
        .eq('kind', kind)
        .in('recipe_id', toDelete);
    }

    if (recipes.length > 0) {
      const rows = recipes.map((recipe) => ({
        user_id: authUser.userId,
        kind,
        recipe_id: recipe.id,
        recipe_data: recipe,
      }));
      await supabase.from('saved_recipes').upsert(rows, {
        onConflict: 'user_id,kind,recipe_id',
      });
    }
  } catch {
    // Keep local save resilient if offline
  }
}

export async function syncTasteSignalsToCloud(signals: SwipeSignals): Promise<void> {
  const authUser = await getSignedInUserId();
  if (!authUser) return;

  try {
    await supabase.from('taste_signals').upsert(
      {
        user_id: authUser.userId,
        liked_tags: signals.likedTags ?? {},
        disliked_tags: signals.dislikedTags ?? {},
        liked_ingredients: signals.likedIngredients ?? {},
        disliked_ingredients: signals.dislikedIngredients ?? {},
        tag_weights: signals.tagWeights ?? {},
        unlocked_styles: signals.unlockedStyles ?? [],
        seen_wildcards: signals.seenWildcards ?? [],
        total_right: signals.totalRight ?? 0,
        total_left: signals.totalLeft ?? 0,
      },
      { onConflict: 'user_id' }
    );
  } catch {
    // Keep local save resilient if offline
  }
}

export async function hydrateAllFromCloud(): Promise<{
  hydrated: boolean;
  profile: UserProfile | null;
  config: UserConfig | null;
  onboardingCompleted: boolean;
}> {
  const authUser = await getSignedInUserId();
  if (!authUser) {
    return { hydrated: false, profile: null, config: null, onboardingCompleted: false };
  }

  try {
    const [profRes, cfgRes, recRes, sigRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', authUser.userId).maybeSingle(),
      supabase.from('user_configs').select('*').eq('user_id', authUser.userId).maybeSingle(),
      supabase
        .from('saved_recipes')
        .select('kind, recipe_id, recipe_data')
        .eq('user_id', authUser.userId)
        .order('created_at', { ascending: false }),
      supabase.from('taste_signals').select('*').eq('user_id', authUser.userId).maybeSingle(),
    ]);

    let resolvedProfile: UserProfile | null = null;
    let onboardingCompleted = false;

    const cloudProf = profRes.data as CloudProfileRow | null;
    if (cloudProf) {
      resolvedProfile = {
        isSignedIn: true,
        authProvider: authUser.provider ?? cloudProf.auth_provider,
        email: cloudProf.email || authUser.email,
        name: cloudProf.name || authUser.fullName,
        alcoholOffersUnlocked: cloudProf.alcohol_offers_unlocked ?? true,
        weeklySpend: cloudProf.weekly_spend ?? 65,
        goals: Array.isArray(cloudProf.goals) ? cloudProf.goals : [],
        foodLikes: Array.isArray(cloudProf.food_likes) ? cloudProf.food_likes : [],
      };
      onboardingCompleted = Boolean(cloudProf.onboarding_completed && resolvedProfile.name.trim());
      await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(resolvedProfile));
      if (onboardingCompleted) {
        await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, 'true');
      } else {
        await AsyncStorage.removeItem(ONBOARDED_STORAGE_KEY);
      }
    }

    let resolvedConfig: UserConfig | null = null;
    const cloudCfg = cfgRes.data as CloudConfigRow | null;
    if (cloudCfg && (cloudCfg.supermarkets?.length > 0 || onboardingCompleted)) {
      resolvedConfig = {
        ...DEFAULT_CONFIG,
        city: cloudCfg.city || DEFAULT_CONFIG.city,
        postalCode: cloudCfg.postal_code ?? '',
        country: cloudCfg.country || DEFAULT_CONFIG.country,
        currency: cloudCfg.currency || DEFAULT_CONFIG.currency,
        radiusKm: Number(cloudCfg.radius_km) || 5,
        latitude: cloudCfg.latitude,
        longitude: cloudCfg.longitude,
        supermarkets: Array.isArray(cloudCfg.supermarkets) ? cloudCfg.supermarkets : [],
        frequency: cloudCfg.frequency || 'twice_weekly',
        expoPushToken: cloudCfg.expo_push_token ?? '',
        updatedAt: cloudCfg.updated_at || new Date().toISOString(),
      };
      await AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(resolvedConfig));
    }

    const recipeRows = (recRes.data as CloudRecipeRow[] | null) ?? [];
    if (recipeRows.length > 0) {
      const loved = recipeRows.filter((r) => r.kind === 'loved').map((r) => r.recipe_data);
      const custom = recipeRows.filter((r) => r.kind === 'custom').map((r) => r.recipe_data);
      await AsyncStorage.setItem(LOVED_RECIPES_KEY, JSON.stringify(loved));
      await AsyncStorage.setItem(CUSTOM_RECIPES_KEY, JSON.stringify(custom));
    }

    const cloudSig = sigRes.data as CloudTasteRow | null;
    if (cloudSig && (cloudSig.total_right > 0 || cloudSig.total_left > 0 || Object.keys(cloudSig.tag_weights || {}).length > 0)) {
      const mergedSignals: SwipeSignals = {
        likedTags: cloudSig.liked_tags ?? {},
        dislikedTags: cloudSig.disliked_tags ?? {},
        likedIngredients: cloudSig.liked_ingredients ?? {},
        dislikedIngredients: cloudSig.disliked_ingredients ?? {},
        tagWeights: cloudSig.tag_weights ?? {},
        unlockedStyles: Array.isArray(cloudSig.unlocked_styles) ? cloudSig.unlocked_styles : [],
        seenWildcards: Array.isArray(cloudSig.seen_wildcards) ? cloudSig.seen_wildcards : [],
        lastUpdatedAt: cloudSig.updated_at,
        totalRight: cloudSig.total_right ?? 0,
        totalLeft: cloudSig.total_left ?? 0,
      };
      await AsyncStorage.setItem(SWIPE_SIGNALS_KEY, JSON.stringify(mergedSignals));
    }

    return {
      hydrated: true,
      profile: resolvedProfile,
      config: resolvedConfig,
      onboardingCompleted,
    };
  } catch {
    return { hydrated: false, profile: null, config: null, onboardingCompleted: false };
  }
}
