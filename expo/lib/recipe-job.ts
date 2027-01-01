import { useSyncExternalStore } from "react";

// The one AI request the recipe builder has under way. It lives outside the screen so that leaving the screen
// and coming back finds the same request still running instead of starting, and paying for, a second one.
type Job = { running: string | null; problem: { key: string; text: string } | null };

let job: Job = { running: null, problem: null };
const listeners = new Set<() => void>();

function publish(next: Job) {
  job = next;
  for (const l of listeners) l();
}

export function useRecipeJob(): Job {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => job,
    () => job,
  );
}

/** Runs `work` unless a request is already under way; a failure is kept under `key` with words for the person. */
export async function runRecipeJob(key: string, work: () => Promise<void>, describe: (error: unknown) => string): Promise<boolean> {
  if (job.running) return false;
  publish({ running: key, problem: null });
  try {
    await work();
    publish({ running: null, problem: null });
    return true;
  } catch (error) {
    publish({ running: null, problem: { key, text: describe(error) } });
    return false;
  }
}

export function clearRecipeProblem() {
  if (job.problem) publish({ ...job, problem: null });
}
