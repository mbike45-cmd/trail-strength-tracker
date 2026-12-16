import { expect, test } from "bun:test";

import { COMMON_EXERCISES, exerciseGuide } from "./exercises";
import { CURL_NAME } from "./workouts";

test("every listed exercise and both curls have an example", () => {
  for (const name of [...COMMON_EXERCISES, CURL_NAME.dumbbell, CURL_NAME.bar]) {
    const guide = exerciseGuide(name);
    expect(guide, name).toBeDefined();
    expect(guide!.steps.length, name).toBeGreaterThanOrEqual(3);
    expect(guide!.setup.length, name).toBeGreaterThan(0);
  }
});

test("the example is found however the name is typed, and not for a name of the person's own", () => {
  expect(exerciseGuide("  lat PULLDOWN ")).toBe(exerciseGuide("Lat pulldown"));
  expect(exerciseGuide("Kettlebell swing")).toBeUndefined();
  expect(exerciseGuide("")).toBeUndefined();
});
