import { describe, expect, it } from 'vitest';
import { SPAWN_HALF, TARGET_HALF, VIEW_MAX_HALF } from '../../src/core/balance';
import { HERO_STATS } from '../../src/core/heroes';
import { cameraZoom, heroScreenRect } from '../../src/render/view';

/** Half of the world area visible along each screen axis. */
function visibleHalf(width: number, height: number): { x: number; y: number } {
  const zoom = cameraZoom(width, height);
  return { x: width / 2 / zoom, y: height / 2 / zoom };
}

describe('cameraZoom', () => {
  it('fits the target square to the shorter side of common screens', () => {
    expect(cameraZoom(1280, 720)).toBeCloseTo(1.2, 9);
    expect(cameraZoom(390, 844)).toBeCloseTo(0.65, 9);
    expect(cameraZoom(844, 390)).toBeCloseTo(0.65, 9);
  });

  it('keeps the target square on screen and the spawn square off screen', () => {
    for (const [w, h] of [
      [1280, 720],
      [390, 844],
      [844, 390],
    ] as const) {
      const half = visibleHalf(w, h);
      expect(Math.min(half.x, half.y)).toBeGreaterThanOrEqual(TARGET_HALF - 1e-9);
      expect(Math.max(half.x, half.y)).toBeLessThanOrEqual(VIEW_MAX_HALF + 1e-9);
      expect(Math.max(half.x, half.y)).toBeLessThan(SPAWN_HALF);
    }
  });

  it('caps the longer side on very wide screens', () => {
    const half = visibleHalf(2400, 600);
    expect(half.x).toBeCloseTo(VIEW_MAX_HALF, 9);
  });
});

describe('heroScreenRect (specs/010-give-up research.md R6)', () => {
  const brick = HERO_STATS.brick.half;
  it.each([
    [1280, 720, 616, 336, 48],
    [390, 844, 182, 409, 26],
    [844, 390, 409, 182, 26],
    [640, 280, 310.667, 130.667, 18.667],
  ] as const)('centres Brick on a %i×%i screen at the camera zoom', (w, h, x, y, side) => {
    const rect = heroScreenRect(w, h, brick);
    expect(rect.x).toBeCloseTo(x, 2);
    expect(rect.y).toBeCloseTo(y, 2);
    expect(rect.width).toBeCloseTo(side, 2);
    expect(rect.height).toBeCloseTo(side, 2);
  });
});
