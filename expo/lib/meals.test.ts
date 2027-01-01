import { expect, test } from "bun:test";

import { cleanBarcode, convertAmount, mealStart, measuresFor, portionBy, servingGrams, dayTotals, findSavedFood, foodFromOpenFoodFacts, foodsFromSearch, mealsByDay, openFoodFactsFields, portion, savedAsFood, searchFoods, shareProblem, slotForHour, type Meal, type SavedFood } from "./meals";

const meal = (over: Partial<Meal>): Meal => ({ id: "m", date: new Date(2026, 11, 11, 12).toISOString(), slot: "lunch", name: "Soup", calories: 300, protein: 10, carbs: 30, fat: 8, ...over });

test("a day's totals add that day's meals and leave out examples and other days", () => {
  const meals = [
    meal({ id: "a" }),
    meal({ id: "b", calories: 450, protein: 30, carbs: 20, fat: 15, date: new Date(2026, 11, 11, 19).toISOString() }),
    meal({ id: "c", date: new Date(2026, 11, 10, 12).toISOString() }),
    meal({ id: "d", sample: true }),
  ];
  expect(dayTotals(meals, new Date(2026, 11, 11, 23))).toEqual({ calories: 750, protein: 40, carbs: 50, fat: 23, count: 2 });
});

test("meals group by day, newest day first, earliest meal first", () => {
  const days = mealsByDay([
    meal({ id: "late", date: new Date(2026, 11, 11, 19).toISOString() }),
    meal({ id: "old", date: new Date(2026, 11, 9, 8).toISOString() }),
    meal({ id: "early", date: new Date(2026, 11, 11, 8).toISOString() }),
  ]);
  expect(days.map((d) => d.meals.map((m) => m.id))).toEqual([["early", "late"], ["old"]]);
  expect(days[0].calories).toBe(600);
});

test("a scanned food uses its serving figures when the database has them", () => {
  const food = foodFromOpenFoodFacts("0123456789012", {
    status: 1,
    product: {
      product_name: " Oat bar ",
      brands: "Trailside, Other",
      serving_size: "1 bar (40 g)",
      nutriments: { "energy-kcal_serving": 180, proteins_serving: 4, carbohydrates_serving: "24", fat_serving: 7, "energy-kcal_100g": 450 },
    },
  });
  expect(food).toEqual({ barcode: "0123456789012", name: "Oat bar", brand: "Trailside", basis: "serving", servingLabel: "1 bar (40 g)", per: { calories: 180, protein: 4, carbs: 24, fat: 7 } });
  expect(portion(food!, 2)).toEqual({ calories: 360, protein: 8, carbs: 48, fat: 14 });
});

test("without serving figures a scanned food is per 100 g and scales by grams", () => {
  const food = foodFromOpenFoodFacts("3017620422003", {
    status: 1,
    product: { product_name: "Nutella", brands: "Ferrero", nutriments: { "energy-kcal_100g": 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 } },
  });
  expect(food?.basis).toBe("100g");
  expect(portion(food!, 15)).toEqual({ calories: 81, protein: 0.9, carbs: 8.6, fat: 4.6 });
});

test("kilojoules become calories when the pack lists no kcal", () => {
  const food = foodFromOpenFoodFacts("12345678", { status: 1, product: { product_name: "Juice", nutriments: { "energy-kj_100g": 418.4 } } });
  expect(food?.per.calories).toBeCloseTo(100);
});

test("an unknown barcode or a product without a name is not a food", () => {
  expect(foodFromOpenFoodFacts("1", { status: 0, status_verbose: "product not found" })).toBeNull();
  expect(foodFromOpenFoodFacts("1", { status: 1, product: { nutriments: {} } })).toBeNull();
});

test("a barcode is 8 to 14 digits however it is typed", () => {
  expect(cleanBarcode(" 3 017620-422003 ")).toBe("3017620422003");
  expect(cleanBarcode("12345")).toBe("");
  expect(cleanBarcode("oat bar")).toBe("");
});

test("the form starts on the meal for the time of day", () => {
  expect([7, 12, 16, 19, 23].map(slotForHour)).toEqual(["breakfast", "lunch", "snack", "dinner", "snack"]);
});

const bread: SavedFood = { id: "f1", name: "Sourdough loaf", brand: "Home", serving: "1 slice", per: { calories: 120, protein: 4, carbs: 23, fat: 1 } };
const bar: SavedFood = { id: "f2", name: "Maple oat bar", brand: "Hudson Mills", barcode: "012345678905", serving: "45 g", per: { calories: 190, protein: 5, carbs: 27, fat: 7 } };

test("a scanned barcode finds the person's own food, however the number was typed", () => {
  expect(findSavedFood([bread, bar], "0 12345 67890 5")?.id).toBe("f2");
  expect(findSavedFood([bread, bar], "999999999999")).toBeUndefined();
  expect(findSavedFood([bread, bar], "")).toBeUndefined();
});

