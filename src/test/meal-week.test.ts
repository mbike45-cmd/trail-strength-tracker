import { expect, test } from "vitest";

import { capOptions, OPTIONS_PER_MEAL } from "@/lib/api-schemas/meal-week";

const idea = (name: string) => ({ name, portion: "", calories: 400, protein: 35, carbs: 30, fat: 12 });

test("a suggested meal comes with two options", () => {
  expect(OPTIONS_PER_MEAL).toBe(2);
});

test("extra options from the model are dropped, fewer are kept as they are", () => {
  const week = {
    overview: "",
    days: [
      {
        day: "Monday",
        meals: [
          { slot: "breakfast", options: [idea("Eggs"), idea("Yogurt"), idea("Oats")] },
          { slot: "snack", options: [idea("Cottage cheese")] },
        ],
      },
    ],
  };
  const capped = capOptions(week, OPTIONS_PER_MEAL);
  expect(capped.days[0]?.meals[0]?.options.map((o) => o.name)).toEqual(["Eggs", "Yogurt"]);
  expect(capped.days[0]?.meals[1]?.options.map((o) => o.name)).toEqual(["Cottage cheese"]);
});
