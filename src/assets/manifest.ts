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
  // One per satellite from Orbit's centre, scaled to the distance and rotated (src/render/visuals.ts).
  'weapon.tether': { kind: 'rect', color: 0xfff1a8, size: 2, alpha: 0.5 },
  // Brick's Pulse area, always shown and scaled to `2 × pulseHalf` (src/render/visuals.ts).
  'weapon.hopwireLink': { kind: 'rect', color: 0xff5ce1, size: 4 },
  // Stamper: the shadow on a falling block's mark, sized to its impact square; the block over it,
  // shrinking to the impact size as it falls; a flash of the impact square when it lands.
  'weapon.stamperShadow': { kind: 'rect', color: 0x26a69a, size: 24, alpha: 0.3 },
  'weapon.stamperBlock': { kind: 'rect', color: 0x26a69a, size: 24 },
  'effect.stamperImpact': { kind: 'rect', color: 0xb2f5ea, size: 24, alpha: 0.6 },
  // Skimmer: one flat tile in flight, out and back (specs/011-new-weapons-1 FR-002).
  'weapon.skimmerTile': { kind: 'rect', color: 0xd0ff00, size: 20 },
  // Swath: one flat bar per swipe direction, scaled to reach × width and turned along it, shown for
  // a moment after each swipe (specs/012-new-weapons-2 FR-002, src/render/visuals.ts).
  'weapon.swathBar': { kind: 'rect', color: 0x00ffc8, size: 10, alpha: 0.55 },
  // Emberstep: one translucent floor tile of the tile's size, drawn under enemies; brighter for a
  // moment after each burn (specs/012-new-weapons-2 FR-002, src/render/visuals.ts).
  'weapon.emberTile': { kind: 'rect', color: 0xff5a1f, size: 24, alpha: 0.28 },
  // Tagalong: a small steel cube at each drone's spot, and a tracer line from a drone to the enemy
  // it shot, shown for a moment after each volley (specs/012-new-weapons-2 FR-002).
  'weapon.tagalongDrone': { kind: 'rect', color: 0xc8d0dc, size: 12 },
  'weapon.tagalongTracer': { kind: 'rect', color: 0xff3d7f, size: 3 },
  'effect.pulse': { kind: 'rect', color: 0xe5484d, size: 24, alpha: 0.12 },
  // Shown over the area for `PULSE_FLASH_TICKS` ticks after each pulse.
  'effect.pulseFlash': { kind: 'rect', color: 0xe5484d, size: 24, alpha: 0.35 },
  // Item icons of the offer cards (and later the HUD slots), 24 px; flat placeholders until art.
  'icon.bolt': { kind: 'rect', color: 0xeef6ff, size: 24 },
  'icon.pulse': { kind: 'rect', color: 0xff7a7e, size: 24 },
  'icon.satellites': { kind: 'rect', color: 0xfff1a8, size: 24 },
  'icon.hopwire': { kind: 'rect', color: 0xff5ce1, size: 24 },
  'icon.stamper': { kind: 'rect', color: 0x26a69a, size: 24 },
  'icon.skimmer': { kind: 'rect', color: 0xd0ff00, size: 24 },
  'icon.swath': { kind: 'rect', color: 0x00ffc8, size: 24 },
  'icon.emberstep': { kind: 'rect', color: 0xff5a1f, size: 24 },
  // Tagalong's icon takes its tracer's colour, so the HUD slot is not read as Bolt's near-white.
  'icon.tagalong': { kind: 'rect', color: 0xff3d7f, size: 24 },
  'icon.hardEdge': { kind: 'rect', color: 0xff9f43, size: 24 },
  'icon.tightSpring': { kind: 'rect', color: 0xc792ea, size: 24 },
  'icon.wideGrid': { kind: 'rect', color: 0x7aa2f7, size: 24 },
  'icon.spareParts': { kind: 'rect', color: 0xd4b483, size: 24 },
  'icon.quickStep': { kind: 'rect', color: 0x5ce1e6, size: 24 },
  'icon.sturdyFrame': { kind: 'rect', color: 0x4ad66d, size: 24 },
  'icon.gemPull': { kind: 'rect', color: 0xa8f08a, size: 24 },
  'icon.thickPlating': { kind: 'rect', color: 0x8a94a6, size: 24 },
  'icon.selfRepair': { kind: 'rect', color: 0xf06a8a, size: 24 },
  'icon.fastLearner': { kind: 'rect', color: 0xffd166, size: 24 },
  'icon.breather': { kind: 'rect', color: 0xf5a3c7, size: 24 },
  // An empty build slot: a faint square.
  'slot.empty': { kind: 'rect', color: 0x9aa4b2, size: 24, alpha: 0.25 },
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

