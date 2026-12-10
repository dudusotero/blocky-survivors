import { describe, expect, it } from 'vitest';
import { TURN, turnAngle, turnCosSin } from '../../src/core/trig';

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

describe('turnAngle (specs/019-bosses-anvil research.md R10)', () => {
  it('is exact on the axes and diagonals and gives 0 for (0, 0)', () => {
    expect(turnAngle(0, 0)).toBe(0);
    expect(turnAngle(5, 0)).toBe(0);
    expect(turnAngle(3, 3)).toBe(TURN / 8);
    expect(turnAngle(0, 7)).toBe(TURN / 4);
    expect(turnAngle(-2, 2)).toBe((3 * TURN) / 8);
    expect(turnAngle(-9, 0)).toBe(TURN / 2);
    expect(turnAngle(-4, -4)).toBe((5 * TURN) / 8);
    expect(turnAngle(0, -1)).toBe((3 * TURN) / 4);
    expect(turnAngle(6, -6)).toBe((7 * TURN) / 8);
  });

  it('maps every turnCosSin(a) × 100 back to a', () => {
    for (let a = 0; a < TURN; a++) {
      const { cos, sin } = turnCosSin(a);
      expect(turnAngle(cos * 100, sin * 100)).toBe(a);
    }
  });

  it('points a 400-unit lane within 0.5 units of its target', () => {
    for (const [dx, dy] of [
      [123, 45],
      [-300, 17],
      [2, -299],
      [-250, -251],
    ] as const) {
      const length = Math.sqrt(dx * dx + dy * dy);
      const { cos, sin } = turnCosSin(turnAngle(dx, dy));
      const ex = cos * 400 - (dx / length) * 400;
      const ey = sin * 400 - (dy / length) * 400;
      expect(Math.sqrt(ex * ex + ey * ey)).toBeLessThan(0.5);
    }
  });
});
