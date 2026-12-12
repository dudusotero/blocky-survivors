import {
  COLLISION_CELL,
  COLLISION_PASSES,
  CONTACT_MARGIN,
  CROWD_MIN_PERCENT,
  CROWD_STEP_PERCENT,
  PULSE_PUSH,
  PULSE_PUSH_STEPS,
  PUSH_FALLBACK,
} from './balance';
import { ENEMY_STATS, isBoss } from './enemies';
import type { Enemy, Player, RunState } from './types';
import { heroHalf } from './stats';

/**
 * Collisions between bodies (specs/006-collisions/research.md R1, R2, R4, R5, R8). Every body is an
 * axis-aligned square of its kind's half. Enemies push each other apart by weight; heroes are
 * immovable. Everything runs in array (id) order, and the spatial grid is only looked up by key,
 * never iterated, so the result is the same on every engine.
 */

/** Move-component difference below which a hero's move counts as an exact diagonal. */
const DIAGONAL_TOLERANCE = 1e-6;

/** Cell key factor: `cx × 2^26 + cy` is exact and unique while |cx|, |cy| < 2^25. */
const CELL_KEY_FACTOR = 67108864;

/** An enemy's share in a push: half × half of its kind's body. */
export function enemyWeight(enemy: Pick<Enemy, 'kind'>): number {
  const half = ENEMY_STATS[enemy.kind].half;
  return half * half;
}

/** Whether an enemy touches a hero's body: overlapping or within CONTACT_MARGIN on both axes. */
export function touches(
  player: Pick<Player, 'hero' | 'x' | 'y'>,
  enemy: Pick<Enemy, 'kind' | 'x' | 'y'>,
): boolean {
  const limit = heroHalf(player) + ENEMY_STATS[enemy.kind].half + CONTACT_MARGIN;
  return Math.abs(enemy.x - player.x) <= limit && Math.abs(enemy.y - player.y) <= limit;
}

/** Sign of an offset; an offset of exactly 0 takes +1 for an even `parity` and −1 otherwise. */
function offsetSign(offset: number, parity: number): number {
  if (offset > 0) return 1;
  if (offset < 0) return -1;
  return parity % 2 === 0 ? 1 : -1;
}

/**
 * Separates one enemy pair along the axis of least penetration (x on a tie), split by weight: the
 * lighter enemy moves the larger share (research.md R1); against a boss only the regular enemy
 * moves. No-op when they do not overlap.
 */
export function separatePair(a: Enemy, b: Enemy): void {
  const halfA = ENEMY_STATS[a.kind].half;
  const halfB = ENEMY_STATS[b.kind].half;
  const reach = halfA + halfB;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const px = reach - Math.abs(dx);
  const py = reach - Math.abs(dy);
  if (px <= 0 || py <= 0) return;
  // A boss is never moved by an enemy: the other body moves by the whole penetration
  // (specs/019-bosses-anvil research.md R7). Two bosses never meet (one lives at a time).
  const bossA = isBoss(a);
  const bossB = isBoss(b);
  if (bossA !== bossB) {
    const mover = bossA ? b : a;
    const away = bossA ? 1 : -1;
    if (px <= py) mover.x += away * offsetSign(dx, a.id + b.id) * px;
    else mover.y += away * offsetSign(dy, a.id + b.id) * py;
    return;
  }
  const weightA = halfA * halfA;
  const weightB = halfB * halfB;
  const total = weightA + weightB;
  if (px <= py) {
    const sign = offsetSign(dx, a.id + b.id);
    a.x -= (sign * px * weightB) / total;
    b.x += (sign * px * weightA) / total;
  } else {
    const sign = offsetSign(dy, a.id + b.id);
    a.y -= (sign * py * weightB) / total;
    b.y += (sign * py * weightA) / total;
  }
}

function cellOf(position: number): number {
  return Math.floor(position / COLLISION_CELL);
}

/**
 * The grid of one moment: enemy indices per cell, in index order, plus each enemy's cell at that
 * moment. Local to one pass or one count; never stored in the state.
 */
interface Grid {
  readonly cells: Map<number, number[]>;
  readonly cellX: number[];
  readonly cellY: number[];
}

function buildGrid(enemies: readonly Enemy[]): Grid {
  const cells = new Map<number, number[]>();
  const cellX: number[] = [];
  const cellY: number[] = [];
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i]!;
    const cx = cellOf(enemy.x);
    const cy = cellOf(enemy.y);
    cellX.push(cx);
    cellY.push(cy);
    const key = cx * CELL_KEY_FACTOR + cy;
    const list = cells.get(key);
    if (list === undefined) cells.set(key, [i]);
    else list.push(i);
  }
  return { cells, cellX, cellY };
}

