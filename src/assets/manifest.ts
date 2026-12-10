/**
 * Asset manifest. Every entity is drawn from a visual key, never from colors or sizes written in
 * scenes. A key maps to a flat shape or to pixel art in one of the atlases of `src/assets/sprites/`
 * (specs/013-pixel-art); game code names keys only and does not change when an entry does.
 */
export interface ShapeVisual {
  readonly kind: 'rect' | 'ellipse';
  /** Fill color as 0xRRGGBB. */
  readonly color: number;
  /** Side of the square (rect) or width (ellipse) in pixels at camera zoom 1. */
  readonly size: number;
  /** Height of the ellipse; `size` when left out. */
  readonly height?: number;
  /** Opacity from 0 to 1; 1 when left out. */
  readonly alpha?: number;
}

/** Pixel art from an atlas of `src/assets/sprites/` (specs/013-pixel-art/data-model.md). */
export interface SpriteVisual {
  readonly kind: 'sprite';
  /** Texture key of the atlas, loaded once by the character select. */
  readonly texture: 'characters' | 'icons';
  /** Frame shown without an animation. */
  readonly still: string;
  /** Side of every frame of this entry, in art pixels. */
  readonly frameSize: number;
  /** Feet point in art pixels (centre and lowest opaque row of `idle/0`), the origin of every frame. */
  readonly anchor?: { readonly x: number; readonly y: number };
  readonly walk?: { readonly frames: readonly string[] };
  readonly idle?: { readonly frames: readonly string[] };
  /** Width of the shadow under the feet, in art pixels (about the body's). */
  readonly shadow?: number;
}

export type Visual = ShapeVisual | SpriteVisual;

/** Walk frames of every character in the `characters` atlas. */
export const WALK_FRAMES = 6;
/** Idle frames of every character in the `characters` atlas. */
export const IDLE_FRAMES = 4;

function frames(name: string, animation: 'walk' | 'idle', count: number): readonly string[] {
  return Array.from({ length: count }, (_, i) => `${name}/${animation}/${i}`);
}

/** A character of the `characters` atlas: its still, walk and idle frames, anchor and shadow. */
function character(
  name: string,
  frameSize: number,
  anchor: { readonly x: number; readonly y: number },
  shadow: number,
): SpriteVisual {
  return {
    kind: 'sprite',
    texture: 'characters',
    still: `${name}/south-east`,
    frameSize,
    anchor,
    walk: { frames: frames(name, 'walk', WALK_FRAMES) },
    idle: { frames: frames(name, 'idle', IDLE_FRAMES) },
    shadow,
  };
}

/** Side of every icon of the `icons` atlas, drawn at that size in CSS pixels. */
export const ICON_SIZE = 32;

/** An item icon of the `icons` atlas. */
function icon(item: string): SpriteVisual {
  return { kind: 'sprite', texture: 'icons', still: `icon/${item}`, frameSize: ICON_SIZE };
}

export const VISUALS = {
  'hero.brick': character('brick', 56, { x: 28, y: 53 }, 36),
  'hero.dash': character('dash', 32, { x: 17, y: 29 }, 18),
  'hero.orbit': character('orbit', 40, { x: 21, y: 34 }, 23),
  'enemy.cube': character('cube', 32, { x: 15.5, y: 26 }, 19),
  'enemy.chip': character('chip', 32, { x: 16, y: 28 }, 18),
  'enemy.slab': character('slab', 64, { x: 33.5, y: 57 }, 48),
  // A soft oval under each character's feet, scaled to the character's `shadow` width.
  'shadow.character': { kind: 'ellipse', color: 0x000000, size: 16, height: 6, alpha: 0.35 },
  'projectile.bolt': { kind: 'rect', color: 0xeef6ff, size: 8 },
  'pickup.xp': { kind: 'rect', color: 0x8cf05a, size: 10 },
  // Merged gems (specs/015-merging-gems R7): value 2 to 9 and 10 or more, each larger and a lighter
  // green, so the three sizes read apart on a phone; never Skimmer's lime nor Satellites' yellow.
  'pickup.xpMedium': { kind: 'rect', color: 0xb0ff8a, size: 16 },
  'pickup.xpLarge': { kind: 'rect', color: 0xe2ffd2, size: 22 },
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
  // Item icons of the offer cards and the HUD slots: 32 px pixel art (specs/013-pixel-art FR-005).
  'icon.bolt': icon('bolt'),
  'icon.pulse': icon('pulse'),
  'icon.satellites': icon('satellites'),
  'icon.hopwire': icon('hopwire'),
  'icon.stamper': icon('stamper'),
  'icon.skimmer': icon('skimmer'),
  'icon.swath': icon('swath'),
  'icon.emberstep': icon('emberstep'),
  'icon.tagalong': icon('tagalong'),
  'icon.hardEdge': icon('hardEdge'),
  'icon.tightSpring': icon('tightSpring'),
  'icon.wideGrid': icon('wideGrid'),
  'icon.spareParts': icon('spareParts'),
  'icon.quickStep': icon('quickStep'),
  'icon.sturdyFrame': icon('sturdyFrame'),
  'icon.gemPull': icon('gemPull'),
  'icon.thickPlating': icon('thickPlating'),
  'icon.selfRepair': icon('selfRepair'),
  'icon.fastLearner': icon('fastLearner'),
  'icon.breather': icon('breather'),
  // An empty build slot: a faint square of an icon's size.
  'slot.empty': { kind: 'rect', color: 0x9aa4b2, size: 32, alpha: 0.25 },
} as const satisfies Record<string, Visual>;

export type VisualKey = keyof typeof VISUALS;

/** Keys drawn as flat shapes. */
export type ShapeKey = {
  [K in VisualKey]: (typeof VISUALS)[K] extends ShapeVisual ? K : never;
}[VisualKey];

/** Keys drawn as icons of the `icons` atlas. */
export type IconKey = Extract<VisualKey, `icon.${string}`>;

/** Keys drawn as characters of the `characters` atlas: the heroes and the enemies. */
export type CharacterKey =
  `hero.${'dash' | 'brick' | 'orbit'}` | `enemy.${'cube' | 'chip' | 'slab'}`;

/** Tint colors of characters (specs/013-pixel-art research.md R5). */
export const TINTS = {
  /** An enemy just hit: a white fill. */
  hit: 0xffffff,
  /** A hero just hurt: a red fill fading back. */
  hurt: 0xff3030,
} as const;

/** Page and canvas background (also set in `src/style.css`). */
export const BACKGROUND_COLOR = '#14161c';

/** Colors of the field and the interface (0xRRGGBB); scenes take every color from here. */
export const UI_COLORS = {
  gridLine: 0x1f2330,
  healthBarFill: 0x4ad66d,
  healthBarBack: 0x2a2e3a,
  // The health bar's fill for a moment after the hero is hurt.
  healthBarFlash: 0xffffff,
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
