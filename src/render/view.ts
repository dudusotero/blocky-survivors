import { TARGET_HALF, VIEW_MAX_HALF } from '../core/balance';

/**
 * Camera zoom for a screen of `width` × `height` CSS pixels: the shorter side shows exactly the
 * target square, and the longer side never shows more than `VIEW_MAX_HALF` from the hero
 * (plan.md decision 2). So Bolt's targets are always on screen and enemies of every kind always spawn off screen.
 */
export function cameraZoom(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 1;
  return Math.max(
    Math.min(width, height) / (2 * TARGET_HALF),
    Math.max(width, height) / (2 * VIEW_MAX_HALF),
  );
}
