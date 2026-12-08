import { describe, expect, it } from 'vitest';
import { TURN, turnCosSin } from '../../src/core/trig';

describe('turnCosSin (research.md R4)', () => {
  it('matches Math.cos and Math.sin within 1e-9 at every 1/8 turn and sampled angles', () => {
    const angles: number[] = [];
    for (let i = 0; i <= 8; i++) angles.push((i * TURN) / 8);
    for (let u = -TURN; u <= 2 * TURN; u += 17) angles.push(u);
    for (const units of angles) {
      const radians = (units / TURN) * 2 * Math.PI;
      const { cos, sin } = turnCosSin(units);
      expect(Math.abs(cos - Math.cos(radians))).toBeLessThan(1e-9);
      expect(Math.abs(sin - Math.sin(radians))).toBeLessThan(1e-9);
    }
  });

  it('returns exact 0 and ±1 on the axes', () => {
    expect(turnCosSin(0)).toEqual({ cos: 1, sin: 0 });
    expect(turnCosSin(TURN / 4)).toEqual({ cos: 0, sin: 1 });
    expect(turnCosSin(TURN / 2)).toEqual({ cos: -1, sin: 0 });
    expect(turnCosSin((3 * TURN) / 4)).toEqual({ cos: 0, sin: -1 });
    expect(turnCosSin(TURN)).toEqual({ cos: 1, sin: 0 });
    expect(turnCosSin(-TURN / 4)).toEqual({ cos: 0, sin: -1 });
  });
});
