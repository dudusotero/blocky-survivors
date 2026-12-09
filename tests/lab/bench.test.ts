import { describe, expect, it } from 'vitest';
import { benchDps } from '../../lab/bench';

/** Pulse's floor (FR-001, SC-002): an enemy held inside loses at least 0.8 per second. */
const PULSE_FLOOR = 0.8;
/**
 * Bolt's floor: 80% of its bare single-dummy value when the bench landed (1.333… per second),
 * rounded down to 0.05 (specs/008-balance-lab research.md R11).
 */
const BOLT_FLOOR = 1.05;
/**
 * Satellites' floor: 80% of their bare single-dummy value with the ring of 60 and the tethers
 * (2.125 per second), rounded down to 0.05 (research.md R11).
 */
const SATELLITES_FLOOR = 1.7;

describe('damage bench floors (specs/008-balance-lab research.md R11, US3)', () => {
  it('Pulse bare against one dummy removes at least 0.8 per second', () => {
    expect(benchDps('pulse', false, 1)).toBeGreaterThanOrEqual(PULSE_FLOOR - 1e-9);
  }, 60_000);

  it('Bolt bare against one dummy stays at or above its floor', () => {
    expect(benchDps('bolt', false, 1)).toBeGreaterThanOrEqual(BOLT_FLOOR);
  }, 60_000);

  it('Satellites bare against one dummy stay at or above their floor', () => {
    expect(benchDps('satellites', false, 1)).toBeGreaterThanOrEqual(SATELLITES_FLOOR);
  }, 60_000);
});
