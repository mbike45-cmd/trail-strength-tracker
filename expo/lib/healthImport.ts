import { HealthConnect } from "./health";
import { fromHealthSession, healthId, type HealthSession } from "./healthMap";
import { addImported, hasWorkout } from "./store";
import type { Workout } from "./workouts";

export const healthAvailable = HealthConnect !== null;

export type ImportResult = { added: number } | { problem: string };

/** Reads the last `days` of hikes, treadmill, stair and strength sessions the phone's health store holds. */
export async function importFromHealth(days: number): Promise<ImportResult> {
  const hc = HealthConnect;
  if (!hc) return { problem: "Importing works in the Android app on your phone." };
  try {
    const status = await hc.getSdkStatus();
    if (status !== hc.SdkAvailabilityStatus.SDK_AVAILABLE) {
      return { problem: "Health Connect isn't set up on this phone. Install or update it from Google Play, then try again." };
    }
    await hc.initialize();
    const granted = await hc.requestPermission([
      { accessType: "read", recordType: "ExerciseSession" },
      { accessType: "read", recordType: "Distance" },
      { accessType: "read", recordType: "ElevationGained" },
      { accessType: "read", recordType: "FloorsClimbed" },
      { accessType: "read", recordType: "TotalCaloriesBurned" },
    ]);
    const can = (type: string) => granted.some((p) => p.recordType === type && p.accessType === "read");
    if (!can("ExerciseSession")) return { problem: "Cairn needs permission to read your exercise sessions. Allow it and try again." };

    const end = new Date();
    const start = new Date(end.getTime() - days * 86400000);
    const { records } = await hc.readRecords("ExerciseSession", {
      timeRangeFilter: { operator: "between", startTime: start.toISOString(), endTime: end.toISOString() },
      pageSize: 500,
    });

    const found: Workout[] = [];
    for (const r of records) {
      const id = r.metadata?.id;
      if (!id || hasWorkout(healthId(id))) continue;
      const session: HealthSession = { id, exerciseType: r.exerciseType, title: r.title, notes: r.notes, startTime: r.startTime, endTime: r.endTime, meters: 0, gainMeters: 0, floors: 0, kcal: 0 };
      // Skip the totals for activities this app does not track.
      if (!fromHealthSession(session)) continue;
      const timeRangeFilter = { operator: "between", startTime: r.startTime, endTime: r.endTime } as const;
      // A total that can't be read stays empty; the session is still worth having.
      const total = async <T>(allowed: boolean, read: () => Promise<T>): Promise<T | undefined> => (allowed ? read().catch(() => undefined) : undefined);
      const [distance, gain, floors, energy] = await Promise.all([
        total(can("Distance"), () => hc.aggregateRecord({ recordType: "Distance", timeRangeFilter })),
        total(can("ElevationGained"), () => hc.aggregateRecord({ recordType: "ElevationGained", timeRangeFilter })),
        total(can("FloorsClimbed"), () => hc.aggregateRecord({ recordType: "FloorsClimbed", timeRangeFilter })),
        total(can("TotalCaloriesBurned"), () => hc.aggregateRecord({ recordType: "TotalCaloriesBurned", timeRangeFilter })),
      ]);
      session.meters = distance?.DISTANCE?.inMeters ?? 0;
      session.gainMeters = gain?.ELEVATION_GAINED_TOTAL?.inMeters ?? 0;
      session.floors = floors?.FLOORS_CLIMBED_TOTAL ?? 0;
      session.kcal = energy?.ENERGY_TOTAL?.inKilocalories ?? 0;
      const workout = fromHealthSession(session);
      if (workout) found.push(workout);
    }
    addImported(found);
    return { added: found.length };
  } catch {
    return { problem: "Your health data couldn't be read. Open Health Connect, check that Cairn is allowed, and try again." };
  }
}
