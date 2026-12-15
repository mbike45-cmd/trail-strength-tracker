import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { HealthConnect } from "./health";
import { lastDayStarts, stepDayKey, type StepDays } from "./steps";
import { saveSteps } from "./store";

/**
 * unavailable: this build has no health store (the browser, an install from before steps were added to it);
 * setup: Health Connect is missing or out of date; off: the person has not allowed steps; on: steps are read.
 */
export type StepsStatus = "checking" | "unavailable" | "setup" | "off" | "on";

const STEPS = { accessType: "read", recordType: "Steps" } as const;
const REFRESH_MS = 60_000;

async function ready(): Promise<"unavailable" | "setup" | "ready"> {
  const hc = HealthConnect;
  if (!hc) return "unavailable";
  const status = await hc.getSdkStatus();
  if (status !== hc.SdkAvailabilityStatus.SDK_AVAILABLE) return "setup";
  await hc.initialize();
  return "ready";
}

async function readDays(now: Date, days: number): Promise<StepDays> {
  const hc = HealthConnect;
  if (!hc) return {};
  const starts = lastDayStarts(now, days);
  const out: StepDays = {};
  await Promise.all(
    starts.map(async (start, i) => {
      const end = starts[i + 1] ?? now;
      const total = await hc.aggregateRecord({
        recordType: "Steps",
        timeRangeFilter: { operator: "between", startTime: start.toISOString(), endTime: end.toISOString() },
      });
      out[stepDayKey(start)] = total.COUNT_TOTAL ?? 0;
    }),
  );
  return out;
}

/** Reads the last week of daily step totals when the person has allowed it, and keeps them on the phone. Never asks. */
export async function refreshSteps(): Promise<StepsStatus> {
  try {
    const state = await ready();
    if (state !== "ready" || !HealthConnect) return state === "ready" ? "unavailable" : state;
    const granted = await HealthConnect.getGrantedPermissions();
    if (!granted.some((p) => "recordType" in p && p.recordType === "Steps" && p.accessType === "read")) return "off";
    const now = new Date();
    saveSteps(await readDays(now, 7), now);
    return "on";
  } catch {
    // A build from before steps were added cannot be granted the permission; its read fails here.
    return "off";
  }
}

/** Shows Health Connect's permission sheet for steps, then reads them if allowed. */
export async function allowSteps(): Promise<StepsStatus> {
  try {
    const state = await ready();
    if (state !== "ready" || !HealthConnect) return state === "ready" ? "unavailable" : state;
    await HealthConnect.requestPermission([STEPS]);
  } catch {
    return "off";
  }
  return refreshSteps();
}

/** Keeps the saved steps fresh while a screen is shown: on opening it, on returning to the app, and every minute. */
export function useSteps() {
  const [status, setStatus] = useState<StepsStatus>(HealthConnect ? "checking" : "unavailable");
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!HealthConnect) return;
    let alive = true;
    const run = () => {
      refreshSteps().then((s) => {
        if (alive) setStatus(s);
      });
    };
    run();
    const timer = setInterval(() => {
      if (AppState.currentState === "active") run();
    }, REFRESH_MS);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") run();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const allow = useCallback(async () => {
    setAsking(true);
    const next = await allowSteps();
    setStatus(next);
    setAsking(false);
    return next;
  }, []);

  return { status, asking, allow };
}
