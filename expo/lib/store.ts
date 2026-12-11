import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { Plan } from "./plan";
import type { Units, Workout, WorkoutType } from "./workouts";

const KEY = "cairn.v1";

export type State = {
  loaded: boolean;
  workouts: Workout[];
  units: Units;
  lastType: WorkoutType;
  goal: string;
  daysPerWeek: number;
  /** The last suggested week, kept so it is there when the person comes back. */
  plan: Plan | null;
};

let state: State = { loaded: false, workouts: [], units: "imperial", lastType: "hike", goal: "", daysPerWeek: 4, plan: null };
const listeners = new Set<() => void>();

function set(next: Partial<State>, persist = true) {
  state = { ...state, ...next };
  for (const l of listeners) l();
  if (persist) {
    const { loaded: _loaded, ...saved } = state;
    AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }
}

const daysAgo = (n: number, hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

// Examples so the first launch shows what each kind of entry looks like; they never count in totals.
function examples(): Workout[] {
  return [
    { id: "ex-hike", sample: true, type: "hike", date: daysAgo(2, 9), minutes: 135, notes: "Windy at the top. Bring gloves next time.", trail: "Breakneck Ridge Loop", location: "Cold Spring, NY", miles: 3.2, gainFeet: 1250, difficulty: "hard" },
    {
      id: "ex-weights", sample: true, type: "weights", date: daysAgo(3, 18), minutes: 55, notes: "", name: "Push day",
      exercises: [
        { name: "Bench press", sets: [{ reps: 8, lb: 135 }, { reps: 8, lb: 135 }, { reps: 6, lb: 145 }] },
        { name: "Overhead press", sets: [{ reps: 8, lb: 85 }, { reps: 8, lb: 85 }, { reps: 7, lb: 85 }] },
        { name: "Triceps pushdown", sets: [{ reps: 12, lb: 50 }, { reps: 12, lb: 50 }] },
      ],
    },
    { id: "ex-treadmill", sample: true, type: "treadmill", date: daysAgo(4, 7), minutes: 30, notes: "", miles: 2.6, inclinePct: 2, calories: 290 },
    { id: "ex-stairs", sample: true, type: "stairs", date: daysAgo(5, 18), minutes: 20, notes: "", level: 7, floors: 62, steps: 1480, calories: 210 },
  ];
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) set({ ...(JSON.parse(raw) as Partial<State>), loaded: true }, false);
    else set({ workouts: examples(), loaded: true });
  })
  .catch(() => set({ workouts: examples(), loaded: true }, false));

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function saveWorkout(w: Workout) {
  const exists = state.workouts.some((x) => x.id === w.id);
  set({ workouts: exists ? state.workouts.map((x) => (x.id === w.id ? w : x)) : [w, ...state.workouts], lastType: w.type });
}

export function deleteWorkout(id: string): Workout | undefined {
  const found = state.workouts.find((w) => w.id === id);
  set({ workouts: state.workouts.filter((w) => w.id !== id) });
  return found;
}

export function restoreWorkouts(list: Workout[]) {
  set({ workouts: [...list, ...state.workouts] });
}

export function clearExamples(): Workout[] {
  const removed = state.workouts.filter((w) => w.sample);
  set({ workouts: state.workouts.filter((w) => !w.sample) });
  return removed;
}

export function setUnits(units: Units) {
  set({ units });
}

export const hasWorkout = (id: string) => state.workouts.some((w) => w.id === id);

/** Adds workouts read from the phone's health data, leaving out any already here. */
export function addImported(list: Workout[]) {
  const fresh = list.filter((w) => !hasWorkout(w.id));
  if (fresh.length) set({ workouts: [...fresh, ...state.workouts] });
}

export function setGoal(goal: string, daysPerWeek: number) {
  set({ goal, daysPerWeek });
}

export function setPlan(plan: Plan | null) {
  set({ plan });
}

/** The weekly target of active days: the goal tracker counts toward it and the AI week plans for it. */
export function setDaysPerWeek(daysPerWeek: number) {
  set({ daysPerWeek });
}
