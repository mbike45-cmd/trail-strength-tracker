import { z } from "zod/v4";

// What the phone shares to get a suggested week: the goal, and a short line per recent workout.
export const TrainingWeekInput = z.object({
  goal: z.string().trim().min(3).max(300),
  daysPerWeek: z.number().int().min(1).max(7),
  units: z.enum(["imperial", "metric"]),
  workouts: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        kind: z.enum(["hike", "weights", "treadmill", "stairs"]),
        summary: z.string().max(400),
      }),
    )
    .max(40),
});

export const TrainingDay = z.object({
  day: z.string(),
  // "rest" or one of the activities the app tracks, as plain text so a new kind never breaks an installed build.
  activity: z.string(),
  title: z.string(),
  details: z.string(),
  minutes: z.number(),
});

export const TrainingWeek = z.object({
  overview: z.string(),
  days: z.array(TrainingDay),
});
