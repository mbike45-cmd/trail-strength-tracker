import { expect, test } from "bun:test";

import {
  approveAllSteps,
  approveIngredients,
  approveStep,
  askProblem,
  cleanSteps,
  DEFAULT_ASK,
  finishRecipe,
  formatMinutes,
  mealFromRecipe,
  needSummary,
  reopenIngredients,
  slotForHour,
  stageOf,
  startDraft,
  toBase,
  toggleNeed,
  withBase,
  withSteps,
} from "./recipes";

const raw = { name: " Beef stew ", summary: "Rich.", note: "", servings: 4, minutes: 130.4, calories: 520.2, protein: 45, carbs: 18, fat: 28, ingredients: ["600 g beef chuck", " ", "2 carrots"] };
const ask = { ...DEFAULT_ASK, question: "  a good recipe for beef stew ", needs: ["low-carb"], servings: 4 };
const base = toBase(raw, 4)!;

test("a recipe needs a question before it can start", () => {
  expect(askProblem(DEFAULT_ASK)).not.toBe("");
  expect(askProblem(ask)).toBe("");
});

test("dietary needs combine and are listed in the app's order", () => {
  const needs = toggleNeed(toggleNeed([], "vegan"), "low-carb");
  expect(needSummary(needs)).toBe("Low carb, Vegan");
  expect(toggleNeed(needs, "vegan")).toEqual(["low-carb"]);
});

test("an answer without a dish name or ingredients is refused", () => {
  expect(base.name).toBe("Beef stew");
  expect(base.ingredients).toEqual(["600 g beef chuck", "2 carrots"]);
  expect(base.minutes).toBe(130);
  expect(toBase({ ...raw, name: " " }, 4)).toBeNull();
  expect(toBase({ ...raw, ingredients: [] }, 4)).toBeNull();
});

test("step numbers the model added are removed", () => {
  expect(cleanSteps(["1. Brown the beef.", "Step 2: Add stock.", "", "Simmer 90 minutes."])).toEqual(["Brown the beef.", "Add stock.", "Simmer 90 minutes."]);
});

test("the build moves forward only on approval: ingredients first, then each step", () => {
  let d = startDraft(ask, "r1");
  expect(d.question).toBe("a good recipe for beef stew");
  expect(stageOf(d)).toBe("dish");
  d = withBase(d, base);
  expect(stageOf(d)).toBe("ingredients");
  expect(finishRecipe(d, new Date())).toBeNull();
  d = approveIngredients(d);
  expect(stageOf(d)).toBe("writing");
  d = withSteps(d, ["Brown.", "Simmer.", "Serve."], 120);
  expect(stageOf(d)).toBe("steps");
  expect(d.base?.minutes).toBe(120);
  d = approveStep(d);
  expect(d.approved).toBe(1);
  expect(finishRecipe(d, new Date())).toBeNull();
  d = approveStep(approveStep(approveStep(d)));
  expect(d.approved).toBe(3);
  expect(stageOf(d)).toBe("done");
  const saved = finishRecipe(d, new Date("2027-01-01T12:00:00Z"));
  expect(saved?.steps).toEqual(["Brown.", "Simmer.", "Serve."]);
  expect(saved?.needs).toEqual(["low-carb"]);
});

test("a change to the steps never touches the ones already approved", () => {
  let d = withSteps(approveIngredients(withBase(startDraft(ask, "r1"), base)), ["Brown.", "Simmer.", "Serve."], 0);
  d = approveStep(d);
  d = withSteps(d, ["Roast in the oven.", "Rest.", "Serve."], 0);
  expect(d.steps).toEqual(["Brown.", "Roast in the oven.", "Rest.", "Serve."]);
  expect(d.approved).toBe(1);
  expect(d.base?.minutes).toBe(130);
  expect(stageOf(approveAllSteps(d))).toBe("done");
});

test("changing the ingredients drops their approval and the steps written for them", () => {
  const d = approveStep(withSteps(approveIngredients(withBase(startDraft(ask, "r1"), base)), ["Brown.", "Serve."], 0));
  for (const next of [reopenIngredients(d), withBase(d, base)]) {
    expect(next.ingredientsApproved).toBe(false);
    expect(next.steps).toEqual([]);
    expect(next.approved).toBe(0);
  }
});

test("times read the way people say them", () => {
  expect(formatMinutes(45)).toBe("45 min");
  expect(formatMinutes(120)).toBe("2 h");
  expect(formatMinutes(130)).toBe("2 h 10 min");
  expect(formatMinutes(0)).toBe("");
});

test("a logged serving takes the recipe's per-serving figures and the meal of that hour", () => {
  expect([slotForHour(8), slotForHour(13), slotForHour(19), slotForHour(23)]).toEqual(["breakfast", "lunch", "dinner", "snack"]);
  const d = approveAllSteps(withSteps(approveIngredients(withBase(startDraft(ask, "r1"), base)), ["Cook."], 0));
  const meal = mealFromRecipe(finishRecipe(d, new Date())!, new Date(2027, 0, 1, 19), "m1");
  expect(meal).toMatchObject({ slot: "dinner", name: "Beef stew", calories: 520, protein: 45, carbs: 18, fat: 28 });
});
