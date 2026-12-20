export type Language = 'es' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';
export type UnitSystem = 'metric' | 'imperial';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MealSource = 'scan' | 'manual' | 'recipe';
export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'manual';
export type IngredientStatus = 'confirmed' | 'probable' | 'uncertain';
export type FoodState = 'raw' | 'cooked' | 'fried' | 'dry' | 'ready';
export type CookingCategory =
  | 'grain'
  | 'pasta'
  | 'legume'
  | 'meat'
  | 'fish'
  | 'potato'
  | 'vegetable'
  | 'fat'
  | 'dairy'
  | 'sauce'
  | 'bread'
  | 'fruit'
  | 'other';
export type NutritionSource = 'BEDCA' | 'USDA' | 'openfoodfacts' | 'user' | 'ai_estimate';

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
  saturatedFat?: number;
}

export interface FoodItem {
  id: string;
  name: string;
  quantityGrams: number;
  minGrams?: number;
  maxGrams?: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  saturatedFat?: number;
  fiber: number;
  sugar?: number;
  sodiumMg?: number;
  confidence?: ConfidenceLevel;
  confidenceReason?: string;
  status?: IngredientStatus;
  state?: FoodState;
  cookingCategory?: CookingCategory;
  nutritionSource?: NutritionSource;
  per100g?: MacroTotals;
  matchedReferenceKey?: string;
  notes?: string;
}

export interface HiddenIngredientSuggestion {
  id: string;
  question: string;
  ingredientName: string;
  defaultGrams: number;
  state: FoodState;
  cookingCategory: CookingCategory;
  per100g: MacroTotals;
  nutritionSource: NutritionSource;
  reason?: string;
  decision?: 'pending' | 'added' | 'dismissed';
}

export interface EnergyCoherenceCheck {
  declaredCalories: number;
  expectedAtwaterCalories: number;
  differencePercent: number;
  isCoherent: boolean;
  note: string;
}

export interface MealRecord extends MacroTotals {
  id: string;
  ownerId: string;
  title: string;
  dateKey: string; // YYYY-MM-DD
  mealType: MealType;
  source: MealSource;
  confidence: ConfidenceLevel;
  notes: string;
  items: FoodItem[];
  updatedAtMs: number;
  synced?: boolean;
}

export interface HydrationEntry {
  id: string;
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  amountMl: number;
  label: string;
  loggedAtMs: number;
  synced?: boolean;
}

export interface CustomFood extends MacroTotals {
  id: string;
  ownerId: string;
  name: string;
  brand: string;
  kind: 'food' | 'recipe';
  servingGrams: number;
  ingredients: FoodItem[];
  updatedAtMs: number;
  synced?: boolean;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  photoDataUrl?: string; // local-only avatar preview; never stored in Firestore doc
  language: Language;
  theme: ThemeMode;
  unitSystem: UnitSystem;
  waterReferenceMl: number;
  notificationsEnabled: boolean;
  onboardingCompleted: boolean;
  dietaryPreferences: string[];
  allergies: string[];
  updatedAtMs: number;
}

export interface ScanAnalysisResult {
  mealTitle: string;
  isFoodDetected: boolean;
  isSpanishDish?: boolean;
  cookingMethod?: string;
  imageQuality?: 'good' | 'fair' | 'poor';
  imageQualityNote?: string;
  scaleReference?: string;
  confidence: 'high' | 'medium' | 'low';
  needsConfirmation: boolean;
  estimationNote: string;
  disambiguationQuestion?: string;
  disambiguationOptions?: string[];
  allergyWarnings: string[];
  hiddenIngredients: HiddenIngredientSuggestion[];
  items: FoodItem[];
  totals: MacroTotals;
  energyCheck: EnergyCoherenceCheck;
  micronutrients?: {
    vitaminC?: string;
    calcium?: string;
    iron?: string;
    potassium?: string;
  };
}

export interface ExternalFoodResult {
  id: string;
  name: string;
  brand: string;
  servingSize: string;
  imageUrl: string;
  source: 'openfoodfacts' | 'USDA' | 'BEDCA';
  per100g: MacroTotals;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAtMs: number;
}

export interface PendingSyncOp {
  id: string;
  entity: 'profile' | 'meal' | 'hydration' | 'food';
  action: 'upsert' | 'delete';
  recordId: string;
  queuedAtMs: number;
}

export type AppTab = 'home' | 'diary' | 'scan' | 'stats' | 'profile';
export type SubView =
  | null
  | 'manual-log'
  | 'hydration'
  | 'assistant';
