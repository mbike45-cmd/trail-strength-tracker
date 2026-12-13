import { z } from "zod/v4";

// What the phone shares to get a week of meal ideas: the foods the person ticked, a daily calorie target and
// anything to leave out. Logged meals are never part of it.
export const MealWeekInput = z.object({
  foods: z.array(z.string().trim().min(1).max(40)).min(3).max(40),
  calories: z.number().int().min(1200).max(4000),
  avoid: z.string().trim().max(200),
});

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
