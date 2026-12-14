import { expect, test } from "bun:test";

import { chooseOption, chosenIdea, dayPlanTotals, DEFAULT_PREFS, mealFromIdea, prefsProblem, toggleFood, toMealPlan, toRecipe, weekdayName, withRecipe, ideaAt, styleSummary, stylesOf, toggleStyle } from "./meal-plan";

const idea = (name: string, calories: number, protein: number) => ({ name, portion: "1 plate", calories, protein, carbs: 20, fat: 5 });
const week = {
  overview: "A week.",
  days: [
    {
      day: "Monday",
      meals: [
        { slot: "breakfast", options: [idea("Egg scramble", 320, 28), idea("Yogurt bowl", 300, 30)] },
        { slot: "lunch", options: [idea("Chicken salad", 450.4, 45), idea("Tuna wrap", 430, 40)] },
        { slot: "dinner", options: [] },
      ],
    },
    { day: "Tuesday", meals: [{ slot: "breakfast", options: [idea("Oats", 350, 25)] }] },
  ],
};

test("a new week starts with the first option of every meal picked and drops meals with nothing to pick", () => {
  const plan = toMealPlan(week, 1800, "2026-12-13T06:00:00.000Z");
  expect(plan.calories).toBe(1800);
  expect(plan.days[0].meals.map((m) => [m.slot, m.chosen])).toEqual([["breakfast", 0], ["lunch", 0]]);
  expect(plan.days[0].meals[1].options[0].calories).toBe(450);
});

test("picking another option changes only that meal, and the day's totals follow the picks", () => {
  const plan = toMealPlan(week, 1800, "now");
  expect(dayPlanTotals(plan.days[0])).toEqual({ calories: 770, protein: 73, carbs: 40, fat: 10 });
  const next = chooseOption(plan, "Monday", "lunch", 1);
  expect(chosenIdea(next.days[0].meals[1])?.name).toBe("Tuna wrap");
  expect(next.days[0].meals[0].chosen).toBe(0);
  expect(next.days[1]).toBe(plan.days[1]);
  expect(dayPlanTotals(next.days[0])).toEqual({ calories: 750, protein: 68, carbs: 40, fat: 10 });
});

test("a pick that is not one of the meal's options is ignored", () => {
  const plan = toMealPlan(week, 1800, "now");
  expect(chooseOption(plan, "Monday", "lunch", 5).days[0].meals[1].chosen).toBe(0);
});

test("a week needs at least three foods to build from", () => {
  expect(prefsProblem({ ...DEFAULT_PREFS, foods: ["Chicken", "Eggs"] })).toBe("Pick at least 3 foods you like.");
  expect(prefsProblem({ ...DEFAULT_PREFS, foods: ["Chicken", "Eggs", "Rice"] })).toBe("");
});

test("tapping a food ticks it, tapping again unticks it", () => {
  expect(toggleFood(["Chicken"], "Eggs")).toEqual(["Chicken", "Eggs"]);
  expect(toggleFood(["Chicken", "Eggs"], "Chicken")).toEqual(["Eggs"]);
});

test("a suggested meal is logged with its own figures, and an unknown slot becomes a snack", () => {
  const at = new Date(2026, 11, 13, 8);
  expect(mealFromIdea(idea("Egg scramble", 320, 28), "breakfast", at, "x")).toEqual({ id: "x", date: at.toISOString(), slot: "breakfast", name: "Egg scramble", calories: 320, protein: 28, carbs: 20, fat: 5 });
  expect(mealFromIdea(idea("Shake", 150, 25), "brunch", at, "y").slot).toBe("snack");
});

test("the plan's day for a date is its weekday", () => {
  expect(weekdayName(new Date(2026, 11, 13))).toBe("Sunday");
  expect(weekdayName(new Date(2026, 11, 14))).toBe("Monday");
});

test("a recipe is kept on the one option it was written for, and the picks stay", () => {
  const plan = chooseOption(toMealPlan(week, 1800, "now"), "Monday", "lunch", 1);
  const recipe = { minutes: 15, ingredients: ["1 tortilla", "1 can tuna"], steps: ["Mix.", "Wrap."] };
  const next = withRecipe(plan, "Monday", "lunch", 1, recipe);
  expect(ideaAt(next, "Monday", "lunch", 1)?.recipe).toEqual(recipe);
  expect(ideaAt(next, "Monday", "lunch", 0)?.recipe).toBeUndefined();
  expect(next.days[0].meals[1].chosen).toBe(1);
  expect(ideaAt(next, "Friday", "lunch", 0)).toBeUndefined();
});

test("a recipe is cleaned before it is kept: blank lines and step numbers go, and an empty one is refused", () => {
  expect(toRecipe({ minutes: 19.6, ingredients: [" 150 g chicken ", ""], steps: ["1. Heat the pan.", "Step 2: Cook 6 minutes.", " "] })).toEqual({
    minutes: 20,
    ingredients: ["150 g chicken"],
    steps: ["Heat the pan.", "Cook 6 minutes."],
  });
  expect(toRecipe({ minutes: 10, ingredients: ["Eggs"], steps: [] })).toBeNull();
});

test("eating styles can be combined, and a week with none ticked is high protein", () => {
  expect(stylesOf({})).toEqual(["high-protein"]);
  const both = toggleStyle(toggleStyle(["high-protein"], "vegetarian"), "low-carb");
  expect(stylesOf({ styles: both })).toEqual(["high-protein", "low-carb", "vegetarian"]);
  expect(toggleStyle(both, "high-protein")).toEqual(["vegetarian", "low-carb"]);
  expect(stylesOf({ styles: [] })).toEqual([]);
  expect(styleSummary(["low-carb", "vegetarian"])).toBe("Watching carbs · Mainly vegetarian");
  expect(styleSummary([])).toBe("High protein");
  expect(styleSummary(undefined)).toBe("High protein");
  expect(toMealPlan(week, 1800, "now", ["low-carb"]).styles).toEqual(["low-carb"]);
});
