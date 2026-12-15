import { describe, expect, test } from "bun:test";

import { CURL_NAME, curlKind, lastSetsFor, parseDuration, parseNumber, speedMph, totalVolume, weekSummary, type Workout } from "./workouts";

const base = { minutes: 60, notes: "" };

describe("typed input", () => {
  test("numbers as people type them", () => {
    expect(parseNumber("6,2")).toBe(6.2);
    expect(parseNumber("1,250")).toBe(1250);
    expect(parseNumber("135 lb")).toBe(135);
    expect(parseNumber("")).toBe(0);
  });
  test("durations become minutes", () => {
    expect(parseDuration("45")).toBe(45);
    expect(parseDuration("2:10")).toBe(130);
    expect(parseDuration("2h 10m")).toBe(130);
    expect(parseDuration("1.5h")).toBe(90);
  });
});

test("volume is reps × weight over every set", () => {
  expect(totalVolume([{ name: "Bench press", sets: [{ reps: 8, lb: 135 }, { reps: 6, lb: 145 }] }])).toBe(8 * 135 + 6 * 145);
});

test("average speed", () => {
  expect(speedMph(3, 30)).toBe(6);
  expect(speedMph(0, 30)).toBe(0);
});

test("week totals count each day once and leave examples out", () => {
  const now = new Date(2026, 11, 10, 12); // Thursday
  const at = (d: number) => new Date(2026, 11, d, 9).toISOString();
  const list: Workout[] = [
    { ...base, id: "a", type: "treadmill", date: at(7), miles: 2, inclinePct: 1, calories: 0 }, // Monday
    { ...base, id: "b", type: "stairs", date: at(7), level: 5, floors: 40, steps: 0, calories: 0 },
    { ...base, id: "c", type: "hike", date: at(9), trail: "", location: "", miles: 4, gainFeet: 900, difficulty: "moderate" },
    { ...base, id: "d", type: "hike", date: at(6), trail: "", location: "", miles: 9, gainFeet: 0, difficulty: "easy" }, // last week
    { ...base, id: "e", type: "hike", date: at(10), trail: "", location: "", miles: 5, gainFeet: 0, difficulty: "easy", sample: true },
  ];
  const s = weekSummary(list, now);
  expect(s.daysActive).toBe(2);
  expect(s.count).toBe(3);
  expect(s.miles).toBe(6);
  expect(s.perDay).toEqual([120, 0, 60, 0, 0, 0, 0]);
});

test("an exercise starts from its most recent sets", () => {
  const list: Workout[] = [
    { ...base, id: "a", type: "weights", date: "2026-12-01T10:00:00.000Z", name: "", exercises: [{ name: "Squat", sets: [{ reps: 5, lb: 185 }] }] },
    { ...base, id: "b", type: "weights", date: "2026-12-08T10:00:00.000Z", name: "", exercises: [{ name: "squat", sets: [{ reps: 5, lb: 195 }] }] },
  ];
  expect(lastSetsFor(list, "Squat")).toEqual([{ reps: 5, lb: 195 }]);
  expect(lastSetsFor(list, "Deadlift")).toBeUndefined();
});

import { fromHealthSession } from "./healthMap";

test("a hike from the phone's health data keeps its distance, climb and time", () => {
  const session = { id: "abc", title: "Morning hike", startTime: "2026-12-06T14:00:00.000Z", endTime: "2026-12-06T16:05:00.000Z", meters: 1609.344 * 4, gainMeters: 304.8, floors: 0, kcal: 700 };
  const w = fromHealthSession({ ...session, exerciseType: 37 });
  expect(w).toMatchObject({ id: "hc-abc", type: "hike", trail: "Morning hike", minutes: 125, gainFeet: 1000 });
  expect(w?.type === "hike" && w.miles).toBeCloseTo(4);
  expect(fromHealthSession({ ...session, exerciseType: 69 })?.type).toBe("stairs");
  expect(fromHealthSession({ ...session, exerciseType: 57 })?.type).toBe("treadmill");
  expect(fromHealthSession({ ...session, exerciseType: 81 })?.type).toBe("weights");
  expect(fromHealthSession({ ...session, exerciseType: 8 })).toBeUndefined();
});

