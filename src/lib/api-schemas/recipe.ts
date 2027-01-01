import { z } from "zod/v4";

// A recipe is built in two stages the cook approves in turn: the dish and its ingredients, then the cooking steps.
// The phone shares only what the cook typed and ticked for this recipe, plus the draft being worked on.

/** The dietary needs a recipe can be adapted to; any of them can be combined. */
export const RECIPE_NEEDS = ["high-protein", "low-carb", "vegetarian", "vegan", "gluten-free", "dairy-free"] as const;
export type RecipeNeed = (typeof RECIPE_NEEDS)[number];

// Plain text so a build with a need this server does not know yet still gets an answer.
const Needs = z.array(z.string().trim().min(1).max(40)).max(10).optional();
const Line = z.string().trim().min(1).max(200);
const Step = z.string().trim().min(1).max(600);

export const RecipeDraftInput = z.object({
  // What the cook asked for, in their own words: "a good recipe for beef stew".
  question: z.string().trim().min(3).max(200),
  needs: Needs,
  // Anything else the cook said: what to leave out, an allergy, a taste.
  notes: z.string().trim().max(200).optional(),
  servings: z.number().int().min(1).max(12).optional(),
  // Sent together when the cook asks for a change to the ingredients shown to them.
  current: z.object({ name: z.string().trim().max(120), ingredients: z.array(Line).max(40) }).optional(),
  change: z.string().trim().max(300).optional(),
});

export const RecipeDraft = z.object({
  name: z.string(),
  // One sentence on what the dish is like.
  summary: z.string(),
  // What had to change from the usual dish to meet the needs; empty when nothing did.
  note: z.string(),
  servings: z.number(),
  // Total time from start to plate, in minutes.
  minutes: z.number(),
  // For one serving: calories in kcal, the rest in grams.
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  // One line per ingredient, amount first, for all servings.
  ingredients: z.array(z.string()),
});

export const RecipeStepsInput = z.object({
  name: z.string().trim().min(1).max(120),
  servings: z.number().int().min(1).max(12),
  // The ingredients the cook approved.
  ingredients: z.array(Line).min(1).max(40),
  needs: Needs,
  notes: z.string().trim().max(200).optional(),
  // Steps the cook already approved; they stay as they are and the answer continues after them.
  kept: z.array(Step).max(20).optional(),
  // Sent together when the cook asks for a change to the steps not yet approved.
  current: z.array(Step).max(20).optional(),
  change: z.string().trim().max(300).optional(),
});

export const RecipeSteps = z.object({
  // Total time for the whole recipe, in minutes.
  minutes: z.number(),
  // The steps that follow the kept ones, in order.
  steps: z.array(z.string()),
});

/** Splits what the phone sent into the needs this server has rules for and the rest, which is passed on as the cook's words. */
export function splitNeeds(sent: readonly string[] | undefined): { known: RecipeNeed[]; other: string[] } {
  const list = sent ?? [];
  return {
    known: RECIPE_NEEDS.filter((n) => list.includes(n)),
    other: list.filter((n) => !(RECIPE_NEEDS as readonly string[]).includes(n)),
  };
}
