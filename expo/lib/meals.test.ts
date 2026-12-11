import { expect, test } from "bun:test";

import { cleanBarcode, dayTotals, foodFromOpenFoodFacts, mealsByDay, portion, slotForHour, type Meal } from "./meals";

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
