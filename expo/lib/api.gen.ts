// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface DeleteAccountOutput {
  deleted: boolean;
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`);
}

export interface DraftRecipeInput {
  question: string;
  /**
   * @maxItems 10
   */
  needs?: string[];
  notes?: string;
  servings?: number;
  current?: {
    name: string;
    /**
     * @maxItems 40
     */
    ingredients: string[];
  };
  change?: string;
}
export interface DraftRecipeOutput {
  name: string;
  summary: string;
  note: string;
  servings: number;
  minutes: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients: string[];
}
export function draftRecipe(input: DraftRecipeInput): Promise<DraftRecipeOutput> {
  return api.post<DraftRecipeOutput>(`/api/public/recipe-draft`, input);
}

export interface SuggestMealRecipeInput {
  name: string;
  portion: string;
  calories: number;
  protein: number;
  avoid: string;
}
export interface SuggestMealRecipeOutput {
  minutes: number;
  ingredients: string[];
  steps: string[];
}
export function suggestMealRecipe(input: SuggestMealRecipeInput): Promise<SuggestMealRecipeOutput> {
  return api.post<SuggestMealRecipeOutput>(`/api/public/meal-recipe`, input);
}

export interface SuggestMealWeekInput {
  /**
   * @minItems 3
   * @maxItems 40
   */
  foods: string[];
  calories: number;
  avoid: string;
  /**
   * @maxItems 8
   */
  styles?: string[];
}
export interface SuggestMealWeekOutput {
  overview: string;
  days: {
    day: string;
    meals: {
      slot: string;
      options: {
        name: string;
        portion: string;
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
      }[];
    }[];
  }[];
}
export function suggestMealWeek(input: SuggestMealWeekInput): Promise<SuggestMealWeekOutput> {
  return api.post<SuggestMealWeekOutput>(`/api/public/meal-week`, input);
}

export interface SuggestTrainingWeekInput {
  goal: string;
  daysPerWeek: number;
  units: "imperial" | "metric";
  /**
   * @maxItems 40
   */
  workouts: {
    date: string;
    kind: "hike" | "weights" | "treadmill" | "stairs";
    summary: string;
  }[];
}
export interface SuggestTrainingWeekOutput {
  overview: string;
  days: {
    day: string;
    activity: string;
    title: string;
    details: string;
    minutes: number;
    steps: {
      name: string;
      detail: string;
    }[];
  }[];
}
export function suggestTrainingWeek(input: SuggestTrainingWeekInput): Promise<SuggestTrainingWeekOutput> {
  return api.post<SuggestTrainingWeekOutput>(`/api/public/training-week`, input);
}

export interface WriteRecipeStepsInput {
  name: string;
  servings: number;
  /**
   * @minItems 1
   * @maxItems 40
   */
  ingredients: string[];
  /**
   * @maxItems 10
   */
  needs?: string[];
  notes?: string;
  /**
   * @maxItems 20
   */
  kept?: string[];
  /**
   * @maxItems 20
   */
  current?: string[];
  change?: string;
}
export interface WriteRecipeStepsOutput {
  minutes: number;
  steps: string[];
}
export function writeRecipeSteps(input: WriteRecipeStepsInput): Promise<WriteRecipeStepsOutput> {
  return api.post<WriteRecipeStepsOutput>(`/api/public/recipe-steps`, input);
}