/**
 * A sound synthesized from these numbers: one oscillator of `wave` through `notes`, with a short
 * attack and an exponential decay over `duration`. Original parameters, no audio files.
 */
export interface SynthSound {
  readonly kind: 'synth';
  readonly wave: 'sine' | 'square' | 'triangle' | 'sawtooth';
  /** Note frequencies in Hz: steps of equal length, or one linear glide through them. */
  readonly notes: readonly number[];
  readonly glide: boolean;
  /** Seconds, well under 0.5. */
  readonly duration: number;
  /** Peak gain before the master output level, 0..1. */
  readonly gain: number;
}

/** Later: `SynthSound | RecordedSound`. */
export type SoundAsset = SynthSound;

/** Every sound of the game by sound key (research.md R3); game code names keys, never parameters. */
export const SOUNDS = {
  'sound.fire': {
    kind: 'synth',
    wave: 'triangle',
    notes: [660, 440],
    glide: true,
    duration: 0.07,
    gain: 0.18,
  },
  'sound.hit': {
    kind: 'synth',
    wave: 'square',
    notes: [300, 220],
    glide: true,
    duration: 0.04,
    gain: 0.08,
  },
  'sound.defeat': {
    kind: 'synth',
    wave: 'triangle',
    notes: [520, 1040],
    glide: true,
    duration: 0.09,
    gain: 0.18,
  },
  'sound.hurt': {
    kind: 'synth',
    wave: 'sawtooth',
    notes: [160, 90],
    glide: true,
    duration: 0.12,
    gain: 0.2,
  },
  'sound.gem': {
    kind: 'synth',
    wave: 'sine',
    notes: [1320, 1760],
    glide: true,
    duration: 0.05,
    gain: 0.14,
  },
  'sound.levelUp': {
    kind: 'synth',
    wave: 'square',
    notes: [523, 659, 784],
    glide: false,
    duration: 0.24,
    gain: 0.14,
  },
  'sound.upgrade': {
    kind: 'synth',
    wave: 'triangle',
    notes: [784, 1175],
    glide: false,
    duration: 0.15,
    gain: 0.2,
  },
  'sound.start': {
    kind: 'synth',
    wave: 'triangle',
    notes: [392, 523, 784],
    glide: false,
    duration: 0.24,
    gain: 0.2,
  },
  'sound.gameOver': {
    kind: 'synth',
    wave: 'triangle',
    notes: [392, 330, 196],
    glide: false,
    duration: 0.4,
    gain: 0.22,
  },
  'sound.pulse': {
    kind: 'synth',
    wave: 'sine',
    notes: [180, 120],
    glide: true,
    duration: 0.08,
    gain: 0.1,
  },
  'sound.sample': {
    kind: 'synth',
    wave: 'sine',
    notes: [880],
    glide: false,
    duration: 0.1,
    gain: 0.2,
  },
} as const satisfies Record<string, SoundAsset>;

export type SoundKey = keyof typeof SOUNDS;

/** Every sound key, in manifest order. */
export const SOUND_KEYS = Object.keys(SOUNDS) as SoundKey[];
