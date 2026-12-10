import { describe, expect, it } from 'vitest';
import { BAND_TICKS, bandKills } from './kills';

describe('CI kill band: Brick (FR-008, specs/008-balance-lab research.md R11)', () => {
  it('keeps Brick’s median kills within 0.80–1.20 of Dash’s on seeds 12, 16, 20, 22, 25, 28', () => {
    const dash = bandKills('dash');
    expect(dash.ticks).toEqual(Array(6).fill(BAND_TICKS));
    const brick = bandKills('brick');
    const ratio = brick.median / dash.median;
    expect(ratio).toBeGreaterThanOrEqual(0.8);
    expect(ratio).toBeLessThanOrEqual(1.2);
  }, 120_000);
});
