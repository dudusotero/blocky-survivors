import { EFFECT_STYLE } from '../../assets/manifest';
import { pulseHalf, weaponSlot } from '../../core/stats';
import type { Player, RunState } from '../../core/types';
import { PLATE_GAP } from '../visuals';
import type { Detector, EffectsFrame } from './engine';
import type { HeroAt, Painter } from './weapons';

/**
 * Pulse's growth moment (specs/020-pulse-growth): when a player's Pulse or Plateshock area grows, a
 * bright copy of its edge expands from the old size to the new one, then the edge glows brighter and
 * settles into its faint glow. View-only: it reads the run state and never changes it.
 */

/** Ticks the expanding copy lasts (FR-001). */
export const GROWTH_COPY_TICKS = 18;
/** Ticks the brighter edge lasts after the copy, and alone under Reduce effects (FR-001, FR-004). */
export const GROWTH_EDGE_TICKS = 30;
/** Ticks the whole moment lasts. */
export const GROWTH_TICKS = GROWTH_COPY_TICKS + GROWTH_EDGE_TICKS;
/** Opacity of the brighter edge at its start and at its end (the faint glow of `paintPulseEdge`). */
const EDGE_START_ALPHA = 0.9;
const EDGE_END_ALPHA = 0.22;
/** Line width of the faint glow the brighter edge settles into. */
const EDGE_END_WIDTH = 2;

/** One player whose Pulse or Plateshock grew: its half side before and after (data-model.md). */
export interface PulseGrowth {
  readonly player: number;
  readonly from: number;
  readonly to: number;
}

/** Half side of `player`'s Pulse or Plateshock, or `undefined` when it holds neither. */
export function pulseHalfOf(player: Player): number | undefined {
  const slot = weaponSlot(player, 'pulse');
  return slot === undefined ? undefined : pulseHalf(player, slot);
}

/**
 * The start rule (FR-003, research.md R3): every player, in id order, whose half side is defined
 * both before and after a step and strictly larger after it.
 */
export function pulseGrowths(
  before: readonly (number | undefined)[],
  after: readonly (number | undefined)[],
): PulseGrowth[] {
  const grown: PulseGrowth[] = [];
  for (let player = 0; player < after.length; player++) {
    const from = before[player];
    const to = after[player];
    if (from !== undefined && to !== undefined && to > from) grown.push({ player, from, to });
  }
  return grown;
}

/** Half side the expanding copy shows `age` ticks into the moment: eased out from `from` to `to`. */
export function growthCopyHalf(from: number, to: number, age: number): number {
  const t = Math.min(1, Math.max(0, age / GROWTH_COPY_TICKS));
  return from + (to - from) * (1 - (1 - t) * (1 - t));
}

/**
 * Starts a growth moment for every player whose Pulse or Plateshock grew since the previous step the
 * view processed, on every step, the offer-choice step that keeps the run tick included (FR-003). A
 * growth while the player's moment plays replaces it, expanding from the size its copy shows now
 * (research.md R4).
 */
export const detectPulseGrowth: Detector = (state, memory, start) => {
  const after = state.players.map(pulseHalfOf);
  for (const { player, to, from: before } of pulseGrowths(memory.pulseHalves, after)) {
    const p = state.players[player]!;
    const live = memory.growing.get(player);
    const age = live === undefined ? GROWTH_TICKS : state.tick - live.start;
    const replaces = live !== undefined && age < GROWTH_TICKS;
    const from = replaces ? growthCopyHalf(live.from, live.to, age) : before;
    start({
      kind: 'pulseGrowth',
      player,
      x: p.x,
      y: p.y,
      duration: GROWTH_TICKS,
      reducedDuration: GROWTH_EDGE_TICKS,
      colors: [],
      growth: { from, to, plated: weaponSlot(p, 'pulse')?.item === 'plateshock' },
      ...(replaces ? { replaces: true } : {}),
    });
    memory.growing.set(player, { from, to, start: state.tick });
  }
};

/** Strokes the square outline of half side `half` centred on (x, y), and the inner plate if plated. */
function outline(floor: Painter, x: number, y: number, half: number, plated: boolean): void {
  floor.strokeRect(x - half, y - half, 2 * half, 2 * half);
  if (!plated) return;
  const inner = half - PLATE_GAP;
  floor.strokeRect(x - inner, y - inner, 2 * inner, 2 * inner);
}

/**
 * Draws the live growth moments (research.md R5) on the floor, centred on each hero as drawn: the
 * expanding copy for ages 0 to 17, then the brighter edge fading to the faint glow for ages 18 to 47
 * (from age 0 for a moment started under Reduce effects); Plateshock's as a double outline. Nothing
 * is drawn for a hero that is not drawn or is down.
 */
export function paintPulseGrowth(
  floor: Painter,
  frame: EffectsFrame,
  state: RunState,
  heroAt: HeroAt,
): void {
  const at = frame.tick + frame.alpha;
  for (const effect of frame.effects) {
    if (effect.kind !== 'pulseGrowth' || effect.growth === undefined) continue;
    const hero = heroAt(effect.player);
    const player = state.players[effect.player];
    if (hero === undefined || player === undefined || player.health <= 0) continue;
    const { from, to, plated } = effect.growth;
    const s = plated ? EFFECT_STYLE.plateshockGrowth : EFFECT_STYLE.pulseGrowth;
    const age = at - effect.startTick;
    const edgeAge = effect.reduced ? age : age - GROWTH_COPY_TICKS;
    if (edgeAge < 0) {
      const half = growthCopyHalf(from, to, age);
      floor.lineStyle(s.haloSize, s.halo, 0.35);
      outline(floor, hero.x, hero.y, half, plated);
      floor.lineStyle(s.size, s.core, 0.95);
      outline(floor, hero.x, hero.y, half, plated);
      continue;
    }
    const u = Math.min(1, edgeAge / GROWTH_EDGE_TICKS);
    const alpha = EDGE_START_ALPHA + (EDGE_END_ALPHA - EDGE_START_ALPHA) * u;
    floor.lineStyle(s.haloSize, s.halo, 0.35 * (1 - u));
    outline(floor, hero.x, hero.y, to, plated);
    floor.lineStyle(s.size + (EDGE_END_WIDTH - s.size) * u, s.core, alpha);
    outline(floor, hero.x, hero.y, to, plated);
  }
}
