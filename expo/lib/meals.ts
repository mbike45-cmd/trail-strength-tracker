// Pure meal logic: no react-native imports, so `bun test` can run it.

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
export type Nutrition = { calories: number; protein: number; carbs: number; fat: number };

// Calories are kcal; protein, carbs and fat are grams.
export type Meal = Nutrition & {
  id: string;
  date: string;
  slot: MealSlot;
  name: string;
  brand?: string;
  barcode?: string;
  sample?: boolean;
};

/** A packaged food as the food database describes it: its figures per serving, or per 100 g when no serving is given. */
export type Food = {
  barcode: string;
  name: string;
  brand: string;
  basis: "serving" | "100g";
  /** What one serving is, as printed on the pack ("30 g", "1 bar (45 g)"); empty for a 100 g basis. */
  servingLabel: string;
  per: Nutrition;
};

export const SLOTS: { label: string; value: MealSlot }[] = [
  { label: "Breakfast", value: "breakfast" },
  { label: "Lunch", value: "lunch" },
  { label: "Dinner", value: "dinner" },
  { label: "Snack", value: "snack" },
];
export const SLOT_LABEL: Record<MealSlot, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };

/** The meal most people are eating at this hour, so the form starts on it. */
export function slotForHour(hour: number): MealSlot {
  if (hour >= 5 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 17 && hour < 21) return "dinner";
  return "snack";
}

/** The digits of a barcode however it was typed or scanned, or "" when it is not a product barcode (8 to 14 digits). */
export function cleanBarcode(text: string): string {
  const digits = text.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 14 ? digits : "";
}

const num = (v: unknown): number => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0;
};

/** Reads an Open Food Facts product answer; null when the barcode is unknown or carries no name. */
export function foodFromOpenFoodFacts(barcode: string, json: unknown): Food | null {
  const root = json as { status?: unknown; product?: Record<string, unknown> } | null;
  const p = root?.product;
  if (!p || root?.status === 0) return null;
  const name = typeof p.product_name === "string" ? p.product_name.trim() : "";
  if (!name) return null;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const read = (suffix: "serving" | "100g"): Nutrition => ({
    calories: num(n[`energy-kcal_${suffix}`]) || num(n[`energy-kj_${suffix}`]) / 4.184,
    protein: num(n[`proteins_${suffix}`]),
    carbs: num(n[`carbohydrates_${suffix}`]),
    fat: num(n[`fat_${suffix}`]),
  });
  const serving = read("serving");
  const hasServing = serving.calories > 0 || serving.protein > 0 || serving.carbs > 0 || serving.fat > 0;
  const brand = typeof p.brands === "string" ? p.brands.split(",")[0].trim() : "";
  return {
    barcode,
    name,
    brand,
    basis: hasServing ? "serving" : "100g",
    servingLabel: hasServing && typeof p.serving_size === "string" ? p.serving_size.trim() : "",
    per: hasServing ? serving : read("100g"),
  };
}

/** What was eaten: `amount` is servings for a serving basis, grams for a 100 g basis. Calories whole, grams to one decimal. */
export function portion(food: Pick<Food, "basis" | "per">, amount: number): Nutrition {
  const k = food.basis === "serving" ? amount : amount / 100;
  const g = (v: number) => Math.round(v * k * 10) / 10;
  return { calories: Math.round(food.per.calories * k), protein: g(food.per.protein), carbs: g(food.per.carbs), fat: g(food.per.fat) };
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export type DayTotals = Nutrition & { count: number };

/** Everything eaten on the calendar day of `day`. Examples never count. */
export function dayTotals(meals: Meal[], day: Date): DayTotals {
  const key = dayKey(day);
  const t: DayTotals = { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 };
  for (const m of meals) {
    if (m.sample || dayKey(new Date(m.date)) !== key) continue;
    t.calories += m.calories;
    t.protein += m.protein;
    t.carbs += m.carbs;
    t.fat += m.fat;
    t.count += 1;
  }
  return t;
}

export type MealDay = { key: string; date: Date; calories: number; meals: Meal[] };

/** Meals grouped by calendar day, newest day first; within a day in the order they were eaten. */
export function mealsByDay(meals: Meal[]): MealDay[] {
  const days = new Map<string, MealDay>();
  for (const m of [...meals].sort((a, b) => a.date.localeCompare(b.date))) {
    const date = new Date(m.date);
    const key = dayKey(date);
    const day = days.get(key) ?? { key, date, calories: 0, meals: [] };
    day.calories += m.calories;
    day.meals.push(m);
    days.set(key, day);
  }
  return [...days.values()].sort((a, b) => b.key.localeCompare(a.key));
}
