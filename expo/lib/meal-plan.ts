// Pure logic for the suggested week of meals: no react-native imports, so `bun test` can run it.
import type { Meal, MealSlot, Nutrition } from "./meals";

/** How to make one suggested meal: total minutes, what goes in and what to do, in order. */
export type Recipe = { minutes: number; ingredients: string[]; steps: string[] };
/** One way to eat a meal, with its figures; the recipe is added once the person asks for it. */
export type MealIdea = Nutrition & { name: string; portion: string; recipe?: Recipe };
/** A meal of the day with its alternatives; `chosen` is the index of the one the person picked. */
export type PlannedMeal = { slot: string; options: MealIdea[]; chosen: number };
export type MealPlanDay = { day: string; meals: PlannedMeal[] };
/** `styles` is what the week was asked to follow; weeks from before the question existed have none and were high protein. */
export type MealPlan = { overview: string; days: MealPlanDay[]; calories: number; createdAt: string; styles?: string[] };
/** What the person asked for last time, so the form starts from it. */
export type MealPrefs = { foods: string[]; calories: number; avoid: string; styles?: string[] };

/** The eating styles a person can tick; any of them can be combined. */
export const MEAL_STYLES: { value: string; label: string; hint: string }[] = [
  { value: "high-protein", label: "High protein", hint: "Plenty of protein in every meal" },
  { value: "low-carb", label: "Watching carbs", hint: "Little bread, pasta, rice and sugar" },
  { value: "vegetarian", label: "Mainly vegetarian", hint: "Most meals without meat or fish" },
];
const DEFAULT_STYLES = ["high-protein"];

/** The ticked styles in the order they are offered; high protein when none is saved yet. */
export function stylesOf(prefs: { styles?: string[] }): string[] {
  const saved = prefs.styles;
  return saved ? MEAL_STYLES.map((s) => s.value).filter((v) => saved.includes(v)) : DEFAULT_STYLES;
}

/** The styles with one ticked or unticked. */
export function toggleStyle(styles: string[], style: string): string[] {
  return styles.includes(style) ? styles.filter((s) => s !== style) : [...styles, style];
}

/** The styles in a few words, such as "Watching carbs · Mainly vegetarian"; high protein when there are none. */
export function styleSummary(styles: string[] | undefined): string {
  const labels = MEAL_STYLES.filter((s) => styles?.includes(s.value)).map((s) => s.label);
  return labels.length ? labels.join(" · ") : "High protein";
}

/** The foods offered to build the week from, in the groups people think of them in. */
export const FOOD_GROUPS: { title: string; foods: string[] }[] = [
  { title: "Protein", foods: ["Chicken", "Turkey", "Lean beef", "Pork loin", "Salmon", "White fish", "Tuna", "Shrimp", "Eggs", "Tofu", "Beans and lentils"] },
  { title: "Dairy", foods: ["Greek yogurt", "Cottage cheese", "Cheese", "Milk", "Protein powder"] },
  { title: "Vegetables", foods: ["Leafy greens", "Broccoli", "Peppers", "Tomatoes", "Mushrooms", "Zucchini", "Green beans", "Carrots"] },
  { title: "Carbs and fruit", foods: ["Rice", "Oats", "Potatoes", "Sweet potatoes", "Whole-grain bread", "Pasta", "Tortillas", "Berries", "Bananas", "Apples"] },
  { title: "Extras", foods: ["Nuts", "Peanut butter", "Avocado", "Hummus"] },
];

export const MIN_FOODS = 3;
export const MIN_CALORIES = 1200;
export const MAX_CALORIES = 3500;
export const DEFAULT_PREFS: MealPrefs = {
  foods: ["Chicken", "Eggs", "Greek yogurt", "Salmon", "Leafy greens", "Broccoli", "Rice", "Oats", "Berries"],
  calories: 1800,
  avoid: "",
  styles: DEFAULT_STYLES,
};

/** The list with the food added, or removed when it was already ticked. */
export function toggleFood(foods: string[], food: string): string[] {
  return foods.includes(food) ? foods.filter((f) => f !== food) : [...foods, food];
}

/** Why a week can't be asked for yet, or "" when it can. */
export function prefsProblem(prefs: MealPrefs): string {
  if (prefs.foods.length < MIN_FOODS) return `Pick at least ${MIN_FOODS} foods you like.`;
  return "";
}

