import type { BossKind, EnemyKind } from '../core/types';
import openingTheme from './audio/opening-theme.mp3?url';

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
  readonly texture: 'characters' | 'icons' | 'bosses';
  /** Frame shown without an animation. */
  readonly still: string;
  /** Side of every frame of this entry, in art pixels; its width when `frameHeight` is given. */
  readonly frameSize: number;
  /** Height of every frame, in art pixels; `frameSize` when left out. */
  readonly frameHeight?: number;
  /**
   * Drawn at the body's centre and rotated toward its movement instead of mirrored
   * (specs/024-bosses-streak-glyph research.md R12); the anchor is then the frame's centre.
   */
  readonly rotate?: true;
  /**
   * Floats (Glyph, specs/024-bosses-streak-glyph research.md R12): never mirrored, its image bobs
   * `FLOAT_BOB` px over `FLOAT_PERIOD_TICKS` run ticks (view only).
   */
  readonly float?: true;
  /** Feet point in art pixels (centre and lowest opaque row of `idle/0`), the origin of every frame. */
  readonly anchor?: { readonly x: number; readonly y: number };
  readonly walk?: { readonly frames: readonly string[] };
  readonly idle?: { readonly frames: readonly string[] };
  /** Width of the shadow under the feet, in art pixels (about the body's). */
  readonly shadow?: number;
  /**
   * A fused form's icon (specs/018-fusions research.md R14): its base weapon's art drawn inside a
   * gold frame of `FUSED_FRAME`, within the same 32 px box.
   */
  readonly fused?: boolean;
}

/**
 * A simple flat icon drawn from code (specs/029-hero-skills research.md R10): filled polygons in a
 * unit box (0 to 1 on both axes, y down), scaled to the size it is drawn at.
 */
export interface PolygonVisual {
  readonly kind: 'polygons';
  /** Fill color as 0xRRGGBB. */
  readonly color: number;
  /** Corners of each polygon, in order, as [x, y]. */
  readonly polygons: readonly (readonly (readonly [number, number])[])[];
}

export type Visual = ShapeVisual | SpriteVisual | PolygonVisual;

/** Each hero's own color: its steady light, its skill's icon and its skill's effect. */
const HERO_COLORS = { dash: 0x4fe3ff, brick: 0xff6a3a, orbit: 0xffc83a } as const;

/**
 * The opening's theme (specs/025-title-opening research.md R8): the URL of the recorded theme, fetched
 * once the first opening has started. Original music, its source and license in `CREDITS.md`.
 */
export const OPENING_THEME: string = openingTheme;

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

/**
 * A boss of the `bosses` atlas (specs/019-bosses-anvil research.md R17): drawn like a character of
 * the `characters` atlas, at one art pixel per world unit.
 */
function boss(
  name: string,
  frameSize: number,
  anchor: { readonly x: number; readonly y: number },
  shadow: number,
): SpriteVisual {
  return { ...character(name, frameSize, anchor, shadow), texture: 'bosses' };
}

/**
 * A boss of the `bosses` atlas drawn from one still frame of `width` × `height` art pixels, with no
 * walk or idle frames (specs/024-bosses-streak-glyph research.md R12).
 */
function bossStill(
  name: string,
  width: number,
  height: number,
  anchor: { readonly x: number; readonly y: number },
  extra: Pick<SpriteVisual, 'rotate' | 'shadow' | 'float'>,
): SpriteVisual {
  return {
    kind: 'sprite',
    texture: 'bosses',
    still: name,
    frameSize: width,
    frameHeight: height,
    anchor,
    ...extra,
  };
}

/** Side of every icon of the `icons` atlas, drawn at that size in CSS pixels. */
export const ICON_SIZE = 32;

/** An item icon of the `icons` atlas. */
function icon(item: string): SpriteVisual {
  return { kind: 'sprite', texture: 'icons', still: `icon/${item}`, frameSize: ICON_SIZE };
}

/** A fused form's icon: its base weapon's art in the gold fused frame (no new art). */
function fusedIcon(base: string): SpriteVisual {
  return { ...icon(base), fused: true };
}

/** Gold of fusions: the fused icons' frame and the fusion card's frame and label. */
export const FUSION_GOLD = 0xffc83d;

/** The gold frame drawn inside a fused icon's 32 px box, in CSS pixels. */
export const FUSED_FRAME = { color: FUSION_GOLD, width: 2 } as const;

