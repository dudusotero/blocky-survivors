import { describe, expect, it } from 'vitest';
import { SPAWN_HALF, TARGET_HALF, VIEW_MAX_HALF } from '../../src/core/balance';
import { cameraZoom } from '../../src/render/view';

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
