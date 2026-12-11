import { type CharacterKey, type SpriteVisual, VISUALS } from '../assets/manifest';
import { TICKS_PER_SECOND } from '../core/balance';
import { isBossKind } from '../core/enemies';
import { TURN } from '../core/trig';
import type { EnemyKind, HeroKind } from '../core/types';

/**
 * How the heroes and enemies are animated, as pure view rules over run ticks (specs/013-pixel-art
 * research.md R4): walk or idle, the frame shown, which side a character faces. The memory is
 * advanced once per new run tick, so frames hold while the run does not advance (paused, an offer,
 * the results). No Phaser here: unit-tested in tests/render/characterView.test.ts.
 */

/** Idle animation rate, frames per second. */
export const IDLE_FPS = 5;
/** World units walked per walk frame: walk fps = speed per tick × 60 / 15 = speed × 4. */
export const WALK_UNITS_PER_FRAME = 15;
export const WALK_FPS_MIN = 6;
export const WALK_FPS_MAX = 14;
/** An enemy turns only once the nearest hero is more than this many units to its other side. */
export const FACING_DEAD_ZONE = 4;
/** A floating sprite's bob (Glyph, specs/024-bosses-streak-glyph research.md R12): ±px per period. */
export const FLOAT_BOB = 3;
export const FLOAT_PERIOD_TICKS = 90;

/** The vertical offset in px of a floating sprite's image at run time `at` (view only). */
export function floatOffset(at: number): number {
  return FLOAT_BOB * Math.sin((2 * Math.PI * at) / FLOAT_PERIOD_TICKS);
}

/** One character as the view remembers it (data-model.md DrawnCharacter). */
export interface DrawnCharacter {
  /** Mirrored: the art faces right, so a mirrored character faces left. */
  flipX: boolean;
  /**
   * Rotation in degrees, clockwise on screen from the art's right-facing direction; only a sprite
   * with `rotate` (Streak, specs/024-bosses-streak-glyph research.md R12) turns, every other is 0.
   */
  angle: number;
  animation: 'walk' | 'idle';
  /** Frames elapsed in the current animation. */
  phase: number;
  /** Frames per second of the current animation. */
  frameRate: number;
  /** Health at the last applied tick. */
  lastHealth: number;
  /** Run tick of the last health drop, or null. */
  lastDrop: number | null;
  /** Last run tick applied. */
  tick: number;
}

/** A character of the run as the rules read it. */
export interface CharacterState {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly px: number;
  readonly py: number;
  readonly health: number;
}

/** The parts of the run state the rules read. */
export interface ViewState {
  readonly tick: number;
  readonly players: readonly (CharacterState & { readonly hero: HeroKind })[];
  readonly enemies: readonly (CharacterState & { readonly kind: EnemyKind })[];
  /** Boss warnings: a rotating boss faces its path's first lane while it warns. */
  readonly warnings?: readonly {
    readonly boss: number;
    readonly shape: string;
    readonly angle: number | null;
  }[];
}

/** The view memory of every character alive, by id; heroes and enemies apart (ids may repeat). */
export interface CharacterMemory {
  readonly heroes: Map<number, DrawnCharacter>;
  readonly enemies: Map<number, DrawnCharacter>;
  /** Last run tick applied, or null before the first. */
  tick: number | null;
}

export function createCharacterMemory(): CharacterMemory {
  return { heroes: new Map(), enemies: new Map(), tick: null };
}

/** Forgets every character (a new run). */
export function resetCharacterMemory(memory: CharacterMemory): void {
  memory.heroes.clear();
  memory.enemies.clear();
  memory.tick = null;
}

/** Walk rate for a step of `dist` world units in one tick. */
export function walkRate(dist: number): number {
  const rate = (dist * TICKS_PER_SECOND) / WALK_UNITS_PER_FRAME;
  return Math.min(WALK_FPS_MAX, Math.max(WALK_FPS_MIN, rate));
}

function frameCount(visual: SpriteVisual, animation: 'walk' | 'idle'): number {
  return visual[animation]?.frames.length ?? 1;
}

/**
 * Advances one character's memory to `tick` (`ticks` run ticks after the last applied one):
 * animation and rate from its last step, the start frame `id mod count` on an animation change,
 * otherwise `phase += rate / 60` per tick; health drops remembered.
 */