export const VISUALS = {
  'hero.brick': character('brick', 56, { x: 28, y: 53 }, 36),
  'hero.dash': character('dash', 32, { x: 17, y: 29 }, 18),
  'hero.orbit': character('orbit', 40, { x: 21, y: 34 }, 23),
  'enemy.cube': character('cube', 32, { x: 15.5, y: 26 }, 19),
  'enemy.chip': character('chip', 32, { x: 16, y: 28 }, 18),
  'enemy.slab': character('slab', 64, { x: 33.5, y: 57 }, 48),
  // Anvil (PR #127's art): anchor and shadow measured on `anvil/idle/0` by spec 013 R3's rule.
  'boss.anvil': boss('anvil', 88, { x: 43, y: 80 }, 52),
  // Streak (PR #167's art, facing east): one still frame turned about its centre, never mirrored; it
  // flies, so it has no shadow (specs/024-bosses-streak-glyph research.md R12).
  'boss.streak': bossStill('streak', 96, 64, { x: 48, y: 32 }, { rotate: true }),
  // Glyph (PR #167's art, facing south): anchor by the cast's rule; it floats, never mirrored, and
  // its four rune tiles circle it (specs/024-bosses-streak-glyph research.md R12).
  'boss.glyph': bossStill('glyph', 72, 96, { x: 37.5, y: 91 }, { shadow: 40, float: true }),
  'boss.glyphRune': bossStill('glyph-rune', 21, 21, { x: 10.5, y: 10.5 }, {}),
  // A soft oval under each character's feet, scaled to the character's `shadow` width.
  'shadow.character': { kind: 'ellipse', color: 0x000000, size: 16, height: 6, alpha: 0.35 },
  'projectile.bolt': { kind: 'rect', color: 0xeef6ff, size: 8 },
  'pickup.xp': { kind: 'rect', color: 0x8cf05a, size: 10 },
  // Merged gems (specs/015-merging-gems R7): value 2 to 9 and 10 or more, each larger and a lighter
  // green, so the three sizes read apart on a phone; never Skimmer's lime nor Satellites' yellow.
  'pickup.xpMedium': { kind: 'rect', color: 0xb0ff8a, size: 16 },
  'pickup.xpLarge': { kind: 'rect', color: 0xe2ffd2, size: 22 },
  // A boss chest (specs/019-bosses-anvil data-model.md): gold, twice `CHEST_HALF`, never in the red band.
  'pickup.chest': { kind: 'rect', color: 0xffc83d, size: 24 },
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
  'effect.pulse': { kind: 'rect', color: 0xff8a3d, size: 24, alpha: 0.12 },
  // Fused forms (specs/018-fusions data-model.md "Visual keys"): colors apart from their base's.
  // Rivetstorm: a long white-hot orange rivet instead of Bolt's dart, turned along its flight.
  'weapon.rivet': { kind: 'rect', color: 0xffa040, size: 6 },
  // Plateshock: a steel-blue area with a thick double plated edge, brighter on a heavy pulse.
  'weapon.plateshockArea': { kind: 'rect', color: 0x5f8fc8, size: 24, alpha: 0.16 },
  'weapon.plateshockEdge': { kind: 'rect', color: 0x9cc4f0, size: 4, alpha: 0.7 },
  // Lodestar: magenta magnet blocks on two rings, each with its tether.
  'weapon.lodestar': { kind: 'rect', color: 0xff3dd0, size: 24 },
  'weapon.lodestarTether': { kind: 'rect', color: 0xff3dd0, size: 2, alpha: 0.5 },
  // Forkwire: violet forked arcs (painted by the effects layer in `EFFECT_STYLE.forkwireArc`).
  'weapon.forkwireLink': { kind: 'rect', color: 0x9b5cff, size: 4 },
  // Quakeblock: dark stone blocks and their shadows, and a cracked outline of the wide square
  // around each impact while it lands.
  'weapon.quakeShadow': { kind: 'rect', color: 0x4a4f5c, size: 24, alpha: 0.35 },
  'weapon.quakeBlock': { kind: 'rect', color: 0x5b6170, size: 24 },
  // Thick and bright so it reads over the floor and the crowd (slice 2 Web QA).
  'weapon.quakeCrack': { kind: 'rect', color: 0xffc857, size: 5 },
  // Scatterskim: teal tiles, and the smaller near-white shards they split into.
  'weapon.scatterTile': { kind: 'rect', color: 0x1fc8b4, size: 20 },
  'weapon.scatterShard': { kind: 'rect', color: 0xd8fff9, size: 12 },
  // Crosscut: steel-blue bars (red is reserved for danger), one per bar of a swipe, scaled and turned like Swath's.
  'weapon.crosscutBar': { kind: 'rect', color: 0x6f8cff, size: 10, alpha: 0.6 },
  // Cinderpath: blue-white floor tiles, drawn like Emberstep's under the enemies.
  'weapon.cinderTile': { kind: 'rect', color: 0xbfe4ff, size: 24, alpha: 0.3 },
  // Entourage: gold drones, their gold tracers, and a gold square ring of each shot's splash.
  'weapon.entourageDrone': { kind: 'rect', color: 0xffc83d, size: 14 },
  'weapon.entourageTracer': { kind: 'rect', color: 0xffd86a, size: 3 },
  'weapon.entourageSplash': { kind: 'rect', color: 0xffc83d, size: 3, alpha: 0.9 },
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
  // Fused forms: the base weapon's art in a gold frame (specs/018-fusions FR-005).
  'icon.rivetstorm': fusedIcon('bolt'),
  'icon.plateshock': fusedIcon('pulse'),
  'icon.lodestar': fusedIcon('satellites'),
  'icon.forkwire': fusedIcon('hopwire'),
  'icon.quakeblock': fusedIcon('stamper'),
  'icon.scatterskim': fusedIcon('skimmer'),
  'icon.crosscut': fusedIcon('swath'),
  'icon.cinderpath': fusedIcon('emberstep'),
  'icon.entourage': fusedIcon('tagalong'),
  // The fusion card's gold frame (`OfferPanel`): its color and line width in CSS pixels.
  'card.fusionFrame': { kind: 'rect', color: FUSION_GOLD, size: 3 },
  // Skill icons (specs/029-hero-skills research.md R10), in each hero's color. Zip: a square left
  // behind and two chevrons leaping right.
  'skill.zip': {
    kind: 'polygons',
    color: HERO_COLORS.dash,
    polygons: [
      [
        [0.06, 0.4],
        [0.24, 0.4],
        [0.24, 0.6],
        [0.06, 0.6],
      ],
      [
        [0.32, 0.18],
        [0.46, 0.18],
        [0.66, 0.5],
        [0.46, 0.82],
        [0.32, 0.82],
        [0.52, 0.5],
      ],
      [
        [0.6, 0.18],
        [0.74, 0.18],
        [0.94, 0.5],
        [0.74, 0.82],
        [0.6, 0.82],
        [0.8, 0.5],
      ],
    ],
  },
  // Bulwark: a block inside four plates.
  'skill.bulwark': {
    kind: 'polygons',
    color: HERO_COLORS.brick,
    polygons: [
      [
        [0.34, 0.34],
        [0.66, 0.34],
        [0.66, 0.66],
        [0.34, 0.66],
      ],
      [
        [0.14, 0.08],
        [0.86, 0.08],
        [0.74, 0.22],
        [0.26, 0.22],
      ],
      [
        [0.92, 0.14],
        [0.92, 0.86],
        [0.78, 0.74],
        [0.78, 0.26],
      ],
      [
        [0.86, 0.92],
        [0.14, 0.92],
        [0.26, 0.78],
        [0.74, 0.78],
      ],
      [
        [0.08, 0.86],
        [0.08, 0.14],
        [0.22, 0.26],
        [0.22, 0.74],
      ],
    ],
  },
  // Overclock: three rising bars, the last one tipped with an arrow.
  'skill.overclock': {
    kind: 'polygons',
    color: HERO_COLORS.orbit,
    polygons: [
      [
        [0.08, 0.66],
        [0.26, 0.66],
        [0.26, 0.92],
        [0.08, 0.92],
      ],
      [
        [0.36, 0.48],
        [0.54, 0.48],
        [0.54, 0.92],
        [0.36, 0.92],
      ],
      [
        [0.76, 0.08],
        [0.96, 0.36],
        [0.85, 0.36],
        [0.85, 0.92],
        [0.67, 0.92],
        [0.67, 0.36],
        [0.56, 0.36],
      ],
    ],
  },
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

/** Keys drawn as characters: the heroes and enemies of the `characters` atlas, the bosses of `bosses`. */
export type CharacterKey =
  | `hero.${'dash' | 'brick' | 'orbit'}`
  | `enemy.${'cube' | 'chip' | 'slab'}`
  | `boss.${'anvil' | 'streak' | 'glyph'}`;

/**
 * The danger red of every boss attack warning (specs/019-bosses-anvil research.md R11): hue 0°,
 * reserved for "this will hit you".
 */
export const DANGER_RED = 0xff2020;

/**
 * How a boss attack warning is drawn in `DANGER_RED` (specs/019-bosses-anvil research.md R17):
 * contour width and alpha, fill alpha (both pulsing) and the one light at the area's centre.
 */
export const WARNING_STYLE = {
  contourWidth: 3,
  contourAlpha: 1,
  fillAlpha: 0.32,
  light: { radius: 150, intensity: 0.9 },
  /** Each of a boss's eyes while it warns a Charge: a small light of the pool. */
  eyeLight: { radius: 40, intensity: 1.2 },
} as const;

/**
 * The bosses' magenta (specs/019-bosses-anvil research.md R11): the boss health bar's fill, apart
 * from the danger red.
 */
export const BOSS_MAGENTA = 0xc040ff;

/**
 * The boss HUD (specs/019-bosses-anvil research.md R13): the alarm banner's and the boss's name's
 * font sizes in CSS pixels, the boss health bar's colours and the edge pulse's alpha, pulsing with
 * the run tick (the banner, edge band and arrow are in `DANGER_RED`).
 */
export const BOSS_HUD_STYLE = {
  bannerFontPx: 28,
  nameFontPx: 12,
  barBack: 0x2a2e3a,
  barFill: BOSS_MAGENTA,
  edgeAlpha: { low: 0.25, high: 0.6, periodTicks: 30 },
} as const;

/**
 * A boss's eyes in art pixels from its feet point, facing east (mirrored for the west): where its
 * eyes glow before a Charge (specs/019-bosses-anvil research.md R17), measured on `anvil/idle/0`.
 */
export const BOSS_EYES = {
  anvil: [
    { x: 3, y: -48 },
    { x: 14, y: -50 },
  ],
  // Streak has no eye cue; Glyph's one eye glows violet before a Beam (measured on `glyph`).
  streak: [],
  glyph: [{ x: 0, y: -44 }],
} as const satisfies Record<BossKind, readonly { x: number; y: number }[]>;

/** Streak's orange (specs/024-bosses-streak-glyph research.md R12): hue 29°, outside the red band. */
export const STREAK_ORANGE = 0xff9a3a;

/** Glyph's violet (specs/024-bosses-streak-glyph research.md R12): the beam's halo and the eye's light. */
export const GLYPH_VIOLET = 0x9a6bff;

/**
 * Glyph's Beam as drawn (specs/024-bosses-streak-glyph research.md R12): a white core and a violet
 * halo along the lane during the strike, their half widths in world units; the eye's glow and light
 * during the Beam warning.
 */
export const BEAM_STYLE = {
  core: 0xffffff,
  coreHalfWidth: 6,
  halo: GLYPH_VIOLET,
  haloAlpha: 0.55,
  eyeGlow: { core: 0xf0e8ff, size: 4, haloSize: 12 },
  eyeLight: { radius: 60, intensity: 1.4 },
} as const;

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

/**
 * Light of the field (specs/017-power-glow research.md R1, R10): the characters are lit by a dim
 * ambient light plus the lights near them (Phaser point lights); the floor is drawn darker than
 * before and each light lays an additive soft glow of its colour on it; everything else is unlit.
 */
export const LIGHTING = {
  /** Ambient light on the characters: about 0.75 of white with a slight blue cast. */
  ambient: 0xbcc0d0,
  /** Fill of each floor cell, a little darker than the page background, and its lines. */
  floorFill: 0x111218,
  floorLine: 0x1e2130,
  /** Opacity of a light's glow on the floor per unit of its intensity. */
  floorGlow: 0.35,
  /** Each hero's steady light colour. */
  heroes: HERO_COLORS,
  /** Reach of a hero's light, in world units. */
  heroRadius: 240,
  heroIntensity: 0.8,
  /** Orbit's light while Overclock runs (specs/029-hero-skills research.md R10). */
  overclockIntensity: 1.4,
  /** Height of a light over the floor as a fraction of its radius: higher gives a broader pool. */
  zNormal: 0.5,
  /**
   * Small steady lights (research.md R7): each Satellite, each Tagalong drone and Emberstep's newest
   * tile per player, in its effect's halo colour.
   */
  steady: {
    satellite: { color: 0xffc83a, radius: 56, intensity: 0.5 },
    drone: { color: 0xff3d7f, radius: 40, intensity: 0.45 },
    ember: { color: 0xff5a1f, radius: 90, intensity: 0.55 },
  },
} as const;

/** The soft round falloff texture, generated once, used only where a light fades out (R2). */
export const GLOW_TEXTURE = { key: 'effect.glowSoft', size: 64 } as const;

/** Look of one effect: a solid core, a larger additive halo, sizes in world units (research.md R16). */
export interface EffectStyle {
  readonly core: number;
  readonly halo: number;
  /** Side of the core square (particles, sparks) or thickness (arcs, tracers, beams). */
  readonly size: number;
  /** Side of the halo square around the core, or the light's radius for a flash. */
  readonly haloSize: number;
}

/** Every effect's colours and sizes, by effect kind; shatter fragments take the enemy's colours. */
export const EFFECT_STYLE = {
  boltSparks: { core: 0xffffff, halo: 0x9fd8ff, size: 4, haloSize: 10 },
  boltMuzzle: { core: 0xeef6ff, halo: 0x9fd8ff, size: 10, haloSize: 120 },
  pulseWave: { core: 0xffb27a, halo: 0xff8a3d, size: 6, haloSize: 18 },
  pulseGrid: { core: 0xff8a3d, halo: 0xff8a3d, size: 2, haloSize: 8 },
  pulseFlash: { core: 0xffb08a, halo: 0xff6a3a, size: 0, haloSize: 260 },
  satelliteGlow: { core: 0xfff1a8, halo: 0xffc83a, size: 24, haloSize: 40 },
  hopwireArc: { core: 0xffd6f6, halo: 0xff5ce1, size: 3, haloSize: 9 },
  // Thicker and brighter than Hopwire's so the forks read on a phone (slice 2 Web QA).
  forkwireArc: { core: 0xffffff, halo: 0xb07cff, size: 5, haloSize: 15 },
  stamperImpact: { core: 0xb2f5ea, halo: 0x26a69a, size: 5, haloSize: 200 },
  skimmerGlow: { core: 0xeaff8a, halo: 0xd0ff00, size: 20, haloSize: 34 },
  scatterGlow: { core: 0xb8fff5, halo: 0x1fc8b4, size: 20, haloSize: 34 },
  scatterShard: { core: 0xffffff, halo: 0x2ef5dc, size: 12, haloSize: 30 },
  quakeCrack: { core: 0xffe2a0, halo: 0xffa030, size: 3, haloSize: 9 },
  crosscutSweep: { core: 0xdce4ff, halo: 0x6f8cff, size: 10, haloSize: 22 },
  cinderFlare: { core: 0xeaf6ff, halo: 0x7ab8ff, size: 4, haloSize: 180 },
  entourageTracer: { core: 0xfff0b8, halo: 0xffc83d, size: 3, haloSize: 9 },
  swathSweep: { core: 0xb8fff0, halo: 0x00ffc8, size: 10, haloSize: 22 },
  emberFlare: { core: 0xffc06a, halo: 0xff5a1f, size: 4, haloSize: 180 },
  tagalongTracer: { core: 0xffc2d6, halo: 0xff3d7f, size: 3, haloSize: 9 },
  shatter: { core: 0xffffff, halo: 0xffffff, size: 6, haloSize: 12 },
  gemGlow: { core: 0x8cf05a, halo: 0x8cf05a, size: 10, haloSize: 28 },
  gemStreak: { core: 0xe2ffd2, halo: 0x8cf05a, size: 4, haloSize: 10 },
  levelUpBeam: { core: 0xfff6d0, halo: 0x3dd6f5, size: 24, haloSize: 240 },
  // Boss attacks (specs/019-bosses-anvil research.md R17), in the danger red: the eye glow while a
  // Charge is warned, and the burst, flash and shake of an impact.
  attackWarn: { core: 0xffd0d0, halo: DANGER_RED, size: 3, haloSize: 9 },
  attackImpact: { core: 0xffffff, halo: DANGER_RED, size: 8, haloSize: 260 },
  // Pulse's growth moment (specs/020-pulse-growth research.md R5): a bright copy of the area's edge,
  // in Pulse's edge orange, or in Plateshock's plated blue.
  pulseGrowth: { core: 0xffe0c0, halo: 0xff8a3d, size: 4, haloSize: 14 },
  plateshockGrowth: { core: 0xe6f2ff, halo: 0x9cc4f0, size: 4, haloSize: 14 },
  // Hero skills (specs/029-hero-skills research.md R10), each in its hero's color: Zip's streak,
  // Bulwark's shell (line widths) and Overclock's halos (`haloSize` is added to the object's side).
  zip: { core: 0xe2fbff, halo: HERO_COLORS.dash, size: 12, haloSize: 26 },
  bulwark: { core: 0xffe0d2, halo: HERO_COLORS.brick, size: 3, haloSize: 12 },
  overclock: { core: 0xfff3cf, halo: HERO_COLORS.orbit, size: 4, haloSize: 30 },
} as const satisfies Record<string, EffectStyle>;

/**
 * Colours of the fragments an enemy shatters into (specs/017-power-glow FR-003): its body and its
 * accent, picked from its sprite (the Cube's purples, the Chip's oranges, the Slab's stone and crack).
 */
export const SHATTER_COLORS = {
  cube: [0xa66be0, 0x6a35b0],
  chip: [0xf5973a, 0xffd36a],
  slab: [0x8ea0b8, 0xff3d9a],
  // Anvil's iron and its glowing seams.
  anvil: [0x7a8494, 0xffb347],
  // Streak's orange shard and its pale edge; Glyph's violet prism and its light facets.
  streak: [0xff9a3a, 0xffd9a8],
  glyph: [0x9a6bff, 0xd8c8ff],
} as const satisfies Record<EnemyKind, readonly [number, number]>;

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
  /** Seconds, well under 0.5 (the boss alarm and attack warning are longer by design). */
  readonly duration: number;
  /** Peak gain before the master output level, 0..1. */
  readonly gain: number;
  /** Peak gain of a burst of white noise played with the tone and decaying with it; none when left out. */
  readonly noise?: number;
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
  // Boss sounds (specs/019-bosses-anvil research.md R17): the alarm's two falling tones, a tone
  // rising over the whole 1.1 s warning, and a low thud with noise when an attack lands.
  'sound.bossAlarm': {
    kind: 'synth',
    wave: 'square',
    notes: [740, 494],
    glide: false,
    duration: 0.9,
    gain: 0.16,
  },
  'sound.attackWarn': {
    kind: 'synth',
    wave: 'triangle',
    notes: [220, 660],
    glide: true,
    duration: 1.1,
    gain: 0.14,
  },
  'sound.attackImpact': {
    kind: 'synth',
    wave: 'sine',
    notes: [110, 40],
    glide: true,
    duration: 0.35,
    gain: 0.3,
    noise: 0.18,
  },
  // Streak's and Glyph's own warning and impact (specs/024-bosses-streak-glyph research.md R13): a
  // fast whistle rising over Streak's 1.0 s path warning and a sharp crack with a short hiss; a
  // glassy chord rising note by note over Glyph's 1.1 s warning and a bright chime burst with noise.
  'sound.streakWarn': {
    kind: 'synth',
    wave: 'sawtooth',
    notes: [440, 1760],
    glide: true,
    duration: 1.0,
    gain: 0.09,
  },
  'sound.streakImpact': {
    kind: 'synth',
    wave: 'square',
    notes: [1400, 180],
    glide: true,
    duration: 0.3,
    gain: 0.16,
    noise: 0.2,
  },
  'sound.glyphWarn': {
    kind: 'synth',
    wave: 'sine',
    notes: [523, 659, 784, 1047],
    glide: false,
    duration: 1.1,
    gain: 0.14,
  },
  'sound.glyphImpact': {
    kind: 'synth',
    wave: 'triangle',
    notes: [1568, 2093, 1319],
    glide: false,
    duration: 0.4,
    gain: 0.22,
    noise: 0.12,
  },
  // Hero skills (specs/029-hero-skills research.md R10): Zip's quick whoosh up, Bulwark's low plate
  // clank and Overclock's climbing steps.
  'sound.zip': {
    kind: 'synth',
    wave: 'triangle',
    notes: [350, 1250, 900],
    glide: true,
    duration: 0.16,
    gain: 0.18,
    noise: 0.06,
  },
  'sound.bulwark': {
    kind: 'synth',
    wave: 'square',
    notes: [147, 110, 220],
    glide: false,
    duration: 0.36,
    gain: 0.13,
    noise: 0.05,
  },
  'sound.overclock': {
    kind: 'synth',
    wave: 'sawtooth',
    notes: [294, 370, 440, 587, 740],
    glide: false,
    duration: 0.32,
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
