import { describe, expect, it } from 'vitest';
import { WAVE_TICKS, WAVES, waveAt } from '../../src/core/waves';

describe('wave schedule (SC-001)', () => {
  it('spawns only Cubes in minute 0, Chips by minute 1 and Slabs by minute 2', () => {
    expect(waveAt(0).weights).toEqual({ cube: 1, chip: 0, slab: 0 });
    expect(waveAt(WAVE_TICKS - 1).weights.chip).toBe(0);
    expect(waveAt(WAVE_TICKS).weights.chip).toBeGreaterThan(0);
    expect(waveAt(2 * WAVE_TICKS - 1).weights.slab).toBe(0);
    expect(waveAt(2 * WAVE_TICKS).weights.slab).toBeGreaterThan(0);
  });

  it('adds more enemies per tick every minute', () => {
    for (let i = 1; i < WAVES.length; i++) {
      const before = WAVES[i - 1]!;
      const now = WAVES[i]!;
      // group / interval grows strictly; compared as integers.
      expect(now.group * before.interval, `minute ${i}`).toBeGreaterThan(
        before.group * now.interval,
      );
    }
  });

  it('keeps the last entry after ten minutes', () => {
    const last = WAVES.at(-1)!;
    expect(WAVES).toHaveLength(10);
    expect(waveAt(10 * WAVE_TICKS)).toBe(last);
    expect(waveAt(60 * WAVE_TICKS)).toBe(last);
  });
});
