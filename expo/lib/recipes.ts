import type { Meal, MealSlot } from "./meals";

/** The dish and its ingredients: the first thing the cook approves. Figures are for one serving. */
export type RecipeBase = {
  name: string;
  summary: string;
  /** What was swapped to meet the dietary needs; empty when nothing was. */
  note: string;
  servings: number;
  minutes: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients: string[];
};

/** What the cook asked for. Only this, and the draft it leads to, is shared with the AI model. */
export type RecipeAsk = { question: string; needs: string[]; notes: string; servings: number };

/**
 * A recipe being built. The cook approves the ingredients first, then each cooking step in turn:
 * `approved` counts the steps they have said yes to, and the steps after it can still be rewritten.
 */
export type RecipeDraft = RecipeAsk & { id: string; base: RecipeBase | null; ingredientsApproved: boolean; steps: string[]; approved: number };

export type SavedRecipe = RecipeBase & { id: string; steps: string[]; needs: string[]; createdAt: string };

/** The dietary needs a recipe can be adapted to; any can be combined. The values are what the server knows. */
export const RECIPE_NEEDS: { value: string; label: string }[] = [
  { value: "high-protein", label: "High protein" },
  { value: "low-carb", label: "Low carb" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "gluten-free", label: "Gluten free" },
  { value: "dairy-free", label: "Dairy free" },
];

export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 12;
export const DEFAULT_ASK: RecipeAsk = { question: "", needs: [], notes: "", servings: 2 };

export function toggleNeed(needs: string[], need: string): string[] {
  return needs.includes(need) ? needs.filter((n) => n !== need) : [...needs, need];
}

/** The ticked needs in words, in the order the app lists them: "Low carb, Vegan". */
export function needSummary(needs: string[]): string {
  return RECIPE_NEEDS.filter((n) => needs.includes(n.value))
    .map((n) => n.label)
    .join(", ");
}

/** Why a recipe can't be started from this, in the cook's words; empty when it can. */
export function askProblem(ask: RecipeAsk): string {
  return ask.question.trim().length < 3 ? "Say what you'd like to cook first." : "";
}

const lines = (raw: unknown, max: number): string[] =>
  Array.isArray(raw) ? raw.filter((l): l is string => typeof l === "string").map((l) => l.trim()).filter(Boolean).slice(0, max) : [];
const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

/** The answer for stage one, cleaned; null when it has no dish name or no ingredients. */
export function toBase(raw: Partial<RecipeBase>, servings: number): RecipeBase | null {
  const name = (raw.name ?? "").trim();
  const ingredients = lines(raw.ingredients, 40);
  if (!name || !ingredients.length) return null;
  return {
    name,
    summary: (raw.summary ?? "").trim(),
    note: (raw.note ?? "").trim(),
    servings: count(raw.servings) || servings,
    minutes: count(raw.minutes),
    calories: count(raw.calories),
    protein: count(raw.protein),
    carbs: count(raw.carbs),
    fat: count(raw.fat),
    ingredients,
  };
}

/** Cooking steps as plain sentences: blanks dropped and a leading "1." or "Step 2:" removed. */
export function cleanSteps(raw: unknown): string[] {
  return lines(raw, 20).map((s) => s.replace(/^(step\s*)?\d+\s*[.):-]\s*/i, "").trim()).filter(Boolean);
}

export function startDraft(ask: RecipeAsk, id: string): RecipeDraft {
  return { ...ask, question: ask.question.trim(), notes: ask.notes.trim(), id, base: null, ingredientsApproved: false, steps: [], approved: 0 };
}

export type RecipeStage = "dish" | "ingredients" | "writing" | "steps" | "done";

/** Where the build stands: what the cook is waiting for or is asked to approve next. */
export function stageOf(draft: RecipeDraft): RecipeStage {
  if (!draft.base) return "dish";
  if (!draft.ingredientsApproved) return "ingredients";
  if (!draft.steps.length) return "writing";
  return draft.approved >= draft.steps.length ? "done" : "steps";
}

/** A new or changed dish and ingredient list. Nothing is approved after it, so any steps written for the old list go. */
export function withBase(draft: RecipeDraft, base: RecipeBase): RecipeDraft {
  return { ...draft, base, ingredientsApproved: false, steps: [], approved: 0 };
}

export function approveIngredients(draft: RecipeDraft): RecipeDraft {
  return draft.base ? { ...draft, ingredientsApproved: true } : draft;
}

/** Reopens the ingredients; the steps were written for them, so they are dropped. */
export function reopenIngredients(draft: RecipeDraft): RecipeDraft {
  return { ...draft, ingredientsApproved: false, steps: [], approved: 0 };
}

/** The steps the cook approved stay exactly as they are; everything after them is replaced by the new steps. */
export function withSteps(draft: RecipeDraft, fresh: string[], minutes: number): RecipeDraft {
  if (!draft.base || !fresh.length) return draft;
  return { ...draft, base: { ...draft.base, minutes: count(minutes) || draft.base.minutes }, steps: [...draft.steps.slice(0, draft.approved), ...fresh] };
}

/** Says yes to the next step only. */
export function approveStep(draft: RecipeDraft): RecipeDraft {
  return { ...draft, approved: Math.min(draft.steps.length, draft.approved + 1) };
}

export function approveAllSteps(draft: RecipeDraft): RecipeDraft {
  return { ...draft, approved: draft.steps.length };
}

/** The finished recipe to keep; null until the ingredients and every step are approved. */
export function finishRecipe(draft: RecipeDraft, now: Date): SavedRecipe | null {
  if (!draft.base || stageOf(draft) !== "done") return null;
  return { ...draft.base, id: draft.id, steps: draft.steps, needs: draft.needs, createdAt: now.toISOString() };
}

/** "45 min", "2 h", "2 h 10 min"; empty when the time is unknown. */
export function formatMinutes(minutes: number): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** The meal of the day an hour belongs to, for logging a serving without asking. */
export function slotForHour(hour: number): MealSlot {
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 22) return "dinner";
  return "snack";
}

/** One serving of a saved recipe as an entry in the meal log. */
export function mealFromRecipe(recipe: SavedRecipe, date: Date, id: string): Meal {
  return { id, date: date.toISOString(), slot: slotForHour(date.getHours()), name: recipe.name, calories: recipe.calories, protein: recipe.protein, carbs: recipe.carbs, fat: recipe.fat };
}
