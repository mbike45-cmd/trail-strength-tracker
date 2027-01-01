import { expect, test } from "vitest";

import { RecipeDraftInput, splitNeeds } from "@/lib/api-schemas/recipe";

test("dietary needs combine, and one this server has no rule for is passed on instead of dropped", () => {
  expect(splitNeeds(["vegan", "low-carb", "keto"])).toEqual({ known: ["low-carb", "vegan"], other: ["keto"] });
  expect(splitNeeds(undefined)).toEqual({ known: [], other: [] });
});

test("a recipe request needs something to cook, and everything else is optional", () => {
  expect(RecipeDraftInput.safeParse({ question: "beef stew" }).success).toBe(true);
  expect(RecipeDraftInput.safeParse({ question: " " }).success).toBe(false);
});
