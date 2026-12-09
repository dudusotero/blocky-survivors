import { runOne, type RunRow } from './play';
import type { Job } from './main';

/** Plays one job of the lab; `cli.mjs` calls it in a worker thread or in the main thread. */
export function playJob(job: Job): RunRow {
  return runOne(job.hero, job.seed, job.capMinutes, job.pick);
}
