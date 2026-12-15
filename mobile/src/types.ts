export type ScheduleFrequency = 'daily' | 'twice_weekly' | 'weekly';

export interface UserConfig {
  city: string;
  postalCode: string;
  country: string;
  currency: 'EUR' | 'USD' | 'GBP';
  supermarkets: string[];
  frequency: ScheduleFrequency;
  expoPushToken: string;
  updatedAt: string;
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
}

export interface RecipeIngredient {
  name: string;
  amount: string;
  onSale: boolean;
  supermarket?: string | null;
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
