import { describe, expect, test } from "bun:test";

import { daysAtGoal, formatSteps, lastDayStarts, mergeSteps, stepDayKey, stepsLeft, stepsToday, stepWeek } from "./steps";

const now = new Date(2026, 11, 14, 21, 6);

describe("steps", () => {
  test("days are local calendar days, today last", () => {
    const days = lastDayStarts(now, 7);
    expect(days).toHaveLength(7);
    expect(stepDayKey(days[0]!)).toBe("2026-12-08");
    expect(stepDayKey(days[6]!)).toBe("2026-12-14");
    expect(days[6]!.getHours()).toBe(0);
  });

  test("a week fills days with no reading with 0", () => {
    const week = stepWeek({ "2026-12-14": 6240, "2026-12-12": 9100 }, now);
    expect(week.map((d) => d.steps)).toEqual([0, 0, 0, 0, 9100, 0, 6240]);
    expect(week[6]!.today).toBe(true);
    expect(stepsToday({ "2026-12-14": 6240 }, now)).toBe(6240);
    expect(stepsToday({}, now)).toBe(0);
  });

  test("the goal counts down and never goes below zero", () => {
    expect(stepsLeft(6240, 8000)).toBe(1760);
    expect(stepsLeft(8000, 8000)).toBe(0);
    expect(stepsLeft(9500, 8000)).toBe(0);
    expect(daysAtGoal(stepWeek({ "2026-12-14": 8000, "2026-12-12": 9100, "2026-12-11": 7999 }, now), 8000)).toBe(2);
  });

  test("a new reading replaces the day's old one and old days are dropped", () => {
    const merged = mergeSteps({ "2026-12-14": 3000, "2026-12-13": 7000, "2026-10-01": 5000 }, { "2026-12-14": 6240.4 }, now);
    expect(merged).toEqual({ "2026-12-14": 6240, "2026-12-13": 7000 });
  });

  test("numbers read with thousands separators", () => {
    expect(formatSteps(6240)).toBe("6,240");
  });
});
