/**
 * Asset manifest. Every entity is drawn from a visual key, never from colors or sizes written in
 * scenes. Today each key maps to a flat shape; when pixel art arrives, an entry becomes a sprite
 * and game code does not change.
 */
export interface ShapeVisual {
  readonly kind: 'rect';
  /** Fill color as 0xRRGGBB. */
  readonly color: number;
  /** Side of the square in pixels at camera zoom 1. */
  readonly size: number;
}

/** Later: `ShapeVisual | SpriteVisual`. */
export type Visual = ShapeVisual;

export const VISUALS = {
  'hero.brick': { kind: 'rect', color: 0xe5484d, size: 40 },
  'hero.dash': { kind: 'rect', color: 0x3dd6f5, size: 24 },
  'hero.orbit': { kind: 'rect', color: 0xf5d90a, size: 30 },
} as const satisfies Record<string, Visual>;

export type VisualKey = keyof typeof VISUALS;

/** Page and canvas background (also set in `src/style.css`). */
export const BACKGROUND_COLOR = '#14161c';