/**
 * Calls `visit(i, j)` once for every pair of enemy indices i < j in the same or neighbouring cells
 * of `grid`, for i in index order, cells in a fixed order (dx −1..1, then dy −1..1) and j in index
 * order within a cell.
 */
function forEachNearPair(grid: Grid, visit: (i: number, j: number) => void): void {
  const { cells, cellX, cellY } = grid;
  for (let i = 0; i < cellX.length; i++) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = cells.get((cellX[i]! + dx) * CELL_KEY_FACTOR + (cellY[i]! + dy));
        if (list === undefined) continue;
        for (const j of list) {
          if (j > i) visit(i, j);
        }
      }
    }
  }
}

/**
 * Moves every enemy overlapping a living hero's body to exactly the reach on one axis (a zero
 * offset takes its sign from the enemy's id). Heroes in id order, enemies in id order; the hero
 * never moves (research.md R2). The axis is the one of least penetration (x on a tie), except for
 * an enemy in the way of a moving hero (ahead of this tick's move, `x − px`, by the sign of the dot
 * product): it is moved aside, along the axis the hero moves less on, so it ends beside the
 * hero's path instead of being pushed ahead of it (an exact diagonal keeps the least penetration).
 */
function pushOutOfHeroes(state: RunState): void {
  // A boss rushing along its Charge or dashing along its path passes through heroes, and Glyph
  // always floats through them (specs/019-bosses-anvil research.md R7,
  // specs/024-bosses-streak-glyph research.md R6, R8).
  const rushing = state.bosses
    .filter(
      (boss) =>
        boss.kind === 'glyph' ||
        (boss.phase === 'strike' &&
          (boss.attack === 'charge' || boss.attack === 'charge+slam' || boss.attack === 'path')),
    )
    .map((boss) => boss.id);
  for (const player of state.players) {
    if (player.health <= 0) continue;
    const half = heroHalf(player);
    const moveX = player.x - player.px;
    const moveY = player.y - player.py;
    // |moveX| − |moveY|; an exact diagonal is 0 up to the rounding of `x − px` away from the origin.
    let sideways = Math.abs(moveX) - Math.abs(moveY);
    if (Math.abs(sideways) <= DIAGONAL_TOLERANCE) sideways = 0;
    for (const enemy of state.enemies) {
      if (rushing.length > 0 && rushing.includes(enemy.id)) continue;
      const reach = half + ENEMY_STATS[enemy.kind].half;
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const px = reach - Math.abs(dx);
      const py = reach - Math.abs(dy);
      if (px <= 0 || py <= 0) continue;
      let alongX = px <= py;
      if (sideways !== 0 && dx * moveX + dy * moveY > 0) alongX = sideways < 0;
      if (alongX) enemy.x = player.x + offsetSign(dx, enemy.id) * reach;
      else enemy.y = player.y + offsetSign(dy, enemy.id) * reach;
    }
  }
}

/**
 * Runs `passes` collision passes (default COLLISION_PASSES): enemy pairs through the spatial
 * grid in index order, then every enemy out of every living hero (heroes never move); an enemy
 * ahead of a moving hero's move is moved aside, across the move (research.md R2). A living boss
 * first pushes every regular enemy out of its body.
 */
export function resolveCollisions(state: RunState, passes: number = COLLISION_PASSES): void {
  const { enemies } = state;
  if (state.bosses.length === 0) {
    for (let pass = 0; pass < passes; pass++) {
      if (enemies.length > 1) {
        forEachNearPair(buildGrid(enemies), (i, j) => separatePair(enemies[i]!, enemies[j]!));
      }
      pushOutOfHeroes(state);
    }
    return;
  }
  // A boss reaches farther than the grid's cell, so it is checked against every regular enemy, in
  // id order, before the grid pairs of the regular enemies (specs/019-bosses-anvil research.md R7).
  const bosses = enemies.filter((enemy) => isBoss(enemy));
  const regular = enemies.filter((enemy) => !isBoss(enemy));
  for (let pass = 0; pass < passes; pass++) {
    for (const boss of bosses) {
      for (const enemy of regular) separatePair(boss, enemy);
    }
    if (regular.length > 1) {
      forEachNearPair(buildGrid(regular), (i, j) => separatePair(regular[i]!, regular[j]!));
    }
    pushOutOfHeroes(state);
  }
}