function advance(
  memory: Map<number, DrawnCharacter>,
  c: CharacterState,
  visual: SpriteVisual,
  tick: number,
  ticks: number,
): DrawnCharacter {
  const dx = c.x - c.px;
  const dy = c.y - c.py;
  const animation = dx !== 0 || dy !== 0 ? 'walk' : 'idle';
  const frameRate = animation === 'walk' ? walkRate(Math.sqrt(dx * dx + dy * dy)) : IDLE_FPS;
  const known = memory.get(c.id);
  if (known === undefined) {
    const drawn: DrawnCharacter = {
      flipX: false,
      angle: 0,
      animation,
      phase: c.id % frameCount(visual, animation),
      frameRate,
      lastHealth: c.health,
      lastDrop: null,
      tick,
    };
    memory.set(c.id, drawn);
    return drawn;
  }
  if (known.animation !== animation) {
    known.animation = animation;
    known.phase = c.id % frameCount(visual, animation);
  } else {
    known.phase += (frameRate / TICKS_PER_SECOND) * ticks;
  }
  known.frameRate = frameRate;
  if (c.health < known.lastHealth) known.lastDrop = tick;
  known.lastHealth = c.health;
  known.tick = tick;
  return known;
}

/** Drops the memory of ids no longer in `alive`. */
function forgetGone(memory: Map<number, DrawnCharacter>, alive: readonly { id: number }[]): void {
  if (memory.size === alive.length) return;
  const ids = new Set(alive.map((c) => c.id));
  for (const id of memory.keys()) if (!ids.has(id)) memory.delete(id);
}

/**
 * Applies the run's current tick to `memory` once: nothing changes while the tick stands still.
 * Heroes face the way they last moved sideways; an enemy faces the nearest living hero (by squared
 * distance, ties to the lower player id) once that hero is more than `FACING_DEAD_ZONE` units to
 * its other side, so crowd shoves never flip it.
 */
export function applyTick(memory: CharacterMemory, state: ViewState): void {
  if (memory.tick === state.tick) return;
  const ticks = memory.tick === null || state.tick < memory.tick ? 1 : state.tick - memory.tick;
  memory.tick = state.tick;
  for (const player of state.players) {
    const drawn = advance(memory.heroes, player, VISUALS[heroKey(player.hero)], state.tick, ticks);
    if (player.x < player.px) drawn.flipX = true;
    else if (player.x > player.px) drawn.flipX = false;
  }
  forgetGone(memory.heroes, state.players);
  for (const enemy of state.enemies) {
    const visual = VISUALS[enemyKey(enemy.kind)];
    const drawn = advance(memory.enemies, enemy, visual, state.tick, ticks);
    if (visual.rotate === true) {
      turnToward(drawn, enemy, state.warnings ?? []);
      continue;
    }
    // A floating sprite (Glyph) faces the viewer and is never mirrored.
    if (visual.float === true) {
      drawn.flipX = false;
      continue;
    }
    const hero = nearestLivingHero(state.players, enemy);
    if (hero === null) continue;
    if (hero.x < enemy.x - FACING_DEAD_ZONE) drawn.flipX = true;
    else if (hero.x > enemy.x + FACING_DEAD_ZONE) drawn.flipX = false;
  }
  forgetGone(memory.enemies, state.enemies);
}

/**
 * Turns a rotating character (never mirrored): toward its path's first lane while it warns, else
 * toward its last move, keeping the last angle while it stands (research.md R12). `Math.atan2` is
 * fine here: the view never feeds the core.
 */
function turnToward(
  drawn: DrawnCharacter,
  c: CharacterState,
  warnings: NonNullable<ViewState['warnings']>,
): void {
  drawn.flipX = false;
  const path = warnings.find((w) => w.boss === c.id && w.shape === 'path' && w.angle !== null);
  if (path !== undefined) {
    drawn.angle = (path.angle! * 360) / TURN;
    return;
  }
  const dx = c.x - c.px;
  const dy = c.y - c.py;
  if (dx !== 0 || dy !== 0) drawn.angle = (Math.atan2(dy, dx) * 180) / Math.PI;
}

