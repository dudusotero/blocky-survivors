import { describe, expect, it } from 'vitest';
import { PULSE_HALF } from '../../src/core/balance';
import { PULSE_SHOW_TICKS, pulseWaveSide } from '../../src/render/visuals';

describe('pulseWaveSide', () => {
  it("grows from the hero's side to Pulse's full reach, then is gone", () => {
    expect(pulseWaveSide(0, 0, 40, PULSE_HALF)).toBe(40);
    expect(pulseWaveSide(PULSE_SHOW_TICKS, 0, 40, PULSE_HALF)).toBe(2 * PULSE_HALF);
    const mid = pulseWaveSide(PULSE_SHOW_TICKS / 2, 0, 40, PULSE_HALF)!;
    expect(mid).toBeGreaterThan(40);
    expect(mid).toBeLessThan(2 * PULSE_HALF);
    expect(pulseWaveSide(PULSE_SHOW_TICKS + 1, 0, 40, PULSE_HALF)).toBeNull();
    expect(pulseWaveSide(-1, 0, 40, PULSE_HALF)).toBeNull();
  });
});