/** An enemy to push and the unit direction to push it in. */
export interface Push {
  readonly enemy: Enemy;
  readonly x: number;
  readonly y: number;
}

/**
 * The push of `enemy` straight away from `player`'s centre, or along `PUSH_FALLBACK[id % 8]` when it
 * stands exactly on it.
 */
export function pushFrom(player: Pick<Player, 'x' | 'y'>, enemy: Enemy): Push {
  const dx = enemy.x - player.x;
  const dy = enemy.y - player.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const direction =
    distance > 0 ? { x: dx / distance, y: dy / distance } : PUSH_FALLBACK[enemy.id % 8]!;
  return { enemy, x: direction.x, y: direction.y };
}

/** Longest step of a push: no more than `CHIP_HALF`, so no enemy jumps over a neighbour. */
const PUSH_STEP = PULSE_PUSH / PULSE_PUSH_STEPS;

/**
 * Moves every enemy of `pushes` by `distance` along its direction, in equal steps of at most
 * `PUSH_STEP` with one collision pass after each, so pushed enemies pass it on to the ones behind
 * them and never jump over a neighbour (specs/008-balance-lab research.md R5,
 * specs/029-hero-skills research.md R5).
 */
export function pushAway(state: RunState, pushes: readonly Push[], distance: number): void {
  const steps = Math.ceil(distance / PUSH_STEP);
  const step = distance / steps;
  for (let i = 0; i < steps; i++) {
    for (const { enemy, x, y } of pushes) {
      enemy.x += x * step;
      enemy.y += y * step;
    }
    resolveCollisions(state, 1);
  }
}

/**
 * Crowd speed factor for `player` moving along (moveX, moveY), from current enemy positions; 1
 * when the move is (0, 0). Counts the touching enemies ahead of the move (positive dot product)
 * and loses CROWD_STEP_PERCENT points per enemy, down to CROWD_MIN_PERCENT (research.md R5).
 */
export function crowdFactor(state: RunState, player: Player, moveX: number, moveY: number): number {
  if (moveX === 0 && moveY === 0) return 1;
  let inTheWay = 0;
  for (const enemy of state.enemies) {
    // A boss never slows a hero (specs/019-bosses-anvil research.md R12).
    if (isBoss(enemy) || !touches(player, enemy)) continue;
    if ((enemy.x - player.x) * moveX + (enemy.y - player.y) * moveY > 0) inTheWay++;
  }
  return Math.max(CROWD_MIN_PERCENT, 100 - CROWD_STEP_PERCENT * inTheWay) / 100;
}

export interface CollisionStats {
  /** Per player in id order; both 0 for a fallen player. */
  readonly players: readonly { readonly touching: number; readonly overlapping: number }[];
  /** Enemy pairs overlapping beyond the tolerance. */
  readonly overlapPairs: number;
}

/** Whether two bodies overlap beyond the tolerance, a quarter of the smaller half (research.md R8). */
function overlapsBeyondTolerance(dx: number, dy: number, halfA: number, halfB: number): boolean {
  const reach = halfA + halfB;
  const penetration = Math.min(reach - Math.abs(dx), reach - Math.abs(dy));
  return penetration > Math.min(halfA, halfB) / 4;
}

/** Read-only counts for test mode; ignores `state.invulnerable` (review note 6). */
export function collisionStats(state: RunState): CollisionStats {
  const { enemies } = state;
  const players = state.players.map((player) => {
    if (player.health <= 0) return { touching: 0, overlapping: 0 };
    const half = heroHalf(player);
    let touching = 0;
    let overlapping = 0;
    for (const enemy of enemies) {
      if (touches(player, enemy)) touching++;
      const enemyHalf = ENEMY_STATS[enemy.kind].half;
      if (overlapsBeyondTolerance(enemy.x - player.x, enemy.y - player.y, half, enemyHalf)) {
        overlapping++;
      }
    }
    return { touching, overlapping };
  });
  let overlapPairs = 0;
  forEachNearPair(buildGrid(enemies), (i, j) => {
    const a = enemies[i]!;
    const b = enemies[j]!;
    const halfA = ENEMY_STATS[a.kind].half;
    const halfB = ENEMY_STATS[b.kind].half;
    if (overlapsBeyondTolerance(b.x - a.x, b.y - a.y, halfA, halfB)) overlapPairs++;
  });
  return { players, overlapPairs };
}
