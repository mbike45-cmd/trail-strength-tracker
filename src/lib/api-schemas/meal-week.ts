import { z } from "zod/v4";

// What the phone shares to get a week of meal ideas: the foods the person ticked, a daily calorie target and
// anything to leave out. Logged meals are never part of it.
export const MealWeekInput = z.object({
  foods: z.array(z.string().trim().min(1).max(40)).min(3).max(40),
  calories: z.number().int().min(1200).max(4000),
  avoid: z.string().trim().max(200),
  // The eating styles the person ticked. Optional and plain text so builds from before it existed, and builds
  // with styles this server does not know yet, keep working.
  styles: z.array(z.string().trim().max(40)).max(8).optional(),
});

/** The eating styles a week can follow; any of them can be combined. */
export const MEAL_STYLES = ["high-protein", "low-carb", "vegetarian"] as const;
export type MealStyle = (typeof MEAL_STYLES)[number];

/** The styles to plan for: only ones this server knows, and high protein when none was ticked or sent. */
export function stylesFor(sent: readonly string[] | undefined): MealStyle[] {
  const known = MEAL_STYLES.filter((s) => sent?.includes(s));
  return known.length ? known : ["high-protein"];
}

// One way to eat a meal, with its figures: calories in kcal, the rest in grams.
export const MealIdea = z.object({
  name: z.string(),
  portion: z.string(),
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
});

export const MealWeekMeal = z.object({
  // breakfast, lunch, dinner or snack, as plain text so a new slot never breaks an installed build.
  slot: z.string(),
  // The alternatives to choose between; the first is the one the day's totals were planned around.
  options: z.array(MealIdea),
});

export const MealWeekDay = z.object({ day: z.string(), meals: z.array(MealWeekMeal) });

export const MealWeek = z.object({ overview: z.string(), days: z.array(MealWeekDay) });

// What the phone shares to get the recipe for one suggested meal: that meal's own name, amounts and figures,
// plus the same leave-out line. Nothing else about the person is part of it.
export const MealRecipeInput = z.object({
  name: z.string().trim().min(1).max(120),
  portion: z.string().trim().max(200),
  calories: z.number().min(0).max(4000),
  protein: z.number().min(0).max(500),
  avoid: z.string().trim().max(200),
});

export const MealRecipe = z.object({
  // Total time from start to plate, in minutes.
  minutes: z.number(),
  // One line per ingredient, amount first.
  ingredients: z.array(z.string()),
  // The preparation steps in order, one action each.
  steps: z.array(z.string()),
});

/** How many alternatives a meal comes with. Fewer options means a shorter, cheaper answer from the model. */
export const OPTIONS_PER_MEAL = 2;

/** Keeps at most `max` options per meal, so an answer with extras never reaches the phone. */
export function capOptions(week: z.output<typeof MealWeek>, max: number): z.output<typeof MealWeek> {
  return { ...week, days: week.days.map((d) => ({ ...d, meals: d.meals.map((m) => ({ ...m, options: m.options.slice(0, max) })) })) };
}
