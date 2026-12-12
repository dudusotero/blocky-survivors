import {
  overlapsLane,
  overlapsWarning,
  pathLanes,
  type PathArea,
  type PathLane,
} from '../src/core/areas';
import { ENEMY_STATS, isBoss } from '../src/core/enemies';
import { HERO_STATS } from '../src/core/heroes';
import { createRng, nextInt } from '../src/core/rng';
import { heroSpeed } from '../src/core/stats';
import { turnCosSin } from '../src/core/trig';
import type {
  Burn,
  Card,
  Enemy,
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
/** Ticks ahead over which a flee or gem move is dropped when it would enter a burning path. */
export const BOT_BURN_LOOKAHEAD = 4;
/** Enemies within `BOT_GAP` of the body from which the bot is crowded (specs/029-hero-skills FR-008). */
export const BOT_CROWD = 5;
/** Distance on each axis, in units, from a boss's centre within which Orbit's bot uses its skill. */
export const BOT_BOSS_RANGE = 300;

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
  half = 0,
): Point {
  const dx = player.x - warning.x;
  const dy = player.y - warning.y;
  if (warning.shape === 'circle') {
    return dx === 0 && dy === 0 ? player.facing : { x: dx, y: dy };
  }
  if (warning.shape === 'path') return pathEscape(warning, warning.halfWidth ?? 0, player, half);
  return sideways({ x: warning.x, y: warning.y, angle: warning.angle ?? 0 }, player);
}

/** Sideways out of `lane`, along ±v by the sign of the offset across it (+v on the centre line). */
function sideways(
  lane: Pick<PathLane, 'x' | 'y' | 'angle'>,
  player: Pick<Player, 'x' | 'y'>,
): Point {
  const { cos, sin } = turnCosSin(lane.angle);
  const across = (player.y - lane.y) * cos - (player.x - lane.x) * sin;
  const sign = across < 0 ? -1 : 1;
  return { x: -sin * sign, y: cos * sign };
}

/** Distance from `player`'s centre to the centre segment of `lane`. */
function laneDistance(lane: PathLane, player: Pick<Player, 'x' | 'y'>): number {
  const { cos, sin } = turnCosSin(lane.angle);
  const dx = player.x - lane.x;
  const dy = player.y - lane.y;
  const along = Math.min(lane.length, Math.max(0, dx * cos + dy * sin));
  const ex = dx - along * cos;
  const ey = dy - along * sin;
  return Math.sqrt(ex * ex + ey * ey);
}

/**
 * The way out of a path area (a path warning or a burning path, specs/024-bosses-streak-glyph
 * research.md R14): sideways out of the nearest lane the body of `half` overlaps; none, nowhere.
 */
export function pathEscape(
  area: PathArea,
  halfWidth: number,
  player: Pick<Player, 'x' | 'y'>,
  half: number,
): Point {
  let nearest: PathLane | undefined;
  let best = Infinity;
  for (const lane of pathLanes(area)) {
    if (
      !overlapsLane(lane.x, lane.y, lane.angle, lane.length, halfWidth, player.x, player.y, half)
    ) {
      continue;
    }
    const distance = laneDistance(lane, player);
    if (distance < best) {
      best = distance;
      nearest = lane;
    }
  }
  return nearest === undefined ? { x: 0, y: 0 } : sideways(nearest, player);
}

/** Whether `player`'s body of `half` overlaps the burning path `burn`. */
function onBurn(burn: Burn, player: Pick<Player, 'x' | 'y'>, half: number): boolean {
  return pathLanes(burn).some((lane) =>
    overlapsLane(lane.x, lane.y, lane.angle, lane.length, burn.halfWidth, player.x, player.y, half),
  );
}

/** Edge gap between `player`'s body of `half` and `enemy`'s, on the axis where they are further apart. */
function edgeGap(enemy: Enemy, player: Pick<Player, 'x' | 'y'>, half: number): number {
  const reach = half + ENEMY_STATS[enemy.kind].half;
  return Math.max(Math.abs(enemy.x - player.x) - reach, Math.abs(enemy.y - player.y) - reach);
}

