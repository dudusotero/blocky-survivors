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
  /** Opacity from 0 to 1; 1 when left out. */
  readonly alpha?: number;
}

/** Later: `ShapeVisual | SpriteVisual`. */
export type Visual = ShapeVisual;

export const VISUALS = {
  'hero.brick': { kind: 'rect', color: 0xe5484d, size: 40 },
  'hero.dash': { kind: 'rect', color: 0x3dd6f5, size: 24 },
  'hero.orbit': { kind: 'rect', color: 0xf5d90a, size: 30 },
  'enemy.cube': { kind: 'rect', color: 0xb04ce6, size: 24 },
  'enemy.chip': { kind: 'rect', color: 0xf2994a, size: 20 },
  'enemy.slab': { kind: 'rect', color: 0x3a6fd8, size: 44 },
  'projectile.bolt': { kind: 'rect', color: 0xeef6ff, size: 8 },
  'pickup.xp': { kind: 'rect', color: 0x8cf05a, size: 10 },
  'weapon.satellite': { kind: 'rect', color: 0xfff1a8, size: 24 },
  // Drawn scaled to the shockwave's current side (src/render/visuals.ts, `drawPulse`).
  'effect.pulse': { kind: 'rect', color: 0xe5484d, size: 24, alpha: 0.35 },
} as const satisfies Record<string, Visual>;

export type VisualKey = keyof typeof VISUALS;

/** Page and canvas background (also set in `src/style.css`). */
export const BACKGROUND_COLOR = '#14161c';

/** Colors of the field and the interface (0xRRGGBB); scenes take every color from here. */
export const UI_COLORS = {
  gridLine: 0x1f2330,
  healthBarFill: 0x4ad66d,
  healthBarBack: 0x2a2e3a,
  xpBarFill: 0x8cf05a,
  xpBarBack: 0x2a2e3a,
  card: 0x23283a,
  cardHighlight: 0x3dd6f5,
  joystickBase: 0xffffff,
  joystickKnob: 0x3dd6f5,
  button: 0x2a2e3a,
  buttonText: 0xffffff,
  // Dims the field behind the game-over screen.
  overlay: 0x0b0c10,
} as const;

/** Side of one cell of the field's grid, in world units. */
export const GRID_CELL_SIZE = 64;

/** Font and colors of interface text (CSS values, as Phaser text styles take them). */
export const TEXT_STYLE = {
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  color: '#f5f7fa',
  mutedColor: '#9aa4b2',
} as const;
