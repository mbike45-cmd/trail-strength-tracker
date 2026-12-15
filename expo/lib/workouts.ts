// Pure workout logic: no react-native imports, so `bun test` can run it.

export type Units = "imperial" | "metric";
export type WorkoutType = "hike" | "weights" | "treadmill" | "stairs";
export type Difficulty = "easy" | "moderate" | "hard";

// Everything is stored in miles, feet and pounds; `Units` only changes what is shown and typed.
type Base = { id: string; date: string; minutes: number; notes: string; sample?: boolean };
export type WeightSet = { reps: number; lb: number };
export type Exercise = { name: string; sets: WeightSet[] };

export type Hike = Base & { type: "hike"; trail: string; location: string; miles: number; gainFeet: number; difficulty: Difficulty };
export type Weights = Base & { type: "weights"; name: string; exercises: Exercise[] };
export type Treadmill = Base & { type: "treadmill"; miles: number; inclinePct: number; calories: number };
export type Stairs = Base & { type: "stairs"; level: number; floors: number; steps: number; calories: number };
export type Workout = Hike | Weights | Treadmill | Stairs;

export const TYPE_LABEL: Record<WorkoutType, string> = {
  hike: "Hike",
  weights: "Weights",
  treadmill: "Treadmill",
  stairs: "Stair climber",
};

const KM_PER_MILE = 1.609344;
const KG_PER_LB = 0.45359237;
const M_PER_FOOT = 0.3048;

export const unitNames = (u: Units) =>
  u === "imperial"
    ? { distance: "mi", weight: "lb", height: "ft", speed: "mph" }
    : { distance: "km", weight: "kg", height: "m", speed: "km/h" };

export const fromMiles = (mi: number, u: Units) => (u === "imperial" ? mi : mi * KM_PER_MILE);
export const toMiles = (v: number, u: Units) => (u === "imperial" ? v : v / KM_PER_MILE);
export const fromLb = (lb: number, u: Units) => (u === "imperial" ? lb : lb * KG_PER_LB);
export const toLb = (v: number, u: Units) => (u === "imperial" ? v : v / KG_PER_LB);
export const fromFeet = (ft: number, u: Units) => (u === "imperial" ? ft : ft * M_PER_FOOT);
export const toFeet = (v: number, u: Units) => (u === "imperial" ? v : v / M_PER_FOOT);

