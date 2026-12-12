import { roomOne, runOne, type RoomRow, type RunRow } from './play';
import type { Job } from './main';

/** Plays one job of the lab, a solo run or a room; `cli.mjs` calls it in a worker thread or in the main thread. */
export function playJob(job: Job): RunRow | RoomRow {
  const { hero, seed, capMinutes, pick, players } = job;
  return players > 1
    ? roomOne(hero, seed, players, capMinutes, pick)
    : runOne(hero, seed, capMinutes, pick);
}
