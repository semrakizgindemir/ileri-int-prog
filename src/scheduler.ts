import "server-only";
import { runCleanupJobs, runFrequentJobs, withSchedulerLock } from "./jobs";
import { logError } from "./lib/log";

export function startScheduler() {
  let ticks = 0;
  const timer = setInterval(() => {
    const cleanup = ticks++ % 60 === 0; // bakım saatte bir
    void withSchedulerLock(async () => { await runFrequentJobs(); if (cleanup) await runCleanupJobs(); })
      .catch((e) => logError("scheduled job failed", e, { module: "scheduler" }));
  }, 60_000);
  timer.unref();
}
