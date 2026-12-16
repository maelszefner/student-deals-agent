export type ScheduleFrequency = 'daily' | 'twice_weekly' | 'weekly';

export interface UserConfig {
  city: string;
  postalCode: string;
  country: string;
  currency: 'EUR' | 'USD' | 'GBP';
  radiusKm: number;
  latitude?: number | null;
  longitude?: number | null;
  supermarkets: string[];
  frequency: ScheduleFrequency;
  expoPushToken: string;
  updatedAt: string;
}

export interface UserProfile {
  isSignedIn: boolean;
  authProvider: 'google' | 'email' | 'guest';
  email: string;
  name: string;
  birthYear?: number | null;
  birthMonth?: number | null;
  birthDay?: number | null;
  alcoholOffersUnlocked: boolean;
  weeklySpend: number;
  goals: string[];
  foodLikes: string[];
}

export interface DealSpecs {
  brand: string;
  pricePerUnit: string;
  storage: string;
  notes: string;
}

export interface DealMacros {
  caloriesPer100g: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface Deal {
  id: string;
  supermarket: string;
  item: string;
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  unit: string;
  validUntil: string;
  category: string;
  sourceUrl?: string | null;
  specs?: DealSpecs;
  macros?: DealMacros;
}

export interface RecipeIngredient {
  name: string;
  amount: string;
  onSale: boolean;
  supermarket?: string | null;
  discountPercent?: number | null;
}

export interface RecipeMacros {
  caloriesPerServing: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface Recipe {
  id: string;
  title: string;
  prepTimeMinutes: number;
  servings: number;
  estimatedCostPerServing: number;
  totalEstimatedCost: number;
  difficulty: 'Easy' | 'Medium';
  overlappingDealItems: string[];
  ingredients: RecipeIngredient[];
  steps: string[];
  studentTip: string;
  macros?: RecipeMacros;
  tags?: string[];
  supermarketsUsed?: string[];
  isSingleStore?: boolean;
  isWildcard?: boolean;
  wildcardStyle?: string;
  wildcardHighlight?: string;
  discountedRatio?: number;
  matchScore?: number;
}

export interface SwipeSignals {
  likedTags: Record<string, number>;
  dislikedTags: Record<string, number>;
  likedIngredients: Record<string, number>;
  dislikedIngredients: Record<string, number>;
  tagWeights: Record<string, number>;
  unlockedStyles: string[];
  seenWildcards: string[];
  lastUpdatedAt?: string;
  totalRight: number;
  totalLeft: number;
}

export interface UserPreferencesPayload {
  updatedAt: string;
  foodLikes: string[];
  goals: string[];
  tagWeights: Record<string, number>;
  topWeightedTags: Array<{ tag: string; weight: number }>;
  avoidedTags: Array<{ tag: string; weight: number }>;
  explorationCandidates: string[];
  unlockedStyles: string[];
  totalRight: number;
  totalLeft: number;
}

export interface DealsPayload {
  generatedAt: string;
  location: {
    city: string;
    postalCode: string;
  };
  currency: string;
  summary: string;
  deals: Deal[];
  recipes: Recipe[];
}

export interface SaveConfigResult {
  savedLocally: boolean;
  syncedToGitHub: boolean;
  message: string;
}

export interface NearbySupermarket {
  id: string;
  name: string;
  distanceKm: number;
  branchCount: number;
  address?: string;
  lat: number;
  lon: number;
}
