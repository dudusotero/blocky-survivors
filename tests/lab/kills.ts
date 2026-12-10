import { runOne } from '../../lab/play';
import { killMeasure, median } from '../../lab/report';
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

/** Median kill measure of `hero` with the standard bot on the band seeds to minute 5, and the runs. */
export function bandKills(hero: HeroKind): { median: number; ticks: number[] } {
  const rows = BAND_SEEDS.map((seed) => runOne(hero, seed, 5, 'random'));
  return { median: median(rows.map(killMeasure)), ticks: rows.map((row) => row.ticks) };
}
