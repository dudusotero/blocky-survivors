import { EFFECT_STYLE } from '../../assets/manifest';
import { HERO_STATS } from '../../core/heroes';
import { bulwarkOn, overclockOn } from '../../core/skills';
import type { RunState, SkillKind } from '../../core/types';
import type { Detector, EffectsFrame, EffectStart } from './engine';
import { glowSquare, type HeroAt, type Painter } from './weapons';

/**
 * The heroes' skills as seen (specs/029-hero-skills research.md R10): each use starts one effect of
 * the engine, Zip's streak or a short burst; Bulwark's shell and Overclock's glow are drawn from the
 * run state for exactly as long as the effect runs. View-only: it reads the run state and never
 * changes it.
 */

/** Ticks Zip's streak lasts (FR-006: within 0.5 s). */
export const ZIP_STREAK_TICKS = 24;
/** Ticks the burst at the start of Bulwark and Overclock lasts. */
export const SKILL_BURST_TICKS = 12;

const style = EFFECT_STYLE;

/** Particles of each skill's burst and how they fly. */
const BURSTS: Readonly<Record<SkillKind, NonNullable<EffectStart['burst']>>> = {
  zip: { count: 10, life: ZIP_STREAK_TICKS, speed: [0.5, 2.5], size: 5 },
  bulwark: { count: 14, life: SKILL_BURST_TICKS, speed: [3, 6], size: 6 },
  overclock: { count: 14, life: SKILL_BURST_TICKS, speed: [3, 7], size: 5 },
};

/**
 * Starts one effect for each `zip`, `bulwark` and `overclock` event of the step, of any player:
 * Zip's from where Dash left, its position of the previous tick, to where it landed.
 */
export const detectSkills: Detector = (state, _memory, start) => {
  for (const { kind, player } of state.events) {
    if (kind !== 'zip' && kind !== 'bulwark' && kind !== 'overclock') continue;
    const hero = state.players[player];
    if (hero === undefined) continue;
    const zip = kind === 'zip';
    start({
      kind,
      player,
      x: zip ? hero.px : hero.x,
      y: zip ? hero.py : hero.y,
      toX: hero.x,
      toY: hero.y,
      duration: zip ? ZIP_STREAK_TICKS : SKILL_BURST_TICKS,
      colors: [style[kind].core, style[kind].halo],
      burst: BURSTS[kind],
    });
  }
};

/** Squares of Zip's streak. */
const STREAK_SQUARES = 9;

/** Draws each live Zip streak: squares along the jump, brighter toward the landing, fading out. */
export function paintZipStreaks(air: Painter, frame: EffectsFrame): void {
  const at = frame.tick + frame.alpha;
  for (const effect of frame.effects) {
    if (effect.kind !== 'zip') continue;
    const left = 1 - Math.min(1, Math.max(0, (at - effect.startTick) / effect.duration));
    for (let i = 0; i < STREAK_SQUARES; i++) {
      const along = i / (STREAK_SQUARES - 1);
      const x = effect.x + (effect.toX - effect.x) * along;
      const y = effect.y + (effect.toY - effect.y) * along;
      const scale = (0.5 + 0.5 * along) * (0.4 + 0.6 * left);
      const { size, haloSize, core, halo } = style.zip;
      glowSquare(air, x, y, size * scale, haloSize * scale, core, halo, left * (0.4 + 0.6 * along));
    }
  }
}

/** Distance from Brick's body to its shell, and how far up the shell sits to wrap its sprite. */
const SHELL_GAP = 16;
const SHELL_LIFT = 8;
/** Ticks of one slow pulse of the shell's brightness. */
const SHELL_PERIOD = 40;

/**
 * Brightness of Bulwark's shell at run tick `at` (with the frame's fraction): a slow pulse, constant
 * under Reduce effects (FR-006).
 */
export function shellAlpha(at: number, reduce: boolean): number {
  return reduce ? 0.8 : 0.8 + 0.2 * Math.sin((at / SHELL_PERIOD) * 2 * Math.PI);
}

/**
 * Draws Bulwark's shell, two square rings, around every hero under it, where the hero is drawn. A
 * give-up ends the run with the effect still counted in the state: nothing is drawn once it is over.
 */
export function paintShells(
  air: Painter,
  state: RunState,
  at: number,
  reduce: boolean,
  heroAt: HeroAt,
): void {
  if (state.phase === 'over') return;
  for (const player of state.players) {
    if (!bulwarkOn(player)) continue;
    const hero = heroAt(player.id);
    if (hero === undefined) continue;
    const { size, haloSize, core, halo } = style.bulwark;
    const alpha = shellAlpha(at, reduce);
    const ring = (half: number) =>
      air.strokeRect(hero.x - half, hero.y - SHELL_LIFT - half, 2 * half, 2 * half);
    const half = HERO_STATS[player.hero].half + SHELL_GAP;
    air.lineStyle(haloSize, halo, 0.4 * alpha);
    ring(half);
    air.lineStyle(size, core, 0.9 * alpha);
    ring(half);
    air.lineStyle(size, halo, 0.8 * alpha);
    ring(half - haloSize / 2 - size / 2);
  }
}

/**
 * Draws the glow around the body of every hero under Overclock, where the hero is drawn: on the
 * floor, under the characters, so the hero stays readable, and not once the run is over.
 */
export function paintOverclockHeroes(floor: Painter, state: RunState, heroAt: HeroAt): void {
  if (state.phase === 'over') return;
  for (const player of state.players) {
    if (!overclockOn(player)) continue;
    const hero = heroAt(player.id);
    if (hero !== undefined) {
      paintOverclockHalo(floor, hero.x, hero.y, 2 * HERO_STATS[player.hero].half, 1);
    }
  }
}

/** Faint, since a late build overlaps dozens of halos: they must not hide a hero or a boss warning. */
const WEAPON_HALO_ALPHA = 0.25;

/** Overclock's extra halo on a weapon object of side `side` at (x, y), constant in brightness. */
export function paintOverclockHalo(
  air: Painter,
  x: number,
  y: number,
  side: number,
  alpha: number = WEAPON_HALO_ALPHA,
): void {
  const { haloSize, halo } = style.overclock;
  glowSquare(air, x, y, 0, side + haloSize, halo, halo, alpha);
}

/** Overclock's extra glow along a weapon object that is a line: a tracer, a swipe's bar or an arc. */
export function paintOverclockLine(
  air: Painter,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
): void {
  air.lineStyle(width + style.overclock.haloSize / 2, style.overclock.halo, 0.25);
  air.lineBetween(x1, y1, x2, y2);
}

/** Overclock's extra glow on the edge of a square area of half side `half`: Pulse or Plateshock. */
export function paintOverclockEdge(floor: Painter, x: number, y: number, half: number): void {
  const { size, haloSize, halo } = style.overclock;
  floor.lineStyle(haloSize, halo, 0.14);
  floor.strokeRect(x - half, y - half, 2 * half, 2 * half);
  floor.lineStyle(size, halo, 0.4);
  floor.strokeRect(x - half, y - half, 2 * half, 2 * half);
}
