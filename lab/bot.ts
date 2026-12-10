import { overlapsWarning } from '../src/core/areas';
import { ENEMY_STATS } from '../src/core/enemies';
import { HERO_STATS } from '../src/core/heroes';
import { createRng, nextInt } from '../src/core/rng';
import { turnCosSin } from '../src/core/trig';
import type {
  Card,
  HeroKind,
  InputCommand,
  ItemKind,
  Player,
  Point,
  RunState,
  Warning,
} from '../src/core/types';

/**
 * How the bot answers a level-up offer: its own generator, always card 0, or a named item's card (a
 * fused form names its fusion card, specs/018-fusions contracts/lab-cli.md).
 */
export type PickPolicy = 'random' | 'first' | ItemKind;

/** Edge gap, in units, at which the bot steps away from an enemy (specs/008-balance-lab/research.md R2). */
export const BOT_GAP = 5;
/** The bot recomputes its move every this many ticks and holds it in between. */
export const BOT_DELAY = 2;

/** Seed of the bot's own pick generator, separate from the run's generator. */
export function pickSeed(seed: number): number {
  return (seed ^ 0x5bd1e995) >>> 0;
}

export interface Bot {
  /** The command for player 0 in `state`; call once per `stepRun`. */
  next(state: RunState): InputCommand;
}

/**
 * The shortest way out of `warning` for `player`'s body (specs/019-bosses-anvil research.md R14):
 * away from a circle's centre (along the facing when exactly on it), or sideways out of a lane,
 * along ±v by the sign of the offset across it (+v on the centre line). Unscaled.
 */
export function escapeDirection(
  warning: Warning,
  player: Pick<Player, 'x' | 'y' | 'facing'>,
): Point {
  const dx = player.x - warning.x;
  const dy = player.y - warning.y;
  if (warning.shape === 'circle') {
    return dx === 0 && dy === 0 ? player.facing : { x: dx, y: dy };
  }
  const { cos, sin } = turnCosSin(warning.angle ?? 0);
  const across = dy * cos - dx * sin;
  const sign = across < 0 ? -1 : 1;
  return { x: -sin * sign, y: cos * sign };
}

/**
 * The standard bot of the balance lab (research.md R2), the same for every hero: first step out of
 * any boss warning area its body overlaps by the shortest way (specs/019-bosses-anvil research.md
 * R14), else flee from the enemies within `BOT_GAP` of the hero's body, otherwise walk to the
 * nearest boss chest, otherwise to the nearest gem, otherwise stand;
 * the move is recomputed on even ticks and scaled to the full axis range. Offers are answered in the
 * same step by `pick`.
 */
export function createBot(hero: HeroKind, seed: number, pick: PickPolicy): Bot {
  const pickRng = createRng(pickSeed(seed));
  const heroHalf = HERO_STATS[hero].half;
  let moveX = 0;
  let moveY = 0;

  function choose(offer: readonly Card[]): number {
    if (pick === 'random') return nextInt(pickRng, offer.length);
    if (pick === 'first') return 0;
    const index = offer.findIndex((card) => card.item === pick);
    return index >= 0 ? index : 0;
  }

  function steer(state: RunState): void {
    const player = state.players[0]!;
    let sumX = 0;
    let sumY = 0;
    let near = false;
    for (const enemy of state.enemies) {
      const reach = heroHalf + ENEMY_STATS[enemy.kind].half;
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const gap = Math.max(Math.abs(dx) - reach, Math.abs(dy) - reach);
      if (gap <= BOT_GAP) {
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        sumX += dx / distance;
        sumY += dy / distance;
        near = true;
      }
    }
    let toX = 0;
    let toY = 0;
    const warning = state.warnings.find((w) => overlapsWarning(w, player.x, player.y, heroHalf));
    if (warning !== undefined) {
      const out = escapeDirection(warning, player);
      toX = out.x;
      toY = out.y;
    } else if (near) {
      toX = -sumX;
      toY = -sumY;
    } else {
      let best = Infinity;
      // A boss chest comes before any gem (specs/019-bosses-anvil research.md R14).
      const targets = state.chests.length > 0 ? state.chests : state.gems;
      for (const gem of targets) {
        const dx = gem.x - player.x;
        const dy = gem.y - player.y;
        const squared = dx * dx + dy * dy;
        if (squared < best) {
          best = squared;
          toX = dx;
          toY = dy;
        }
      }
    }
    const length = Math.sqrt(toX * toX + toY * toY);
    moveX = length > 0 ? Math.round((toX / length) * 127) : 0;
    moveY = length > 0 ? Math.round((toY / length) * 127) : 0;
  }

  return {
    next(state) {
      const offer = state.players[0]!.offer;
      if (offer !== null) return { moveX: 0, moveY: 0, choice: choose(offer) };
      if (state.tick % BOT_DELAY === 0) steer(state);
      return { moveX, moveY };
    },
  };
}