/** Reads a number the way people type it: "6,2", "1,250", "135 lb", " 4.5mi". Empty or unreadable is 0. */
export function parseNumber(text: string): number {
  let t = text.trim().replace(/\s/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?/.test(t)) t = t.replace(/,/g, "");
  else t = t.replace(",", ".");
  const m = /^-?\d*\.?\d+/.exec(t);
  const n = m ? Number(m[0]) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Minutes from "45", "2:10", "1:05:30", "2h 10m", "1.5h" or "90 min". */
export function parseDuration(text: string): number {
  const t = text.trim().toLowerCase();
  if (!t) return 0;
  if (t.includes(":")) {
    const p = t.split(":").map((x) => parseNumber(x));
    if (p.length >= 3) return Math.round(p[0] * 60 + p[1] + p[2] / 60);
    return Math.round(p[0] * 60 + (p[1] ?? 0));
  }
  const h = /(\d+[.,]?\d*)\s*h/.exec(t);
  const m = /(\d+[.,]?\d*)\s*m/.exec(t);
  if (h || m) return Math.round((h ? parseNumber(h[1]) * 60 : 0) + (m ? parseNumber(m[1]) : 0));
  return Math.round(parseNumber(t));
}

export function formatDuration(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m}m`;
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
}

/** Up to `digits` decimals, without trailing zeros, with thousands separators. */
export function formatNumber(n: number, digits = 1): string {
  const f = 10 ** digits;
  return (Math.round(n * f) / f).toLocaleString("en-US", { maximumFractionDigits: digits });
}

/** Total weight moved: reps × weight, summed over every set. */
export function totalVolume(exercises: Exercise[]): number {
  return exercises.reduce((sum, e) => sum + e.sets.reduce((s, x) => s + x.reps * x.lb, 0), 0);
}

/** Average speed in miles per hour; 0 when either part is missing. */
export function speedMph(miles: number, minutes: number): number {
  return miles > 0 && minutes > 0 ? miles / (minutes / 60) : 0;
}

/** Monday 00:00 of the week `d` falls in. */
export function weekStart(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

export type WeekSummary = {
  daysActive: number;
  count: number;
  minutes: number;
  miles: number;
  volumeLb: number;
  /** Minutes per day, Monday first. */
  perDay: number[];
};

/** This week's totals from the person's own workouts; examples never count. */
export function weekSummary(workouts: Workout[], now: Date): WeekSummary {
  const start = weekStart(now).getTime();
  const end = start + 7 * 86400000;
  const perDay = [0, 0, 0, 0, 0, 0, 0];
  const active = [false, false, false, false, false, false, false];
  const out: WeekSummary = { daysActive: 0, count: 0, minutes: 0, miles: 0, volumeLb: 0, perDay };
  for (const w of workouts) {
    if (w.sample) continue;
    const d = new Date(w.date);
    const t = d.getTime();
    if (t < start || t >= end) continue;
    const day = (d.getDay() + 6) % 7;
    active[day] = true;
    perDay[day] += w.minutes;
    out.count += 1;
    out.minutes += w.minutes;
    if (w.type === "hike" || w.type === "treadmill") out.miles += w.miles;
    if (w.type === "weights") out.volumeLb += totalVolume(w.exercises);
  }
  out.daysActive = active.filter(Boolean).length;
  return out;
}

export type CurlKind = "dumbbell" | "bar";
/** Curls are logged under one name per kind of weight, so each keeps its own history. */
export const CURL_NAME: Record<CurlKind, string> = { dumbbell: "Dumbbell curls", bar: "Curl bar curls" };
export const CURL_KINDS: { label: string; value: CurlKind }[] = [
  { label: "Dumbbell", value: "dumbbell" },
  { label: "Curl bar", value: "bar" },
];

/** Which kind of curl an exercise name is, or undefined when it is not one of the two. */
export function curlKind(name: string): CurlKind | undefined {
  const key = name.trim().toLowerCase();
  return CURL_KINDS.find((k) => CURL_NAME[k.value].toLowerCase() === key)?.value;
}

/** Exercise names from past sessions, most used first. */
export function exerciseNames(workouts: Workout[]): string[] {
  const counts = new Map<string, number>();
  for (const w of workouts) {
    if (w.type !== "weights") continue;
    for (const e of w.exercises) if (e.name) counts.set(e.name, (counts.get(e.name) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

/** The sets logged the last time this exercise was done, to start from. */
export function lastSetsFor(workouts: Workout[], name: string): WeightSet[] | undefined {
  const key = name.trim().toLowerCase();
  const sessions = workouts
    .filter((w): w is Weights => w.type === "weights")
    .sort((a, b) => b.date.localeCompare(a.date));
  for (const s of sessions) {
    const e = s.exercises.find((x) => x.name.trim().toLowerCase() === key);
    if (e && e.sets.length) return e.sets.map((x) => ({ ...x }));
  }
  return undefined;
}

export function workoutTitle(w: Workout): string {
  if (w.type === "hike") return w.trail || "Hike";
  if (w.type === "weights") return w.name || "Weights";
  return TYPE_LABEL[w.type];
}

/** One line under the title: the two or three figures that say what was done. */
export function workoutSummary(w: Workout, u: Units): string {
  const n = unitNames(u);
  const parts: string[] = [];
  if (w.type === "hike") {
    if (w.miles) parts.push(`${formatNumber(fromMiles(w.miles, u))} ${n.distance}`);
    if (w.minutes) parts.push(formatDuration(w.minutes));
    if (w.location) parts.push(w.location);
  } else if (w.type === "weights") {
    const count = w.exercises.length;
    parts.push(`${count} ${count === 1 ? "exercise" : "exercises"}`);
    const v = totalVolume(w.exercises);
    if (v) parts.push(`${formatNumber(fromLb(v, u), 0)} ${n.weight}`);
    if (w.minutes) parts.push(formatDuration(w.minutes));
  } else if (w.type === "treadmill") {
    if (w.miles) parts.push(`${formatNumber(fromMiles(w.miles, u))} ${n.distance}`);
    if (w.minutes) parts.push(formatDuration(w.minutes));
    if (w.inclinePct) parts.push(`${formatNumber(w.inclinePct)}% incline`);
  } else {
    if (w.minutes) parts.push(formatDuration(w.minutes));
    if (w.floors) parts.push(`${formatNumber(w.floors, 0)} floors`);
    if (w.level) parts.push(`level ${formatNumber(w.level, 0)}`);
  }
  return parts.join(" · ");
}

/** "Today", "Yesterday", a weekday within the last week, otherwise "Dec 3". */
export function dayLabel(date: Date, now: Date): string {
  const a = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((b - a) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return date.toLocaleDateString("en-US", { weekday: "long" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: date.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}

export type TrendWeek = { start: Date; daysActive: number; minutes: number; count: number };

/** The last `weeks` weeks, oldest first, ending with the week `now` falls in. Examples never count. */
export function weeklyTrend(workouts: Workout[], now: Date, weeks = 8): TrendWeek[] {
  const out: TrendWeek[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = weekStart(now);
    start.setDate(start.getDate() - i * 7);
    const s = weekSummary(workouts, start);
    out.push({ start, daysActive: s.daysActive, minutes: s.minutes, count: s.count });
  }
  return out;
}

/**
 * Weeks in a row with at least `targetDays` active days, counted back from now.
 * The current week counts once it reaches the goal and does not break the run before it ends.
 */
export function goalStreak(workouts: Workout[], now: Date, targetDays: number): number {
  const trend = weeklyTrend(workouts, now, 52).reverse();
  let streak = (trend[0]?.daysActive ?? 0) >= targetDays ? 1 : 0;
  for (const week of trend.slice(1)) {
    if (week.daysActive < targetDays) break;
    streak += 1;
  }
  return streak;
}

/** How many days back the home screen's Recent list reaches, today included, until the person picks their own. */
export const RECENT_DAYS = 5;
export const MIN_RECENT_DAYS = 1;
export const MAX_RECENT_DAYS = 30;

/** The person's chosen Recent window as a whole number of days within the allowed range. */
export function recentDaysOf(days: unknown): number {
  if (typeof days !== "number" || !Number.isFinite(days)) return RECENT_DAYS;
  return Math.min(MAX_RECENT_DAYS, Math.max(MIN_RECENT_DAYS, Math.round(days)));
}

/** "today" for one day, otherwise "the last 5 days". */
export function recentWindowLabel(days: number): string {
  return days === 1 ? "today" : `the last ${days} days`;
}

/**
 * The person's own workouts, newest first: those from the last `days` days (today included) and the older ones,
 * which are kept in the archive. Examples are left out.
 */
export function splitRecent(workouts: Workout[], now: Date, days = RECENT_DAYS): { recent: Workout[]; archived: Workout[] } {
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).getTime();
  const mine = workouts.filter((w) => !w.sample).sort((a, b) => b.date.localeCompare(a.date));
  return {
    recent: mine.filter((w) => new Date(w.date).getTime() >= cutoff),
    archived: mine.filter((w) => new Date(w.date).getTime() < cutoff),
  };
}

export type WorkoutMonth = { key: string; title: string; workouts: Workout[] };

/** Workouts grouped by calendar month, keeping the order they come in. */
export function byMonth(workouts: Workout[]): WorkoutMonth[] {
  const out: WorkoutMonth[] = [];
  for (const w of workouts) {
    const d = new Date(w.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const last = out[out.length - 1];
    if (last?.key === key) last.workouts.push(w);
    else out.push({ key, title: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }), workouts: [w] });
  }
  return out;
}
