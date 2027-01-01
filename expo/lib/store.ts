import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { DEFAULT_PREFS, type MealPlan, type MealPrefs } from "./meal-plan";
import type { Meal, SavedFood } from "./meals";
import type { Plan } from "./plan";
import type { ProSource } from "./pro";
import { DEFAULT_ASK, type RecipeAsk, type RecipeDraft, type SavedRecipe } from "./recipes";
import { DEFAULT_STEP_GOAL, mergeSteps, type StepDays } from "./steps";
import type { Units, Workout, WorkoutType } from "./workouts";
import { walkthroughSeenOnLoad } from "./walkthrough";
import { RECENT_DAYS, recentDaysOf } from "./workouts";

const KEY = "cairn.v1";

export type State = {
  loaded: boolean;
  workouts: Workout[];
  meals: Meal[];
  /** Foods the person added themselves, to log again or find by barcode. */
  myFoods: SavedFood[];
  units: Units;
  lastType: WorkoutType;
  goal: string;
  daysPerWeek: number;
  /** The last suggested week, kept so it is there when the person comes back. */
  plan: Plan | null;
  /** The last suggested week of meals, with the options the person picked. */
  mealPlan: MealPlan | null;
  mealPrefs: MealPrefs;
  /** Daily step totals last read from the phone's health data, kept so they show before the next read. */
  steps: StepDays;
  stepGoal: number;
  /** How many days of workouts the home screen keeps under Recent before they move to the archive. */
  recentDays: number;
  /** Whether the first-time walkthrough has been shown on this phone. */
  walkthroughSeen: boolean;
  /** What the person last asked the recipe builder for, so the form starts from it. */
  recipeAsk: RecipeAsk;
  /** The recipe being built, kept so it is waiting where they left it. */
  recipeDraft: RecipeDraft | null;
  /** Recipes the person finished building. */
  recipes: SavedRecipe[];
  /** How this phone's Google account last proved it owns Cairn Pro; kept so Pro still works when the store can't be reached. */
  pro: ProSource | null;
  /** When the last training week was written on the free allowance. */
  freePlanAt: string | null;
};

let state: State = { loaded: false, workouts: [], meals: [], myFoods: [], units: "imperial", lastType: "hike", goal: "", daysPerWeek: 4, plan: null, mealPlan: null, mealPrefs: DEFAULT_PREFS, steps: {}, stepGoal: DEFAULT_STEP_GOAL, recentDays: RECENT_DAYS, walkthroughSeen: false, recipeAsk: DEFAULT_ASK, recipeDraft: null, recipes: [], pro: null, freePlanAt: null };
const listeners = new Set<() => void>();
let markLoaded: () => void = () => {};
const loadedOnce = new Promise<void>((resolve) => (markLoaded = resolve));

/** Resolves once what was saved on the phone has been read, so a late writer does not get overwritten by it. */
export const whenLoaded = () => loadedOnce;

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

function exampleMeals(): Meal[] {
  return [
    { id: "ex-breakfast", sample: true, slot: "breakfast", date: daysAgo(1, 8), name: "Oatmeal with banana and walnuts", calories: 380, protein: 11, carbs: 58, fat: 12 },
    { id: "ex-lunch", sample: true, slot: "lunch", date: daysAgo(1, 13), name: "Turkey and avocado sandwich", calories: 520, protein: 32, carbs: 46, fat: 22 },
    { id: "ex-snack", sample: true, slot: "snack", date: daysAgo(1, 16), name: "Trail mix", calories: 210, protein: 6, carbs: 18, fat: 14 },
  ];
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) {
      const saved = JSON.parse(raw) as Partial<State>;
      set({ ...saved, walkthroughSeen: walkthroughSeenOnLoad(saved), loaded: true }, false);
    }
    else set({ workouts: examples(), meals: exampleMeals(), loaded: true });
  })
  .catch(() => set({ workouts: examples(), meals: exampleMeals(), loaded: true }, false))
  .finally(() => markLoaded());

/** The store as it is right now, for code that finishes after a wait and must not act on what it saw before. */
export const getState = (): State => state;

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

export type Examples = { workouts: Workout[]; meals: Meal[] };

/** Removes every example entry, workouts and meals alike, and returns them so the action can be undone. */
export function clearExamples(): Examples {
  const removed = { workouts: state.workouts.filter((w) => w.sample), meals: state.meals.filter((m) => m.sample) };
  set({ workouts: state.workouts.filter((w) => !w.sample), meals: state.meals.filter((m) => !m.sample) });
  return removed;
}

export function restoreExamples(removed: Examples) {
  set({ workouts: [...removed.workouts, ...state.workouts], meals: [...removed.meals, ...state.meals] });
}

export function saveMeal(m: Meal) {
  const exists = state.meals.some((x) => x.id === m.id);
  set({ meals: exists ? state.meals.map((x) => (x.id === m.id ? m : x)) : [m, ...state.meals] });
}

export function deleteMeal(id: string): Meal | undefined {
  const found = state.meals.find((m) => m.id === id);
  set({ meals: state.meals.filter((m) => m.id !== id) });
  return found;
}

export function saveFood(f: SavedFood) {
  const exists = state.myFoods.some((x) => x.id === f.id);
  set({ myFoods: exists ? state.myFoods.map((x) => (x.id === f.id ? f : x)) : [f, ...state.myFoods] });
}

export function deleteFood(id: string): SavedFood | undefined {
  const found = state.myFoods.find((f) => f.id === id);
  set({ myFoods: state.myFoods.filter((f) => f.id !== id) });
  return found;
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

export function setMealPlan(mealPlan: MealPlan | null) {
  set({ mealPlan });
}

export function setMealPrefs(mealPrefs: MealPrefs) {
  set({ mealPrefs });
}

/** Keeps the daily step totals just read; a day's new total replaces its old one. */
export function saveSteps(fresh: StepDays, now: Date) {
  const steps = mergeSteps(state.steps, fresh, now);
  if (JSON.stringify(steps) !== JSON.stringify(state.steps)) set({ steps });
}

export function setStepGoal(stepGoal: number) {
  set({ stepGoal });
}

export function setRecentDays(days: number) {
  set({ recentDays: recentDaysOf(days) });
}

export function markWalkthroughSeen() {
  if (!state.walkthroughSeen) set({ walkthroughSeen: true });
}

export function setRecipeAsk(recipeAsk: RecipeAsk) {
  set({ recipeAsk });
}

export function setRecipeDraft(recipeDraft: RecipeDraft | null) {
  set({ recipeDraft });
}

export function saveRecipe(recipe: SavedRecipe) {
  set({ recipes: [recipe, ...state.recipes.filter((r) => r.id !== recipe.id)] });
}

export function deleteRecipe(id: string): SavedRecipe | undefined {
  const found = state.recipes.find((r) => r.id === id);
  set({ recipes: state.recipes.filter((r) => r.id !== id) });
  return found;
}

export function setPro(pro: ProSource | null) {
  if (pro !== state.pro) set({ pro });
}

export function markFreePlan(now: Date) {
  set({ freePlanAt: now.toISOString() });
}
