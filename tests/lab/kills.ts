import { runOne } from '../../lab/play';
import { killMeasure, median } from '../../lab/report';
import type { HeroKind } from '../../src/core/types';

/**
 * Seeds of the CI kill band: every hero is alive at minute 5 on all six with the tuned numbers, so
 * the medians are stable against unrelated core changes (specs/008-balance-lab research.md R11).
 */
export const BAND_SEEDS = [2, 3, 5, 7, 9, 10] as const;
/** Ticks of the CI runs: minute 5. */
export const BAND_TICKS = 5 * 60 * 60;

/** Median kill measure of `hero` with the standard bot on the band seeds to minute 5, and the runs. */
export function bandKills(hero: HeroKind): { median: number; ticks: number[] } {
  const rows = BAND_SEEDS.map((seed) => runOne(hero, seed, 5, 'random'));
  return { median: median(rows.map(killMeasure)), ticks: rows.map((row) => row.ticks) };
}
