import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { tetherTransform } from '../../src/render/visuals';

describe('tether transform (specs/008-balance-lab research.md R8)', () => {
  it('centres the tether between Orbit and the satellite, stretched to the distance and rotated', () => {
    const size = VISUALS['weapon.tether'].size;
    expect(tetherTransform(10, 20, 70, 20)).toEqual({
      x: 40,
      y: 20,
      scaleX: 60 / size,
      rotation: 0,
    });
    const down = tetherTransform(0, 0, 0, 60);
    expect(down.x).toBe(0);
    expect(down.y).toBe(30);
    expect(down.scaleX).toBeCloseTo(60 / size, 9);
    expect(down.rotation).toBeCloseTo(Math.PI / 2, 9);
    const diagonal = tetherTransform(5, 5, -25, -35);
    expect(diagonal.x).toBe(-10);
    expect(diagonal.y).toBe(-15);
    expect(diagonal.scaleX * size).toBeCloseTo(50, 9);
    expect(diagonal.rotation).toBeCloseTo(Math.atan2(-40, -30), 9);
  });
});
