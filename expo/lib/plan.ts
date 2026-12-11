// Pure logic for the suggested training week: no react-native imports, so `bun test` can run it.
import { formatDuration, formatNumber, fromFeet, fromLb, fromMiles, unitNames, type Units, type Workout, type WorkoutType } from "./workouts";

export type PlanStep = { name: string; detail: string };
/** `steps` is missing on weeks saved before the plan named specific workouts. */
export type PlanDay = { day: string; activity: string; title: string; details: string; minutes: number; steps?: PlanStep[] };
export type Plan = { overview: string; days: PlanDay[]; goal: string; createdAt: string };

export type SharedWorkout = { date: string; kind: WorkoutType; summary: string };

export const HISTORY_DAYS = 28;
export const HISTORY_MAX = 40;

const two = (n: number) => String(n).padStart(2, "0");

/** One workout as a short line of facts in the person's units; notes stay on the phone. */
function describe(w: Workout, u: Units): string {
  const n = unitNames(u);
  const parts: string[] = [];
  if (w.minutes) parts.push(formatDuration(w.minutes));
  if (w.type === "hike") {
    if (w.miles) parts.push(`${formatNumber(fromMiles(w.miles, u))} ${n.distance}`);
    if (w.gainFeet) parts.push(`${formatNumber(fromFeet(w.gainFeet, u), 0)} ${n.height} gain`);
    parts.push(w.difficulty);
  } else if (w.type === "treadmill") {
    if (w.miles) parts.push(`${formatNumber(fromMiles(w.miles, u))} ${n.distance}`);
    if (w.inclinePct) parts.push(`${formatNumber(w.inclinePct)}% incline`);
  } else if (w.type === "stairs") {
    if (w.floors) parts.push(`${formatNumber(w.floors, 0)} floors`);
    if (w.level) parts.push(`level ${formatNumber(w.level, 0)}`);
  } else {
    for (const e of w.exercises.slice(0, 8)) {
      const top = e.sets.reduce((best, s) => (s.lb > best.lb ? s : best), e.sets[0] ?? { reps: 0, lb: 0 });
      parts.push(`${e.name} ${e.sets.length}×${top.reps}${top.lb ? ` @ ${formatNumber(fromLb(top.lb, u), 0)} ${n.weight}` : ""}`);
    }
  }
  return parts.join(", ").slice(0, 400);
}

/**
 * What is shared to plan a week: the person's own workouts from the last four weeks, newest first, at most 40.
 * Examples are never shared.
 */
export function historyForPlan(workouts: Workout[], units: Units, now: Date): SharedWorkout[] {
  const from = now.getTime() - HISTORY_DAYS * 86400000;
  return workouts
    .filter((w) => !w.sample && new Date(w.date).getTime() >= from && new Date(w.date).getTime() <= now.getTime())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, HISTORY_MAX)
    .map((w) => {
      const d = new Date(w.date);
      return { date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, kind: w.type, summary: describe(w, units) };
    });
}

export const PLAN_ACTIVITIES = ["hike", "weights", "treadmill", "stairs", "rest"] as const;
const ACTIVITY_TITLE: Record<string, string> = { hike: "Hike", weights: "Weights", treadmill: "Treadmill", stairs: "Stair climber", rest: "Rest day" };

/**
 * The plan with one day replaced by the person's edit. A rest day keeps no time and no steps,
 * empty steps are dropped, and a day left without a title is named after its activity.
 */
export function editPlanDay(plan: Plan, day: string, edit: Omit<PlanDay, "day">): Plan {
  const rest = edit.activity === "rest";
  const steps = rest
    ? []
    : (edit.steps ?? [])
        .map((s) => ({ name: s.name.trim(), detail: s.detail.trim() }))
        .filter((s) => s.name || s.detail);
  const next: PlanDay = {
    day,
    activity: edit.activity,
    title: edit.title.trim() || (ACTIVITY_TITLE[edit.activity] ?? "Workout"),
    details: edit.details.trim(),
    minutes: rest ? 0 : Math.max(0, Math.round(edit.minutes) || 0),
    steps,
  };
  return { ...plan, days: plan.days.map((d) => (d.day === day ? next : d)) };
}
