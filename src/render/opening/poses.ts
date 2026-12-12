import {
  type CharacterKey,
  DANGER_RED,
  EFFECT_STYLE,
  LIGHTING,
  SHATTER_COLORS,
  type SpriteVisual,
  UI_COLORS,
  VISUALS,
  WARNING_STYLE,
} from '../../assets/manifest';
import type { HeroKind } from '../../core/types';
import {
  BOSS_WARNING_REACH,
  type OpeningLayout,
  type PanelPlace,
  type Spot,
} from '../../ui/openingLayout';
import { bossBanner, bossName, HERO_TEXT, TEXT } from '../../ui/text';
import { IDLE_FPS } from '../characterView';
import { WARNING_DASH, WARNING_GAP } from '../warningShape';
import { ACCENT_BRACE, BEAT, BEAT_ORIGIN, OPENING_LENGTH, type Shot, SHOTS } from './shots';

/**
 * The opening's shots posed as pure functions of the opening's time and the layout
 * (specs/025-title-opening research.md R6, data-model.md `Pose`): where each character stands, which
 * frame it shows, and the flat shapes and texts drawn by code. A shot always returns the same number
 * of characters and texts, hidden ones included, so its Phaser objects are built once at its cut
 * (`draw.ts`). No Phaser here: unit-tested in tests/ui/openingLayout.test.ts.
 */

/** Most characters the opening draws at once (FR-007). */
export const MAX_CHARACTERS = 40;

/** Frames per second of a running character. */
const RUN_FPS = 12;

export interface CharacterPose {
  readonly key: CharacterKey;
  readonly frame: string;
  readonly animation: 'walk' | 'idle';
  readonly frameRate: number;
  /** Where the sprite's origin (its manifest anchor) is placed, whole CSS px. */
  readonly x: number;
  readonly y: number;
  /** The layout's whole scale for its group. */
  readonly scale: number;
  readonly flipX: boolean;
  readonly alpha: number;
  readonly visible: boolean;
}

/** A flat shape drawn by code, under the characters (`back`) or over them (`front`). */
export type ShapePose =
  | {
      readonly kind: 'rect';
      readonly layer: 'back' | 'front';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly color: number;
      readonly alpha: number;
    }
  | {
      readonly kind: 'poly';
      readonly layer: 'back' | 'front';
      readonly points: readonly Spot[];
      readonly color: number;
      readonly alpha: number;
      /** A filled polygon when 0, else a line of that width. */
      readonly lineWidth: number;
      readonly closed: boolean;
    };

export interface TextPose {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly originX: number;
  readonly originY: number;
  readonly size: number;
  readonly color: number;
  readonly bold: boolean;
  /** Word wrap width in px; 0 for none. */
  readonly wrap: number;
  readonly align: 'left' | 'center';
  readonly alpha: number;
  readonly scale: number;
  readonly visible: boolean;
  readonly stroke?: { readonly color: number; readonly width: number };
  readonly shadow?: { readonly color: number; readonly offset: number };
}

export interface Pose {
  readonly characters: readonly CharacterPose[];
  readonly shapes: readonly ShapePose[];
  readonly texts: readonly TextPose[];
}

const WHITE = 0xffffff;
const TEXT_WHITE = 0xf5f7fa;
/** The speed lines' pale blue-white, Bolt's colour. */
const SPEED_LINE = VISUALS['projectile.bolt'].color;
const HEROES: readonly HeroKind[] = ['dash', 'brick', 'orbit'];

