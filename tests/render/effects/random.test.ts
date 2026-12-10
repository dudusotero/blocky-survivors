import { describe, expect, it } from 'vitest';
import { createViewRandom, tickHash } from '../../../src/render/effects/random';

describe('view-only random source (specs/017-power-glow research.md R3, R12)', () => {
  it('gives the same sequence for the same seed, in [0, 1)', () => {
    const a = createViewRandom(42);
    const b = createViewRandom(42);
    const first = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(first);
    for (const value of first) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(new Set(first).size).toBe(first.length);
  });

  it('jitters only with the run tick: same tick and index, same value', () => {
    expect(tickHash(120, 3)).toBe(tickHash(120, 3));
    expect(tickHash(120, 3)).not.toBe(tickHash(121, 3));
    expect(tickHash(120, 3)).not.toBe(tickHash(120, 4));
  });
});
