/** The first-time walkthrough: what each screen says, and when it counts as already seen. */
export const WALKTHROUGH = [
  { key: "welcome", title: "Welcome to Cairn", lines: ["Log workouts and meals in one simple place."] },
  { key: "workouts", title: "Log any workout", lines: ["Lifting, treadmill runs, hikes and StairMaster sessions."] },
  {
    key: "meals",
    title: "Plan and log meals",
    lines: [
      "Keep track of what you eat and plan the days ahead.",
      "With your permission, Cairn can also import workouts and steps from Health Connect and Samsung Health.",
    ],
  },
  { key: "ready", title: "You're ready", lines: ["Start by logging your first workout or meal."] },
] as const;

/**
 * Whether the walkthrough has been seen, from what was saved on the phone. Nothing saved is a fresh install, so it
 * shows; data saved before the walkthrough existed belongs to someone who already uses the app, so it does not.
 */
export function walkthroughSeenOnLoad(saved: { walkthroughSeen?: boolean } | null): boolean {
  if (!saved) return false;
  return saved.walkthroughSeen ?? true;
}