/**
 * The nearest living hero to `at` by squared distance, ties to the lower player id (the rule of
 * `nearestLivingPlayer` in src/core/combat.ts, which is not exported); null when none lives.
 */
export function nearestLivingHero<P extends CharacterState>(
  players: readonly P[],
  at: { readonly x: number; readonly y: number },
): P | null {
  let best: P | null = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.health <= 0) continue;
    const dx = p.x - at.x;
    const dy = p.y - at.y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist || (dist === bestDist && best !== null && p.id < best.id)) {
      best = p;
      bestDist = dist;
    }
  }
  return best;
}

/** The atlas frame `drawn` shows of `visual`. */
export function shownFrame(visual: SpriteVisual, drawn: DrawnCharacter): string {
  const frames = visual[drawn.animation]?.frames;
  if (frames === undefined || frames.length === 0) return visual.still;
  const n = frames.length;
  return frames[((Math.floor(drawn.phase) % n) + n) % n]!;
}

/**
 * The idle frame of `visual` at real time `timeMs` (the pause screen's hero, which idles while the
 * run is paused; research.md R4).
 */
export function realTimeIdleFrame(visual: SpriteVisual, timeMs: number): string {
  const frames = visual.idle?.frames;
  if (frames === undefined || frames.length === 0) return visual.still;
  return frames[Math.floor((timeMs * IDLE_FPS) / 1000) % frames.length]!;
}

export function heroKey(hero: HeroKind): CharacterKey {
  return `hero.${hero}`;
}

export function enemyKey(kind: EnemyKind): CharacterKey {
  return isBossKind(kind) ? `boss.${kind}` : `enemy.${kind}`;
}

/** Ticks an enemy shows the `hit` tint after a health drop. */
export const HIT_TICKS = 6;
/** Ticks a hero shows the `hurt` tint at full red after a health drop; it then fades as long again. */
export const HURT_FULL_TICKS = 12;
/** Ticks a hero shows the `hurt` tint after a health drop, the fade included. */
export const HURT_TICKS = 24;
/** Ticks the local hero's health bar flashes after a health drop. */
export const BAR_FLASH_TICKS = 12;

/**
 * A character's tint now: `hit` (an enemy just hit) or `hurt` with its strength, 1 at full red and
 * falling towards 0 over the fade (research.md R4, R5).
 */
export type Tint =
  | { readonly kind: 'hit'; readonly strength: number }
  | { readonly kind: 'hurt'; readonly strength: number };

/**
 * Strength of the additive white of an enemy hit flash by run ticks since the hit, strongest first
 * (specs/017-power-glow research.md R8); `HIT_TICKS` long.
 */
export const HIT_STRENGTH = [0.55, 0.46, 0.38, 0.3, 0.22, 0.14] as const;

/** Run ticks since `drawn`'s last health drop at `tick`, or null with none. */
function dropAge(drawn: DrawnCharacter, tick: number): number | null {
  return drawn.lastDrop === null ? null : tick - drawn.lastDrop;
}

/**
 * The tint of `drawn` at run tick `tick`: an enemy `hit` for `HIT_TICKS` after its last drop; a hero
 * `hurt` for `HURT_TICKS`, at full strength for the first `HURT_FULL_TICKS`; otherwise null.
 */
export function tintOf(drawn: DrawnCharacter, tick: number, isHero: boolean): Tint | null {
  const age = dropAge(drawn, tick);
  if (age === null || age < 0) return null;
  if (!isHero) return age < HIT_TICKS ? { kind: 'hit', strength: HIT_STRENGTH[age] ?? 0 } : null;
  if (age >= HURT_TICKS) return null;
  if (age < HURT_FULL_TICKS) return { kind: 'hurt', strength: 1 };
  return { kind: 'hurt', strength: (HURT_TICKS - age) / (HURT_TICKS - HURT_FULL_TICKS + 1) };
}

/** Whether the health bar of the hero `drawn` flashes at run tick `tick`. */
export function barFlash(drawn: DrawnCharacter, tick: number): boolean {
  const age = dropAge(drawn, tick);
  return age !== null && age >= 0 && age < BAR_FLASH_TICKS;
}