/**
 * Whether the bot of player 0 uses its hero's skill in this tick, in which it moves when `moving`
 * (specs/029-hero-skills contracts/lab-cli.md): the skill is ready and the bot is crowded, or a boss
 * warning area or burning path overlaps its body (Dash and Brick), or a boss is near (Orbit). Dash
 * never without a move. Reads the run state only.
 */
export function wantsSkill(state: RunState, moving: boolean): boolean {
  const player = state.players[0]!;
  if (player.skill !== undefined && player.skill.recharge > 0) return false;
  if (player.hero === 'dash' && !moving) return false;
  const { half } = HERO_STATS[player.hero];
  const close = state.enemies.filter((enemy) => edgeGap(enemy, player, half) <= BOT_GAP);
  if (close.length >= BOT_CROWD) return true;
  if (player.hero === 'orbit') {
    return state.enemies.some(
      (enemy) =>
        isBoss(enemy) &&
        Math.abs(enemy.x - player.x) <= BOT_BOSS_RANGE &&
        Math.abs(enemy.y - player.y) <= BOT_BOSS_RANGE,
    );
  }
  return (
    state.warnings.some((w) => overlapsWarning(w, player.x, player.y, half)) ||
    state.burns.some((b) => onBurn(b, player, half))
  );
}

/**
 * The standard bot of the balance lab (research.md R2), the same for every hero: first step out of
 * any boss warning area its body overlaps by the shortest way (specs/019-bosses-anvil research.md
 * R14; a path by its nearest overlapped lane), else out of any burning path it overlaps, sideways
 * (specs/024-bosses-streak-glyph research.md R14), else flee from the enemies within `BOT_GAP` of
 * the hero's body, otherwise walk to the nearest boss chest, otherwise to the nearest gem,
 * otherwise stand; a flee or chest or gem move whose next `BOT_BURN_LOOKAHEAD` ticks would enter a
 * burning path is dropped, so the bot stands instead of walking back into a burn. The move is
 * recomputed on even ticks and scaled to the full axis range. Every tick, also on a held move, it
 * uses its hero's skill when `wantsSkill` says so. Offers are answered in the same step by `pick`.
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
      if (edgeGap(enemy, player, heroHalf) <= BOT_GAP) {
        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        sumX += dx / distance;
        sumY += dy / distance;
        near = true;
      }
    }
    let toX = 0;
    let toY = 0;
    const warning = state.warnings.find((w) => overlapsWarning(w, player.x, player.y, heroHalf));
    const burn = state.burns.find((b) => onBurn(b, player, heroHalf));
    if (warning !== undefined) {
      const out = escapeDirection(warning, player, heroHalf);
      toX = out.x;
      toY = out.y;
    } else if (burn !== undefined) {
      const out = pathEscape(burn, burn.halfWidth, player, heroHalf);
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
    if (warning === undefined && burn === undefined && length > 0 && state.burns.length > 0) {
      const step = heroSpeed(player) / length;
      for (let t = 1; t <= BOT_BURN_LOOKAHEAD; t += 1) {
        const ahead = { x: player.x + toX * step * t, y: player.y + toY * step * t };
        if (state.burns.some((b) => onBurn(b, ahead, heroHalf))) {
          toX = 0;
          toY = 0;
          break;
        }
      }
    }
    const kept = Math.sqrt(toX * toX + toY * toY);
    moveX = kept > 0 ? Math.round((toX / kept) * 127) : 0;
    moveY = kept > 0 ? Math.round((toY / kept) * 127) : 0;
  }

  return {
    next(state) {
      const offer = state.players[0]!.offer;
      if (offer !== null) return { moveX: 0, moveY: 0, choice: choose(offer) };
      if (state.tick % BOT_DELAY === 0) steer(state);
      const move = { moveX, moveY };
      return wantsSkill(state, moveX !== 0 || moveY !== 0) ? { ...move, skill: true } : move;
    },
  };
}
