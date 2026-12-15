/** Steps per day, keyed by the local date (YYYY-MM-DD). */
export type StepDays = Record<string, number>;

export const DEFAULT_STEP_GOAL = 8000;
export const MIN_STEP_GOAL = 1000;
export const MAX_STEP_GOAL = 30000;
export const STEP_GOAL_STEP = 500;
/** How many days of totals are kept on the phone. */
export const STEP_DAYS_KEPT = 30;

const pad = (n: number) => String(n).padStart(2, "0");

export const stepDayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Midnight at the start of each of the last `n` local days, oldest first, today last. */
export function lastDayStarts(now: Date, n: number): Date[] {
  return Array.from({ length: n }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i)));
}

export type StepDay = { date: Date; steps: number; today: boolean };

/** The last `n` days of steps, oldest first; a day with no reading counts as 0. */
export function stepWeek(days: StepDays, now: Date, n = 7): StepDay[] {
  return lastDayStarts(now, n).map((date, i) => ({ date, steps: days[stepDayKey(date)] ?? 0, today: i === n - 1 }));
}

export const stepsToday = (days: StepDays, now: Date) => days[stepDayKey(now)] ?? 0;

/** Steps still to walk today; 0 once the goal is reached. */
export const stepsLeft = (steps: number, goal: number) => Math.max(0, goal - steps);

/** How many of the given days reached the goal. */
export const daysAtGoal = (week: StepDay[], goal: number) => week.filter((d) => d.steps >= goal).length;

/** Fresh readings replace older ones for the same day; days older than `keep` are dropped. */
export function mergeSteps(old: StepDays, fresh: StepDays, now: Date, keep = STEP_DAYS_KEPT): StepDays {
  const oldest = stepDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (keep - 1)));
  const out: StepDays = {};
  for (const [key, steps] of Object.entries({ ...old, ...fresh })) {
    if (key >= oldest) out[key] = Math.max(0, Math.round(steps));
  }
  return out;
}

export const formatSteps = (n: number) => Math.round(n).toLocaleString("en-US");