/** A view-only value in [0, 1) from an index and a salt (no randomness: the same every opening). */
export function noise(i: number, salt: number): number {
  let h = Math.imul(i + 1, 374761393) ^ Math.imul(salt + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Share of `duration` gone since `at`, from 0 to 1. */
function progress(time: number, at: number, duration: number): number {
  return clamp01((time - at) / duration);
}

/** Eases out (fast start, soft landing). */
function easeOut(p: number): number {
  const q = 1 - p;
  return 1 - q * q * q;
}

/** Positive remainder. */
function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

/** Brightness on the beat: 1 on each beat, falling to 0 just before the next. */
function onBeat(time: number): number {
  return 1 - mod(time - BEAT_ORIGIN, BEAT) / BEAT;
}

function sprite(key: CharacterKey): SpriteVisual {
  return VISUALS[key];
}

function walkFrame(key: CharacterKey, time: number, offset: number): string {
  const visual = sprite(key);
  const frames = visual.walk?.frames ?? [visual.still];
  return frames[Math.floor(time * RUN_FPS + offset) % frames.length]!;
}

function idleFrame(key: CharacterKey, time: number): string {
  const visual = sprite(key);
  const frames = visual.idle?.frames ?? [visual.still];
  return frames[Math.floor(time * IDLE_FPS) % frames.length]!;
}

function character(
  key: CharacterKey,
  x: number,
  y: number,
  scale: number,
  time: number,
  options: {
    readonly run?: boolean;
    readonly offset?: number;
    readonly flipX?: boolean;
    readonly visible?: boolean;
    readonly alpha?: number;
  } = {},
): CharacterPose {
  const run = options.run ?? false;
  return {
    key,
    frame: run ? walkFrame(key, time, options.offset ?? 0) : idleFrame(key, time),
    animation: run ? 'walk' : 'idle',
    frameRate: run ? RUN_FPS : IDLE_FPS,
    x: Math.round(x),
    y: Math.round(y),
    scale,
    flipX: options.flipX ?? false,
    alpha: options.alpha ?? 1,
    visible: options.visible ?? true,
  };
}

function rect(
  layer: 'back' | 'front',
  x: number,
  y: number,
  width: number,
  height: number,
  color: number,
  alpha: number,
): ShapePose {
  return { kind: 'rect', layer, x, y, width, height, color, alpha };
}

function poly(
  layer: 'back' | 'front',
  points: readonly Spot[],
  color: number,
  alpha: number,
  lineWidth: number,
  closed: boolean,
): ShapePose {
  return { kind: 'poly', layer, points, color, alpha, lineWidth, closed };
}

function text(
  value: string,
  x: number,
  y: number,
  size: number,
  options: Partial<Omit<TextPose, 'text' | 'x' | 'y' | 'size'>> = {},
): TextPose {
  return {
    text: value,
    x: Math.round(x),
    y: Math.round(y),
    originX: 0.5,
    originY: 0.5,
    size,
    color: TEXT_WHITE,
    bold: true,
    wrap: 0,
    align: 'center',
    alpha: 1,
    scale: 1,
    visible: true,
    ...options,
  };
}

function heroKey(hero: HeroKind): CharacterKey {
  return `hero.${hero}`;
}

/** Horizontal speed lines sweeping left over the whole screen. */
function speedLines(
  layout: OpeningLayout,
  time: number,
  count: number,
  color: number,
  alpha: number,
): ShapePose[] {
  const { width, height } = layout;
  return Array.from({ length: count }, (_, i) => {
    const length = width * (0.1 + 0.25 * noise(i, 2));
    const speed = width * (1.5 + noise(i, 3));
    const x = width - mod(time * speed + noise(i, 4) * (width + length), width + length);
    const y = Math.round(height * (0.03 + 0.94 * noise(i, 1)));
    return rect('back', Math.round(x), y, Math.round(length), 2, color, alpha);
  });
}

// --- 1. horde --------------------------------------------------------------------------------

const HORDE_KINDS: readonly CharacterKey[] = [
  'enemy.cube',
  'enemy.chip',
  'enemy.cube',
  'enemy.slab',
  'enemy.chip',
  'enemy.cube',
];
const HORDE_SIZE = 36;
/** The horde starts rushing on the first downbeat. */
const RUSH = BEAT_ORIGIN;

function poseHorde(time: number, layout: OpeningLayout): Pose {
  const { width, height } = layout;
  const s = layout.scales.hordeEnemy;
  const margin = 64 * s;
  const span = width + 2 * margin;
  const run = Math.max(0, time - RUSH);
  const characters = Array.from({ length: HORDE_SIZE }, (_, i) => {
    const key = HORDE_KINDS[i % HORDE_KINDS.length]!;
    const speed = width * (0.35 + 0.3 * noise(i, 6));
    const gone = speed * run - noise(i, 7) * span * 1.2;
    const x = width + margin - mod(gone, span);
    const y = height * 0.14 + noise(i, 5) * height * 0.82;
    return character(key, x, y, s, time, {
      run: true,
      offset: i,
      flipX: true,
      visible: gone >= 0,
    });
  });
  const fade = progress(time, 0, RUSH);
  return {
    characters,
    shapes: speedLines(layout, time, 22, SPEED_LINE, 0.3 * fade),
    texts: [],
  };
}

// --- 2. burst --------------------------------------------------------------------------------

function poseBurst(shot: Shot, time: number, layout: OpeningLayout): Pose {
  const { width, height } = layout;
  const cx = width / 2;
  const cy = height / 2;
  const reach = Math.sqrt(width * width + height * height) / 2;
  const p = progress(time, shot.start, shot.end - shot.start);
  const style = EFFECT_STYLE.levelUpBeam;
  const shapes: ShapePose[] = speedLines(layout, time, 22, SPEED_LINE, 0.3 * (1 - p));
  const glow = reach * p * p * p;
  const core = [
    { x: cx, y: cy - glow },
    { x: cx + glow, y: cy },
    { x: cx, y: cy + glow },
    { x: cx - glow, y: cy },
  ];
  shapes.push(poly('back', core, style.halo, 0.3, 0, true));
  // Nested blocky diamonds growing from the centre.
  for (let j = 0; j < 5; j++) {
    const r = reach * p * p * (1 - j * 0.16);
    if (r <= 0) continue;
    const points = [
      { x: cx, y: cy - r },
      { x: cx + r, y: cy },
      { x: cx, y: cy + r },
      { x: cx - r, y: cy },
    ];
    shapes.push(
      poly('back', points, j % 2 === 0 ? style.halo : style.core, 0.35 + 0.65 * p, 6, true),
    );
  }
  // Rays, turning slowly.
  for (let j = 0; j < 16; j++) {
    const angle = (j / 16) * 2 * Math.PI + p * 0.6;
    const inner = reach * 0.1 * p;
    const outer = reach * p * (0.6 + 0.4 * noise(j, 10));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    shapes.push(
      poly(
        'back',
        [
          { x: cx + cos * inner, y: cy + sin * inner },
          { x: cx + cos * outer, y: cy + sin * outer },
        ],
        style.core,
        p,
        3,
        false,
      ),
    );
  }
  return { characters: [], shapes, texts: [] };
}

// --- 3 to 6. panels --------------------------------------------------------------------------

/** One hero's panel, its hero and its card, slid by (dx, dy). */
function posePanel(
  place: PanelPlace,
  time: number,
  scale: number,
  dx: number,
  dy: number,
  shown: boolean,
  card: { readonly alpha: number; readonly dy: number; readonly weapon: boolean },
): { characters: CharacterPose[]; shapes: ShapePose[]; texts: TextPose[] } {
  const color = LIGHTING.heroes[place.hero];
  const quad = place.quad.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
  const shapes: ShapePose[] = shown
    ? [
        poly('back', quad, color, 0.9, 0, true),
        poly('back', [quad[0]!, quad[1]!], WHITE, 0.85, 4, false),
        poly('back', [quad[3]!, quad[2]!], WHITE, 0.85, 4, false),
      ]
    : [];
  const c = place.card;
  const cardShown = shown && card.alpha > 0;
  if (cardShown) {
    shapes.push(
      rect(
        'front',
        c.x + dx,
        c.y + dy + card.dy,
        c.width,
        c.height,
        UI_COLORS.card,
        0.88 * card.alpha,
      ),
    );
  }
  const name = HERO_TEXT[place.hero].name.toUpperCase();
  const pad = Math.round(place.nameSize * 0.4);
  const texts: TextPose[] = card.weapon
    ? [
        text(name, c.x + dx + pad, c.y + dy + card.dy + pad, place.nameSize, {
          originX: 0,
          originY: 0,
          align: 'left',
          color,
          alpha: card.alpha,
          visible: cardShown,
        }),
        text(
          HERO_TEXT[place.hero].weapon,
          c.x + dx + pad,
          c.y + dy + card.dy + pad + place.nameSize * 1.3,
          place.weaponSize,
          {
            originX: 0,
            originY: 0,
            align: 'left',
            bold: false,
            wrap: Math.max(1, c.width - 2 * pad),
            alpha: card.alpha,
            visible: cardShown,
          },
        ),
      ]
    : [
        text(name, c.x + c.width / 2 + dx, c.y + c.height / 2 + dy + card.dy, place.nameSize, {
          alpha: card.alpha,
          visible: cardShown,
          stroke: { color: UI_COLORS.overlay, width: Math.max(2, Math.round(place.nameSize / 8)) },
        }),
      ];
  return {
    characters: [
      character(heroKey(place.hero), place.feet.x + dx, place.feet.y + dy, scale, time, {
        visible: shown,
      }),
    ],
    shapes,
    texts,
  };
}

function hitAt(shot: Shot, kind: string): number {
  return shot.hits.find((h) => h.kind === kind)?.at ?? shot.start;
}

function poseSingle(shot: Shot, hero: HeroKind, time: number, layout: OpeningLayout): Pose {
  const panelAt = hitAt(shot, 'panel');
  const cardAt = hitAt(shot, 'card');
  const side = hero === 'brick' ? -1 : 1;
  const dx = Math.round((1 - easeOut(progress(time, panelAt, 0.25))) * layout.width * side);
  const cardP = progress(time, cardAt, 0.2);
  const panel = posePanel(
    layout.panels[hero],
    time,
    layout.scales.panelHero,
    dx,
    0,
    time >= panelAt,
    {
      alpha: time >= cardAt ? cardP : 0,
      dy: Math.round((1 - easeOut(cardP)) * 24),
      weapon: true,
    },
  );
  return {
    characters: panel.characters,
    shapes: [...speedLines(layout, time, 14, LIGHTING.heroes[hero], 0.35), ...panel.shapes],
    texts: panel.texts,
  };
}

function poseTrio(shot: Shot, time: number, layout: OpeningLayout): Pose {
  const landings = shot.hits.filter((h) => h.kind === 'panel').map((h) => h.at);
  const parts = layout.trio.map((place, i) => {
    const at = landings[i] ?? shot.start;
    const p = easeOut(progress(time, at, 0.25));
    const side = i % 2 === 0 ? 1 : -1;
    const dx = layout.portrait ? Math.round((1 - p) * layout.width * side) : 0;
    const dy = layout.portrait ? 0 : Math.round((1 - p) * layout.height * side);
    return posePanel(place, time, layout.scales.trioHero, dx, dy, time >= at, {
      alpha: time >= at ? p : 0,
      dy: 0,
      weapon: false,
    });
  });
  return {
    characters: parts.flatMap((part) => part.characters),
    shapes: [
      ...speedLines(layout, time, 14, SPEED_LINE, 0.2),
      ...parts.flatMap((part) => part.shapes),
    ],
    texts: parts.flatMap((part) => part.texts),
  };
}

// --- 7. chase --------------------------------------------------------------------------------

const CHASERS = 12;
/** Seconds a Bolt flies before it hits; seconds a broken enemy's pieces fly. */
const BOLT_FLIGHT = 0.2;
const SHATTER_TIME = 0.4;

/** Pieces of a broken enemy flying out from its centre. */
function shatter(
  kind: 'cube' | 'chip' | 'slab',
  cx: number,
  cy: number,
  p: number,
  size: number,
  salt: number,
): ShapePose[] {
  const colors = SHATTER_COLORS[kind];
  return Array.from({ length: 6 }, (_, j) => {
    const angle = (j / 6) * 2 * Math.PI + noise(salt, j) * 0.8;
    const dist = size * 4 * easeOut(p);
    const side = Math.max(2, Math.round(size * (1 - p)));
    const x = cx + Math.cos(angle) * dist - side / 2;
    const y = cy + Math.sin(angle) * dist - side / 2;
    return rect('front', Math.round(x), Math.round(y), side, side, colors[j % 2]!, 1 - p);
  });
}

function enemyKind(key: CharacterKey): 'cube' | 'chip' | 'slab' {
  return key === 'enemy.chip' ? 'chip' : key === 'enemy.slab' ? 'slab' : 'cube';
}

function poseChase(shot: Shot, time: number, layout: OpeningLayout): Pose {
  const { width, height } = layout;
  const sh = layout.scales.hero;
  const se = layout.scales.hordeEnemy;
  const local = time - shot.start;
  const dashX = width * 0.72;
  const dashY = height * 0.58;
  const dash = character('hero.dash', dashX, dashY, sh, time, { run: true });
  const handY = dashY - 16 * sh;
  const bolts = shot.hits.filter((h) => h.kind === 'bolt').map((h) => h.at);
  const shapes: ShapePose[] = speedLines(layout, time, 18, SPEED_LINE, 0.3);
  const characters: CharacterPose[] = [];
  for (let i = 0; i < CHASERS; i++) {
    const key: CharacterKey = i % 3 === 1 ? 'enemy.chip' : 'enemy.cube';
    const x = width * (0.05 + 0.42 * noise(i, 8)) + local * width * 0.02;
    const y = height * (0.3 + 0.5 * noise(i, 9));
    const centreY = y - 14 * se;
    // The i-th Bolt hits the i-th chaser; the four last chasers keep running.
    const at = bolts[i];
    const hitTime = at === undefined ? Infinity : at + BOLT_FLIGHT;
    if (at !== undefined && time >= at && time < hitTime) {
      const p = (time - at) / BOLT_FLIGHT;
      const bx = dashX + (x - dashX) * p;
      const by = handY + (centreY - handY) * p;
      // A bright dart with a short blue trail back toward Dash.
      const size = 8 * sh;
      const trail = { x: bx + (dashX - x) * 0.12, y: by + (handY - centreY) * 0.12 };
      shapes.push(
        poly(
          'front',
          [trail, { x: bx, y: by }],
          EFFECT_STYLE.boltSparks.halo,
          0.8,
          size / 2,
          false,
        ),
      );
      shapes.push(rect('front', bx - size / 2, by - size / 4, size, size / 2, SPEED_LINE, 1));
    }
    if (time >= hitTime && time < hitTime + SHATTER_TIME) {
      shapes.push(
        ...shatter(enemyKind(key), x, centreY, (time - hitTime) / SHATTER_TIME, 6 * se, i),
      );
    }
    characters.push(
      character(key, x, y, se, time, { run: true, offset: i, visible: time < hitTime }),
    );
  }
  characters.push(dash);
  return { characters, shapes, texts: [] };
}

// --- 8. clear --------------------------------------------------------------------------------

const CLEAR_HORDE = 28;
const WAVE_GROW = 0.5;

function poseClear(shot: Shot, time: number, layout: OpeningLayout): Pose {
  const { width, height, portrait } = layout;
  const sh = layout.scales.hero;
  const se = layout.scales.hordeEnemy;
  const brickX = width / 2;
  const brickY = height * 0.62;
  const braced = time >= ACCENT_BRACE;
  const waveAt = hitAt(shot, 'wave');
  // Brick shudders between the brace and the wave.
  const shudder = braced && time < waveAt ? (Math.floor(time * 30) % 2 === 0 ? -1 : 1) : 0;
  const brick = character('hero.brick', brickX + shudder, brickY, sh, time);
  const orbitX = width * (portrait ? 0.72 : 0.8);
  const orbitY = height * (portrait ? 0.3 : 0.34);
  const orbit = character('hero.orbit', orbitX, orbitY, sh, time);
  const maxHalf = Math.max(width, height);
  const half = time >= waveAt ? maxHalf * easeOut(progress(time, waveAt, WAVE_GROW)) : 0;
  const reachedAt = (dist: number): number => {
    // When the wave's edge, growing as easeOut, reaches `dist`; Infinity if it never does.
    if (dist >= maxHalf) return Infinity;
    // Invert easeOut: p = 1 − cbrt(1 − d / max).
    const q = Math.cbrt(1 - dist / maxHalf);
    return waveAt + (1 - q) * WAVE_GROW;
  };
  const shapes: ShapePose[] = [];
  const pulse = EFFECT_STYLE.pulseWave;
  const bodyY = brickY - 28 * sh;
  // The brace: a square of Pulse's grid closing in on Brick, then glowing until the wave.
  const braceFrom = ACCENT_BRACE - BEAT;
  if (time >= braceFrom && time < waveAt) {
    const p = easeOut(progress(time, braceFrom, BEAT));
    const side = 56 * sh * (2.2 - 1.2 * p);
    shapes.push(
      poly(
        'back',
        [
          { x: brickX - side / 2, y: bodyY - side / 2 },
          { x: brickX + side / 2, y: bodyY - side / 2 },
          { x: brickX + side / 2, y: bodyY + side / 2 },
          { x: brickX - side / 2, y: bodyY + side / 2 },
        ],
        EFFECT_STYLE.pulseGrid.core,
        braced ? 0.6 + 0.4 * onBeat(time) : p,
        4,
        true,
      ),
    );
  }
  if (time >= waveAt) {
    const fade = 1 - progress(time, waveAt + WAVE_GROW, 0.5);
    const color = VISUALS['effect.pulse'].color;
    shapes.push(rect('back', brickX - half, bodyY - half, half * 2, half * 2, color, 0.3 * fade));
    shapes.push(
      poly(
        'front',
        [
          { x: brickX - half, y: bodyY - half },
          { x: brickX + half, y: bodyY - half },
          { x: brickX + half, y: bodyY + half },
          { x: brickX - half, y: bodyY + half },
        ],
        pulse.core,
        fade,
        8,
        true,
      ),
    );
  }
  const characters: CharacterPose[] = [];
  const close = 1 - 0.15 * progress(time, shot.start, waveAt - shot.start);
  for (let i = 0; i < CLEAR_HORDE; i++) {
    const key = HORDE_KINDS[i % HORDE_KINDS.length]!;
    const angle = (i / CLEAR_HORDE) * 2 * Math.PI + noise(i, 13) * 0.3;
    const reach = (0.42 + 0.55 * noise(i, 14)) * close;
    const x = brickX + Math.cos(angle) * width * 0.46 * reach;
    const y = brickY + Math.sin(angle) * height * 0.42 * reach;
    const centreY = y - 14 * se;
    const dist = Math.max(Math.abs(x - brickX), Math.abs(centreY - bodyY));
    const hit = reachedAt(dist);
    if (time >= hit && time < hit + SHATTER_TIME) {
      shapes.push(
        ...shatter(enemyKind(key), x, centreY, (time - hit) / SHATTER_TIME, 6 * se, i + 40),
      );
    }
    characters.push(
      character(key, x, y, se, time, {
        run: true,
        offset: i,
        flipX: x > brickX,
        visible: time < hit,
      }),
    );
  }
  // Orbit's two satellites circling it.
  const sat = VISUALS['weapon.satellite'].color;
  const satSize = Math.round(12 * sh);
  const radius = 34 * sh;
  const orbitBodyY = orbitY - 18 * sh;
  for (let j = 0; j < 2; j++) {
    const angle = time * 2 * Math.PI * 0.8 + j * Math.PI;
    const x = orbitX + Math.cos(angle) * radius - satSize / 2;
    const y = orbitBodyY + Math.sin(angle) * radius * 0.6 - satSize / 2;
    shapes.push(rect('front', Math.round(x), Math.round(y), satSize, satSize, sat, 1));
  }
  characters.push(orbit, brick);
  return { characters, shapes, texts: [] };
}

// --- 9. bosses -------------------------------------------------------------------------------

const RISE = 0.8;
const WARN_FILL = 1;

/** A dashed ellipse contour: dashes of `WARNING_DASH`, gaps of `WARNING_GAP`, scaled by `k`. */
function dashedEllipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  k: number,
  alpha: number,
  lineWidth: number,
): ShapePose[] {
  // Ramanujan's perimeter, enough for spacing dashes.
  const h = ((rx - ry) * (rx - ry)) / ((rx + ry) * (rx + ry));
  const perimeter = Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  const step = (WARNING_DASH + WARNING_GAP) * k;
  const n = Math.max(12, Math.round(perimeter / step));
  const dash = WARNING_DASH / (WARNING_DASH + WARNING_GAP);
  return Array.from({ length: n }, (_, j) => {
    const a0 = (j / n) * 2 * Math.PI;
    const a1 = ((j + dash) / n) * 2 * Math.PI;
    const am = (a0 + a1) / 2;
    const points = [a0, am, a1].map((a) => ({
      x: cx + Math.cos(a) * rx,
      y: cy + Math.sin(a) * ry,
    }));
    return poly('back', points, DANGER_RED, alpha, lineWidth, false);
  });
}

function ellipsePoints(cx: number, cy: number, rx: number, ry: number): Spot[] {
  return Array.from({ length: 24 }, (_, j) => {
    const a = (j / 24) * 2 * Math.PI;
    return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
  });
}

function poseBosses(shot: Shot, time: number, layout: OpeningLayout): Pose {
  const reveals = shot.hits.filter((h) => h.kind === 'reveal');
  const s = layout.scales.boss;
  const k = Math.max(1, s / 2);
  const shapes: ShapePose[] = [];
  const texts: TextPose[] = [];
  const characters = layout.bosses.map((place) => {
    const at = reveals.find((h) => h.who === place.kind)?.at ?? shot.start;
    const shown = time >= at;
    const p = easeOut(progress(time, at, RISE));
    const lift = Math.round((1 - p) * (layout.height - place.rect.y));
    const r = place.rect;
    if (shown) {
      const cx = r.x + r.width / 2;
      const rx = r.width * BOSS_WARNING_REACH;
      const ry = Math.max(8, r.width * 0.14);
      const cy = r.y + r.height - ry * 0.6;
      const fill = easeOut(progress(time, at, WARN_FILL));
      const pulse = 0.6 + 0.4 * onBeat(time);
      if (fill > 0) {
        shapes.push(
          poly(
            'back',
            ellipsePoints(cx, cy, rx * fill, ry * fill),
            DANGER_RED,
            WARNING_STYLE.fillAlpha * pulse,
            0,
            true,
          ),
        );
      }
      shapes.push(
        ...dashedEllipse(
          cx,
          cy,
          rx,
          ry,
          k,
          WARNING_STYLE.contourAlpha * pulse,
          WARNING_STYLE.contourWidth * k,
        ),
      );
    }
    const banner = place.banner;
    const bannerP = progress(time, at, 0.15);
    texts.push(
      text(
        bossBanner(bossName(place.kind)),
        banner.x + banner.width / 2,
        banner.y + banner.height / 2,
        place.bannerSize,
        {
          color: DANGER_RED,
          alpha: bannerP,
          scale: 1 + 0.4 * (1 - bannerP),
          visible: shown,
          stroke: {
            color: UI_COLORS.overlay,
            width: Math.max(2, Math.round(place.bannerSize / 7)),
          },
        },
      ),
    );
    return character(`boss.${place.kind}`, place.feet.x, place.feet.y + lift, s, time, {
      visible: shown,
    });
  });
  return { characters, shapes, texts };
}

// --- 10. logo --------------------------------------------------------------------------------

const SLAM = 0.15;
const LIGHTNING_TIME = 0.3;

function poseLogo(
  shot: Shot,
  time: number,
  layout: OpeningLayout,
  promptLine: string = TEXT.openingPrompt,
): Pose {
  const { width } = layout;
  const slamAt = hitAt(shot, 'slam');
  const promptAt = hitAt(shot, 'prompt');
  const logo = layout.logo;
  const logoCy = logo.rect.y + logo.rect.height / 2;
  const shapes: ShapePose[] = [];
  const colors = HEROES.map((hero) => LIGHTING.heroes[hero]);
  shot.hits
    .filter((h) => h.kind === 'lightning')
    .forEach((h, n) => {
      if (time < h.at || time >= h.at + LIGHTNING_TIME) return;
      const alpha = 1 - (time - h.at) / LIGHTNING_TIME;
      const x0 = width * (0.08 + 0.84 * noise(n, 11));
      const end = logoCy + (noise(n, 15) - 0.5) * logo.rect.height;
      const points = Array.from({ length: 8 }, (_, j) => ({
        x: x0 + (j === 0 ? 0 : (noise(n * 8 + j, 12) - 0.5) * width * 0.12),
        y: (end * j) / 7,
      }));
      const color = colors[n % colors.length]!;
      shapes.push(poly('front', points, color, 0.35 * alpha, 12, false));
      shapes.push(poly('front', points, color, alpha, 4, false));
      shapes.push(poly('front', points, WHITE, alpha, 1.5, false));
    });
  const slamP = progress(time, slamAt, SLAM);
  const title = TEXT.title.toUpperCase();
  const logoText = text(
    logo.lines > 1 ? title.replace(' ', '\n') : title,
    width / 2,
    logoCy,
    logo.size,
    {
      color: LIGHTING.heroes.orbit,
      scale: 1 + 1.2 * (1 - easeOut(slamP)),
      alpha: Math.min(1, slamP * 3),
      visible: time >= slamAt,
      stroke: { color: LIGHTING.heroes.dash, width: Math.max(2, Math.round(logo.size * 0.06)) },
      shadow: { color: LIGHTING.heroes.brick, offset: Math.max(2, Math.round(logo.size * 0.07)) },
    },
  );
  const prompt = layout.prompt;
  const promptText = text(
    promptLine,
    width / 2,
    prompt.rect.y + prompt.rect.height / 2,
    prompt.size,
    {
      alpha: 0.55 + 0.45 * onBeat(time),
      visible: time >= promptAt,
    },
  );
  const characters = HEROES.map((hero, i) => {
    const feet = layout.logoHeroes[i]!;
    const at = slamAt + i * BEAT;
    const p = easeOut(progress(time, at, 0.2));
    return character(heroKey(hero), feet.x, feet.y + (1 - p) * 40, layout.scales.logoHero, time, {
      visible: time >= at,
      alpha: p,
    });
  });
  return { characters, shapes, texts: [logoText, promptText] };
}

/**
 * The title screen's held frame (specs/028-opening-first research.md R2): the logo shot at the
 * opening's end, when its lightning, flashes and slam are over. It never advances.
 * `prompt` is drawn in the prompt's place (specs/032-opening-sound FR-007).
 */
export function holdPose(layout: OpeningLayout, prompt: string = TEXT.openingPrompt): Pose {
  return poseLogo(SHOTS[SHOTS.length - 1]!, OPENING_LENGTH, layout, prompt);
}

/** The pose of `shot` at `time` seconds since the opening started. */
export function poseShot(shot: Shot, time: number, layout: OpeningLayout): Pose {
  switch (shot.name) {
    case 'horde':
      return poseHorde(time, layout);
    case 'burst':
      return poseBurst(shot, time, layout);
    case 'dash':
    case 'brick':
    case 'orbit':
      return poseSingle(shot, shot.name, time, layout);
    case 'trio':
      return poseTrio(shot, time, layout);
    case 'chase':
      return poseChase(shot, time, layout);
    case 'clear':
      return poseClear(shot, time, layout);
    case 'bosses':
      return poseBosses(shot, time, layout);
    case 'logo':
      return poseLogo(shot, time, layout);
  }
}
