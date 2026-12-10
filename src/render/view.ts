import type { ButtonRect } from '../ui/optionsLayout';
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

/**
 * The hero square as the zoomed main camera draws it, in CSS pixels: the camera centres on the
 * local hero exactly, so it is the square of side `2 × half × zoom` at the screen's centre
 * (specs/010-give-up/research.md R6). `half` is the hero's half size (`HERO_STATS[hero].half`).
 */
export function heroScreenRect(width: number, height: number, half: number): ButtonRect {
  const side = 2 * half * cameraZoom(width, height);
  return { x: width / 2 - side / 2, y: height / 2 - side / 2, width: side, height: side };
}

/**
 * The box the hero's art takes on screen while the camera centres on it, in CSS pixels: its whole
 * frame (`frameSize × zoom`), placed by its feet anchor on the middle of the hero square's bottom
 * edge (specs/013-pixel-art research.md R3). Taller than the square, since the art stands on it.
 */
export function heroArtRect(
  width: number,
  height: number,
  half: number,
  visual: {
    readonly frameSize: number;
    readonly anchor?: { readonly x: number; readonly y: number };
  },
): ButtonRect {
  const zoom = cameraZoom(width, height);
  const anchor = visual.anchor ?? { x: visual.frameSize / 2, y: visual.frameSize };
  const side = visual.frameSize * zoom;
  return {
    x: width / 2 - anchor.x * zoom,
    y: height / 2 + half * zoom - anchor.y * zoom,
    width: side,
    height: side,
  };
}