test("searching own foods matches name or brand and lists them by name", () => {
  expect(searchFoods([bread, bar], "").map((f) => f.id)).toEqual(["f2", "f1"]);
  expect(searchFoods([bread, bar], "hudson").map((f) => f.id)).toEqual(["f2"]);
  expect(searchFoods([bread, bar], "loaf sour").map((f) => f.id)).toEqual(["f1"]);
  expect(searchFoods([bread, bar], "pizza")).toEqual([]);
});

test("an own food logs by the serving", () => {
  expect(portion(savedAsFood(bread), 2)).toEqual({ calories: 240, protein: 8, carbs: 46, fat: 2 });
  expect(savedAsFood(bread).mine).toBe(true);
});

test("only a packaged food with a barcode, a serving size and calories can be shared publicly", () => {
  expect(shareProblem(bread)).toContain("barcode");
  expect(shareProblem({ ...bar, serving: " " })).toContain("serving size");
  expect(shareProblem({ ...bar, per: { ...bar.per, calories: 0 } })).toContain("calories");
  expect(shareProblem(bar)).toBe("");
});

test("what is sent to Open Food Facts is per serving and leaves out empty figures", () => {
  expect(openFoodFactsFields({ ...bar, per: { ...bar.per, fat: 0 } })).toEqual({
    code: "012345678905",
    product_name: "Maple oat bar",
    brands: "Hudson Mills",
    serving_size: "45 g",
    nutrition_data_per: "serving",
    "nutriment_energy-kcal": "190",
    "nutriment_energy-kcal_unit": "kcal",
    nutriment_proteins: "5",
    nutriment_proteins_unit: "g",
    nutriment_carbohydrates: "27",
    nutriment_carbohydrates_unit: "g",
  });
});

test("a name search keeps products with a name and calories, scaled to their serving", () => {
  const foods = foodsFromSearch({
    hits: [
      { code: "0894700010137", product_name: "Greek Yogurt Nonfat Plain", brands: ["xx:Chobani", "xx:Other"], serving_size: "1 container (150 g)", serving_quantity: 150, nutriments: { "energy-kcal_100g": 60, proteins_100g: 10, carbohydrates_100g: 4 } },
      { code: "20047559", product_name: "Yogurt Greek Style", brands: null, nutriments: { "energy-kcal_100g": 121, fat_100g: 10 } },
      { code: "111", product_name: "No calories", nutriments: { fat_100g: 3 } },
      { code: "5201054017432", product_name: "", nutriments: { "energy-kcal_100g": 90 } },
    ],
  });
  expect(foods).toEqual([
    { barcode: "0894700010137", name: "Greek Yogurt Nonfat Plain", brand: "Chobani", basis: "serving", servingLabel: "1 container (150 g)", per: { calories: 90, protein: 15, carbs: 6, fat: 0 } },
    { barcode: "20047559", name: "Yogurt Greek Style", brand: "", basis: "100g", servingLabel: "", per: { calories: 121, protein: 0, carbs: 0, fat: 10 } },
  ]);
  expect(foodsFromSearch({ hits: "oops" })).toEqual([]);
});

const yogurt = { basis: "serving" as const, servingLabel: "1 container (170 g)", per: { calories: 100, protein: 17, carbs: 6, fat: 0 } };

test("a serving's weight is read from its label", () => {
  expect(servingGrams("1 container (170 g)")).toBe(170);
  expect(servingGrams("30g")).toBe(30);
  expect(servingGrams("2 oz")).toBe(56.7);
  expect(servingGrams("1 slice")).toBe(0);
});

test("a weight is offered only when the serving's weight is known", () => {
  expect(measuresFor(yogurt)).toEqual(["serving", "g", "oz"]);
  expect(measuresFor({ basis: "serving", servingLabel: "1 slice" })).toEqual(["serving"]);
  expect(measuresFor({ basis: "100g", servingLabel: "" })).toEqual(["g", "oz"]);
});

test("nutrition follows the amount in servings, grams or ounces", () => {
  expect(portionBy(yogurt, 2, "serving").calories).toBe(200);
  expect(portionBy(yogurt, 85, "g")).toEqual({ calories: 50, protein: 8.5, carbs: 3, fat: 0 });
  expect(portionBy(yogurt, 6, "oz").calories).toBe(100);
  expect(portionBy({ basis: "100g", servingLabel: "", per: yogurt.per }, 50, "g").calories).toBe(50);
});

test("switching the measure keeps the same amount of food", () => {
  expect(convertAmount(yogurt, 1, "serving", "g")).toBe(170);
  expect(convertAmount(yogurt, 170, "g", "oz")).toBe(6);
  expect(convertAmount(yogurt, 85, "g", "serving")).toBe(0.5);
});

test("another item for a logged meal starts on that meal and day", () => {
  const now = new Date(2027, 0, 1, 19);
  const logged = new Date(2026, 11, 30, 8).toISOString();
  expect(mealStart("breakfast", logged, now)).toEqual({ slot: "breakfast", date: new Date(logged) });
  expect(mealStart(undefined, undefined, now)).toEqual({ slot: "dinner", date: now });
  expect(mealStart("brunch", "not a date", now)).toEqual({ slot: "dinner", date: now });
});