const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

/** A suggested week as it is kept on the phone: the first option of every meal chosen, meals without options dropped. */
export function toMealPlan(
  week: { overview: string; days: { day: string; meals: { slot: string; options: MealIdea[] }[] }[] },
  calories: number,
  createdAt: string,
  styles: string[] = DEFAULT_STYLES,
): MealPlan {
  return {
    overview: week.overview,
    calories,
    createdAt,
    styles,
    days: week.days.map((d) => ({
      day: d.day,
      meals: d.meals
        .filter((m) => m.options.length > 0)
        .map((m) => ({
          slot: m.slot,
          chosen: 0,
          options: m.options.map((o) => ({
            name: o.name.trim(),
            portion: o.portion.trim(),
            calories: Math.round(n(o.calories)),
            protein: n(o.protein),
            carbs: n(o.carbs),
            fat: n(o.fat),
          })),
        })),
    })),
  };
}

/** The option the person picked for a meal (the first one when the pick is out of range). */
export function chosenIdea(meal: PlannedMeal): MealIdea | undefined {
  return meal.options[meal.chosen] ?? meal.options[0];
}

/** The plan with another option picked for one meal of one day. */
export function chooseOption(plan: MealPlan, day: string, slot: string, index: number): MealPlan {
  return {
    ...plan,
    days: plan.days.map((d) =>
      d.day !== day ? d : { ...d, meals: d.meals.map((m) => (m.slot === slot && index >= 0 && index < m.options.length ? { ...m, chosen: index } : m)) },
    ),
  };
}

/** The option at a place in the plan, or undefined when the week no longer has it. */
export function ideaAt(plan: MealPlan | null, day: string, slot: string, index: number): MealIdea | undefined {
  return plan?.days.find((d) => d.day === day)?.meals.find((m) => m.slot === slot)?.options[index];
}

const lines = (list: string[]) => list.map((l) => l.trim()).filter(Boolean);

/** A recipe as it is kept: blank lines dropped, a leading "1." or "Step 1:" removed from steps, minutes whole. Null when nothing usable is left. */
export function toRecipe(raw: Recipe): Recipe | null {
  const ingredients = lines(raw.ingredients);
  const steps = lines(raw.steps.map((s) => s.replace(/^\s*(?:step\s*)?\d+\s*[.):-]\s*/i, "")));
  if (!ingredients.length || !steps.length) return null;
  return { minutes: Math.round(n(raw.minutes)), ingredients, steps };
}

/** The plan with a recipe kept on one option of one meal; the picks and every other option stay as they were. */
export function withRecipe(plan: MealPlan, day: string, slot: string, index: number, recipe: Recipe): MealPlan {
  return {
    ...plan,
    days: plan.days.map((d) =>
      d.day !== day ? d : { ...d, meals: d.meals.map((m) => (m.slot !== slot ? m : { ...m, options: m.options.map((o, i) => (i === index ? { ...o, recipe } : o)) })) },
    ),
  };
}

/** What a day adds up to with the options picked. Calories whole, grams to one decimal. */
export function dayPlanTotals(day: MealPlanDay): Nutrition {
  const sum = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const meal of day.meals) {
    const idea = chosenIdea(meal);
    if (!idea) continue;
    sum.calories += idea.calories;
    sum.protein += idea.protein;
    sum.carbs += idea.carbs;
    sum.fat += idea.fat;
  }
  const g = (v: number) => Math.round(v * 10) / 10;
  return { calories: Math.round(sum.calories), protein: g(sum.protein), carbs: g(sum.carbs), fat: g(sum.fat) };
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** The plan's name for the day of this date. */
export const weekdayName = (date: Date): string => WEEKDAYS[date.getDay()] ?? "Monday";

const SLOT_SET: readonly string[] = ["breakfast", "lunch", "dinner", "snack"];
export const isMealSlot = (slot: string): slot is MealSlot => SLOT_SET.includes(slot);

/** A suggested meal as an entry in the meal log; a slot the app doesn't know is logged as a snack. */
export function mealFromIdea(idea: MealIdea, slot: string, date: Date, id: string): Meal {
  return {
    id,
    date: date.toISOString(),
    slot: isMealSlot(slot) ? slot : "snack",
    name: idea.name,
    calories: idea.calories,
    protein: idea.protein,
    carbs: idea.carbs,
    fat: idea.fat,
  };
}