import { historyForPlan } from "./plan";

test("the shared history is the person's own last four weeks, newest first, without examples or notes", () => {
  const now = new Date(2026, 11, 10, 12);
  const at = (d: number) => new Date(2026, 11, d, 9).toISOString();
  const list: Workout[] = [
    { id: "a", minutes: 60, notes: "private note", type: "hike", date: at(5), trail: "Ridge", location: "", miles: 4, gainFeet: 900, difficulty: "hard" },
    { id: "b", minutes: 50, notes: "", type: "weights", date: at(9), name: "", exercises: [{ name: "Squat", sets: [{ reps: 5, lb: 185 }, { reps: 5, lb: 195 }] }] },
    { id: "c", minutes: 30, notes: "", type: "treadmill", date: new Date(2026, 9, 1).toISOString(), miles: 2, inclinePct: 0, calories: 0 },
    { id: "d", minutes: 30, notes: "", type: "treadmill", date: at(8), miles: 2, inclinePct: 0, calories: 0, sample: true },
  ];
  const shared = historyForPlan(list, "imperial", now);
  expect(shared.map((s) => s.kind)).toEqual(["weights", "hike"]);
  expect(shared[0]).toEqual({ date: "2026-12-09", kind: "weights", summary: "50m, Squat 2×5 @ 195 lb" });
  expect(shared[1]?.summary).toBe("1h, 4 mi, 900 ft gain, hard");
  expect(JSON.stringify(shared)).not.toContain("private note");
});

import { goalStreak, weeklyTrend } from "./workouts";

describe("weekly trend and goal", () => {
  // Thursday 10 Dec 2026; that week starts Monday 7 Dec.
  const now = new Date(2026, 11, 10, 12);
  const on = (id: string, month: number, day: number, extra: Partial<Workout> = {}): Workout =>
    ({ id, minutes: 30, notes: "", type: "treadmill", date: new Date(2026, month, day, 9).toISOString(), miles: 2, inclinePct: 0, calories: 0, ...extra }) as Workout;
  const list = [
    on("a", 11, 7), on("b", 11, 8), // this week: 2 days
    on("c", 10, 30), on("d", 11, 1), on("e", 11, 1), on("f", 11, 3), // last week: 3 days, 4 workouts
    on("g", 10, 23), on("h", 10, 25), on("i", 10, 27), // two weeks ago: 3 days
    on("j", 10, 16), // three weeks ago: 1 day
    on("x", 11, 9, { sample: true }),
  ];

  test("each week counts its own active days and minutes, oldest first, without examples", () => {
    const trend = weeklyTrend(list, now, 4);
    expect(trend.map((w) => w.daysActive)).toEqual([1, 3, 3, 2]);
    expect(trend.map((w) => w.minutes)).toEqual([30, 90, 120, 60]);
    expect(trend[3]?.start.getDate()).toBe(7);
  });

  test("the streak counts weeks in a row that reached the goal; an unfinished week doesn't break it", () => {
    expect(goalStreak(list, now, 3)).toBe(2);
    expect(goalStreak(list, now, 2)).toBe(3);
    expect(goalStreak(list, now, 4)).toBe(0);
  });
});

import { editPlanDay, type Plan } from "./plan";

