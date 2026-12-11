import { runOne, type RunRow } from '../../lab/play';
import { killMeasure, median } from '../../lab/report';
import { TICKS_PER_SECOND } from '../../src/core/balance';
import type { HeroKind } from '../../src/core/types';

/**
 * Seeds of the CI kill band: every hero is alive at minute 5 on all six with the tuned numbers, so
 * the medians are stable against unrelated core changes (specs/008-balance-lab research.md R11).
 * Re-picked in specs/011-new-weapons-1 slice 4 after the enemy and wave tuning: the first six seeds
 * on which Dash, Brick and Orbit all reach minute 5. Re-picked by the same rule in
 * specs/012-new-weapons-2 slice 2 (research.md R13), once Emberstep's cards entered the offers, and
 * again in its slice 4 after the faster Chips. Re-picked by the same rule in specs/019-bosses-anvil
 * slice 1, once Anvil arrives at 3:00 (Dash fell after its arrival on seed 22).
 */
export const BAND_SEEDS = [10, 12, 36, 37, 40, 50] as const;
/** Ticks of the CI runs: minute 5. */
export const BAND_TICKS = 5 * 60 * 60;

const cache = new Map<HeroKind, RunRow[]>();

/**
 * The runs of `hero` with the standard bot on the band seeds to minute 5, played once per test file
 * and shared by the kill band and the boss target (specs/019-bosses-anvil research.md R15).
 */
export function bandRuns(hero: HeroKind): RunRow[] {
  let rows = cache.get(hero);
  if (rows === undefined) {
    rows = BAND_SEEDS.map((seed) => runOne(hero, seed, 5, 'random'));
    cache.set(hero, rows);
  }
  return rows;
}

/** Median kill measure of `hero` with the standard bot on the band seeds to minute 5, and the runs. */
export function bandKills(hero: HeroKind): { median: number; ticks: number[] } {
  const rows = bandRuns(hero);
  return { median: median(rows.map(killMeasure)), ticks: rows.map((row) => row.ticks) };
}

/**
 * specs/019-bosses-anvil FR-007 (a) on the band seeds: the median seconds from the 3:00 Anvil's
 * arrival to its defeat over the runs whose hero lived at its arrival, an undefeated one counting
 * as Infinity (above 60 s), and how many runs met it.
 */
export function bandBossTime(hero: HeroKind): { median: number; met: number } {
  const times = bandRuns(hero).flatMap((row) =>
    row.bossTimes.anvil === undefined
      ? []
      : [row.bossTimes.anvil === null ? Infinity : row.bossTimes.anvil / TICKS_PER_SECOND],
  );
  return { median: median(times), met: times.length };
}
