import type { Workout } from "./workouts";

/** One exercise session as the phone's health store reports it, with its totals over the session's time. */
export type HealthSession = {
  id: string;
  /** Health Connect's ExerciseType number. */
  exerciseType: number;
  title?: string;
  notes?: string;
  startTime: string;
  endTime: string;
  meters: number;
  gainMeters: number;
  floors: number;
  kcal: number;
};

const HIKING = 37;
const TREADMILL = 57;
const STAIRS = [68, 69];
const STRENGTH = [70, 81];
const METERS_PER_MILE = 1609.344;
const METERS_PER_FOOT = 0.3048;

/** The id an imported session is stored under, so importing twice never adds it twice. */
export const healthId = (sessionId: string) => `hc-${sessionId}`;

/** The workout a health session becomes, or undefined for activities this app does not track. */
export function fromHealthSession(s: HealthSession): Workout | undefined {
  const minutes = Math.max(0, Math.round((new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000));
  const base = { id: healthId(s.id), date: new Date(s.startTime).toISOString(), minutes, notes: s.notes ?? "" };
  const miles = s.meters / METERS_PER_MILE;
  if (s.exerciseType === HIKING) {
    return { ...base, type: "hike", trail: s.title ?? "", location: "", miles, gainFeet: s.gainMeters / METERS_PER_FOOT, difficulty: "moderate" };
  }
  if (s.exerciseType === TREADMILL) return { ...base, type: "treadmill", miles, inclinePct: 0, calories: Math.round(s.kcal) };
  if (STAIRS.includes(s.exerciseType)) {
    return { ...base, type: "stairs", level: 0, floors: Math.round(s.floors), steps: 0, calories: Math.round(s.kcal) };
  }
  if (STRENGTH.includes(s.exerciseType)) return { ...base, type: "weights", name: s.title ?? "", exercises: [] };
  return undefined;
}