describe("editing the suggested week", () => {
  const plan: Plan = {
    overview: "", goal: "g", createdAt: "",
    days: [
      { day: "Monday", activity: "weights", title: "Upper body", details: "", minutes: 50, steps: [{ name: "Bench press", detail: "3 × 8" }] },
      { day: "Tuesday", activity: "rest", title: "Rest day", details: "", minutes: 0, steps: [] },
    ],
  };

  test("an edit changes only its day and drops empty steps", () => {
    const next = editPlanDay(plan, "Tuesday", {
      activity: "treadmill", title: " Easy run ", details: "", minutes: 25.4,
      steps: [{ name: " Warm-up ", detail: "5 min" }, { name: " ", detail: "" }],
    });
    expect(next.days[0]).toEqual(plan.days[0]!);
    expect(next.days[1]).toEqual({ day: "Tuesday", activity: "treadmill", title: "Easy run", details: "", minutes: 25, steps: [{ name: "Warm-up", detail: "5 min" }] });
  });

  test("turning a day into rest clears its time and steps", () => {
    const next = editPlanDay(plan, "Monday", { ...plan.days[0]!, activity: "rest", title: "" });
    expect(next.days[0]).toMatchObject({ activity: "rest", title: "Rest day", minutes: 0, steps: [] });
  });
});

test("curls are either dumbbell or curl bar, each under its own name", () => {
  expect(curlKind(CURL_NAME.dumbbell)).toBe("dumbbell");
  expect(curlKind(" curl bar curls ")).toBe("bar");
  expect(curlKind("Bench press")).toBeUndefined();
  const list: Workout[] = [{ id: "a", minutes: 30, notes: "", type: "weights", date: "2026-12-01T10:00:00.000Z", name: "", exercises: [{ name: CURL_NAME.dumbbell, sets: [{ reps: 10, lb: 25 }] }] }];
  expect(lastSetsFor(list, CURL_NAME.dumbbell)).toEqual([{ reps: 10, lb: 25 }]);
  expect(lastSetsFor(list, CURL_NAME.bar)).toBeUndefined();
});

import { byMonth, recentDaysOf, splitRecent } from "./workouts";

describe("recent and archive", () => {
  // Thursday 10 Dec 2026, midday: the last five days run from Sunday 6 Dec to today.
  const now = new Date(2026, 11, 10, 12);
  const on = (id: string, month: number, day: number, hour = 9, extra: Partial<Workout> = {}): Workout =>
    ({ id, minutes: 30, notes: "", type: "treadmill", date: new Date(2026, month, day, hour).toISOString(), miles: 2, inclinePct: 0, calories: 0, ...extra }) as Workout;
  const list = [
    on("old", 9, 20), on("today", 11, 10), on("edge-in", 11, 6, 0), on("edge-out", 11, 5, 23), on("nov", 10, 28),
    on("example", 11, 9, 9, { sample: true }),
  ];

  test("Recent holds only the last five days; everything older is archived, newest first, without examples", () => {
    const { recent, archived } = splitRecent(list, now);
    expect(recent.map((w) => w.id)).toEqual(["today", "edge-in"]);
    expect(archived.map((w) => w.id)).toEqual(["edge-out", "nov", "old"]);
  });

  test("the person's own number of days decides what stays in Recent", () => {
    expect(splitRecent(list, now, 1).recent.map((w) => w.id)).toEqual(["today"]);
    expect(splitRecent(list, now, 6).recent.map((w) => w.id)).toEqual(["today", "edge-in", "edge-out"]);
    expect(splitRecent(list, now, 30).archived.map((w) => w.id)).toEqual(["old"]);
  });

  test("the chosen days stay between 1 and 30, and fall back to 5 when nothing is saved", () => {
    expect(recentDaysOf(undefined)).toBe(5);
    expect(recentDaysOf(0)).toBe(1);
    expect(recentDaysOf(14)).toBe(14);
    expect(recentDaysOf(90)).toBe(30);
  });

  test("the archive is grouped by month", () => {
    const months = byMonth(splitRecent(list, now).archived);
    expect(months.map((m) => m.title)).toEqual(["December 2026", "November 2026", "October 2026"]);
    expect(months.map((m) => m.workouts.length)).toEqual([1, 1, 1]);
  });
});
