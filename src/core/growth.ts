import { GROWTH_BY_LIVING, type GrowthRow } from './balance';
import { WAVE_TICKS } from './waves';

/**
 * Growth of enemy health and contact damage in long runs (specs/030-harder-runs FR-001, FR-004):
 * whole-number functions of the tick and the number of living heroes, never stored in the state.
 */

/** The row for `living` heroes; the last one also serves more than it names. */
function growthRow(living: number): GrowthRow | undefined {
  return GROWTH_BY_LIVING[Math.min(living, GROWTH_BY_LIVING.length) - 1];
}

/** m: the minutes of growth at `tick`, counting the first one as 1; 0 before the start. */
export function growthMinute(tick: number, living: number): number {
  const row = growthRow(living);
  if (row === undefined || tick < row.startTick) return 0;
  return Math.floor((tick - row.startTick) / WAVE_TICKS) + 1;
}

/** Multiplier of a new regular enemy's health: 1 + g × (m + m²), exactly 1 before the start. */
export function healthGrowth(tick: number, living: number): number {
  const m = growthMinute(tick, living);
  return 1 + (growthRow(living)?.healthFactor ?? 0) * (m + m * m);
}

/** Multiplier of every enemy's contact damage: 1 + m, exactly 1 before the start. */
export function contactGrowth(tick: number, living: number): number {
  return 1 + growthMinute(tick, living);
}
