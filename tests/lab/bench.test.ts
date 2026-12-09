import { describe, expect, it } from 'vitest';
import { benchDps } from '../../lab/bench';

/** Pulse's floor (FR-001, SC-002): an enemy held inside Pulse level 1 loses at least 0.8 per second. */
const PULSE_FLOOR = 0.8;
/**
 * Bolt's floor: 80% of its level 1 single-dummy value when the bench landed (1.333… per second),
 * rounded down to 0.05 (specs/008-balance-lab research.md R11).
 */
const BOLT_FLOOR = 1.05;
/**
 * Satellites' floor: 80% of their level 1 single-dummy value with the ring of 60 and the tethers,
 * rounded down to 0.05 (research.md R11). Level 1 is weaker than spec 008's bare Satellites by
 * design (specs/009-build-slots research.md R6): 1.02 per second (0.816 at 80%), so the floor is 0.8.
 */
const SATELLITES_FLOOR = 0.8;

describe('damage bench floors on the level 1 rows (specs/008-balance-lab R11, specs/009-build-slots T008)', () => {
  it('Pulse level 1 against one dummy removes at least 0.8 per second', () => {
    expect(benchDps('pulse', 1, 1)).toBeGreaterThanOrEqual(PULSE_FLOOR - 1e-9);
  }, 60_000);

  it('Bolt level 1 against one dummy stays at or above its floor', () => {
    expect(benchDps('bolt', 1, 1)).toBeGreaterThanOrEqual(BOLT_FLOOR);
  }, 60_000);

  it('Satellites level 1 against one dummy stay at or above their floor', () => {
    expect(benchDps('satellites', 1, 1)).toBeGreaterThanOrEqual(SATELLITES_FLOOR);
  }, 60_000);
});
