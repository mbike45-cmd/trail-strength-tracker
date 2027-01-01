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
  /** True when it comes from the person's own foods, not from the food database. */
  mine?: boolean;
};

/** A food the person added themselves, with its figures for one serving. It lives on the phone. */
export type SavedFood = {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  /** What one serving is, in the person's words ("1 slice", "30 g"); may be empty. */
  serving: string;
  per: Nutrition;
  /** When it was sent to Open Food Facts, if it ever was. */
  sharedAt?: string;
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

/** Where a new entry starts when it is added to a meal already logged: that meal and that day. Anything unreadable falls back to now. */
export function mealStart(slot: string | undefined, date: string | undefined, now: Date): { slot: MealSlot; date: Date } {
  const known = SLOTS.find((s) => s.value === slot)?.value;
  const day = date ? new Date(date) : now;
  return { slot: known ?? slotForHour(now.getHours()), date: Number.isNaN(day.getTime()) ? now : day };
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

/** One Open Food Facts product as a food; null when it carries no name. */
function foodFromProduct(barcode: string, p: Record<string, unknown>): Food | null {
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

/** Reads an Open Food Facts product answer; null when the barcode is unknown or carries no name. */
export function foodFromOpenFoodFacts(barcode: string, json: unknown): Food | null {
  const root = json as { status?: unknown; product?: Record<string, unknown> } | null;
  const p = root?.product;
  if (!p || root?.status === 0) return null;
  return foodFromProduct(barcode, p);
}

/** The shortest food name worth sending to the food database. */
export const MIN_FOOD_QUERY = 2;

/** Reads an Open Food Facts name search: only products with a name and calories, since the point is to fill in nutrition.
 * The search gives figures per 100 g and the serving's weight, so a product with a serving is scaled to it. */
export function foodsFromSearch(json: unknown, limit = 8): Food[] {
  const hits = (json as { hits?: unknown } | null)?.hits;
  if (!Array.isArray(hits)) return [];
  const out: Food[] = [];
  for (const hit of hits) {
    if (!hit || typeof hit !== "object") continue;
    const p = hit as Record<string, unknown>;
    // Brands arrive as a list tagged with a language ("xx:Chobani").
    const brands = Array.isArray(p.brands) && typeof p.brands[0] === "string" ? p.brands[0].replace(/^[a-z]{2}:/, "") : p.brands;
    const base = foodFromProduct(typeof p.code === "string" ? cleanBarcode(p.code) : "", { ...p, brands });
    if (!base || !(base.per.calories > 0)) continue;
    const grams = num(p.serving_quantity);
    const label = typeof p.serving_size === "string" ? p.serving_size.trim() : "";
    if (base.basis === "100g" && grams && grams !== 100 && label) {
      const one = portion(base, grams);
      out.push({ ...base, basis: "serving", servingLabel: label, per: one });
    } else out.push(base);
    if (out.length === limit) break;
  }
  return out;
}

/** What was eaten: `amount` is servings for a serving basis, grams for a 100 g basis. Calories whole, grams to one decimal. */
export function portion(food: Pick<Food, "basis" | "per">, amount: number): Nutrition {
  const k = food.basis === "serving" ? amount : amount / 100;
  const g = (v: number) => Math.round(v * k * 10) / 10;
  return { calories: Math.round(food.per.calories * k), protein: g(food.per.protein), carbs: g(food.per.carbs), fat: g(food.per.fat) };
}

/** How an amount eaten is entered: a count of servings, or a weight. */
export type Measure = "serving" | "g" | "oz";
export const MEASURE_LABEL: Record<Measure, string> = { serving: "Servings", g: "Grams", oz: "Ounces" };
const GRAMS_PER_OUNCE = 28.3495;

/** The weight of one serving in grams, read from its label ("30 g", "1 bar (45g)", "6 oz"); 0 when the label gives no weight. */
export function servingGrams(label: string): number {
  const g = /(\d+(?:[.,]\d+)?)\s*(?:g|grams?)\b/i.exec(label);
  if (g) return num(g[1].replace(",", "."));
  const oz = /(\d+(?:[.,]\d+)?)\s*(?:oz|ounces?)\b/i.exec(label);
  return oz ? Math.round(num(oz[1].replace(",", ".")) * GRAMS_PER_OUNCE * 10) / 10 : 0;
}

/** The ways an amount of this food can be entered. A weight needs the food's figures per 100 g or a serving with a known weight. */
export function measuresFor(food: Pick<Food, "basis" | "servingLabel">): Measure[] {
  if (food.basis === "100g") return ["g", "oz"];
  return servingGrams(food.servingLabel) ? ["serving", "g", "oz"] : ["serving"];
}

/** An amount in a measure as the amount `portion` takes: servings for a serving basis, grams for a 100 g basis. */
function baseAmount(food: Pick<Food, "basis" | "servingLabel">, amount: number, measure: Measure): number {
  if (measure === "serving") return amount;
  const grams = measure === "oz" ? amount * GRAMS_PER_OUNCE : amount;
  if (food.basis === "100g") return grams;
  const one = servingGrams(food.servingLabel);
  return one ? grams / one : 0;
}

/** What was eaten when the amount is given in servings, grams or ounces. */
export function portionBy(food: Pick<Food, "basis" | "servingLabel" | "per">, amount: number, measure: Measure): Nutrition {
  return portion(food, baseAmount(food, amount, measure));
}

/** The same amount of food in another measure, rounded the way it is typed: servings to two decimals, weights to one. */
export function convertAmount(food: Pick<Food, "basis" | "servingLabel">, amount: number, from: Measure, to: Measure): number {
  if (from === to) return amount;
  const base = baseAmount(food, amount, from);
  const grams = food.basis === "100g" ? base : base * servingGrams(food.servingLabel);
  if (to === "serving") return Math.round(base * 100) / 100;
  return Math.round((to === "oz" ? grams / GRAMS_PER_OUNCE : grams) * 10) / 10;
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

/** A saved food in the shape the meal form reads. */
export function savedAsFood(f: SavedFood): Food {
  return { barcode: f.barcode ?? "", name: f.name, brand: f.brand ?? "", basis: "serving", servingLabel: f.serving, per: f.per, mine: true };
}

/** The person's own food for a scanned barcode, so their entry wins over the food database. */
export function findSavedFood(foods: SavedFood[], barcode: string): SavedFood | undefined {
  const code = cleanBarcode(barcode);
  return code ? foods.find((f) => f.barcode === code) : undefined;
}

/** Saved foods by name, narrowed to those whose name or brand holds every word typed. */
export function searchFoods(foods: SavedFood[], query: string): SavedFood[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return foods
    .filter((f) => {
      const text = `${f.name} ${f.brand ?? ""}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Why a saved food can't go to the public food database, or "" when it can. Homemade food has no barcode, so it never can. */
export function shareProblem(f: SavedFood): string {
  if (!f.barcode) return "Only packaged foods with a barcode can be shared. Add the number under the barcode first.";
  if (!f.serving.trim()) return "Add the serving size printed on the pack, like 30 g, before sharing.";
  if (!f.per.calories) return "Add the calories from the label before sharing.";
  return "";
}

/** The form fields Open Food Facts takes for a new product. Figures left empty are not sent, so no made-up zeros are published. */
export function openFoodFactsFields(f: SavedFood): Record<string, string> {
  const out: Record<string, string> = { code: f.barcode ?? "", product_name: f.name, serving_size: f.serving.trim(), nutrition_data_per: "serving" };
  if (f.brand) out.brands = f.brand;
  const put = (key: string, value: number, unit: string) => {
    if (!value) return;
    out[`nutriment_${key}`] = String(value);
    out[`nutriment_${key}_unit`] = unit;
  };
  put("energy-kcal", f.per.calories, "kcal");
  put("proteins", f.per.protein, "g");
  put("carbohydrates", f.per.carbs, "g");
  put("fat", f.per.fat, "g");
  return out;
}
