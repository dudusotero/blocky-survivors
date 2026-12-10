import { SKIMMER_LIFE_TICKS, SKIMMER_REACH } from './balance';
import { defeatEnemy, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import {
  skimmerDamage,
  skimmerHalf,
  skimmerSpeed,
  skimmerTicks,
  skimmerTiles,
  type Holder,
} from './stats';
import { TURN, turnCosSin } from './trig';
import type { Player, Point, RunState, Tile, WeaponSlot } from './types';

/**
 * Hits every enemy overlapping `tile`'s square whose id is not in `tile.hit` yet (in id order): each
 * takes the damage once on this way; a defeated enemy is removed, counted and drops a gem (`defeat`),
 * a survivor records `hit`.
 */
function strike(state: RunState, player: Player, tile: Tile, half: number, damage: number) {
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    if (
      tile.hit.includes(enemy.id) ||
      !overlaps(tile.x, tile.y, half, enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)
    ) {
      index += 1;
      continue;
    }
    tile.hit.push(enemy.id);
    enemy.health -= damage;
    if (enemy.health <= 0) {
      defeatEnemy(state, index, player.id);
      continue;
    }
    recordEvent(state, 'hit', player.id, enemy.kind);
    index += 1;
  }
}

/**
 * Moves one tile a tick and hits with it; false when it is gone. Out: `speed` along its direction,
 * hitting, then turning back (its hit list cleared) once it has flown `SKIMMER_REACH`. Back: `speed`
 * toward the holder's current centre, gone on reaching it (within `speed`), hitting otherwise. Gone
 * at `SKIMMER_LIFE_TICKS` ticks of age whatever its way.
 */
function flyTile(
  state: RunState,
  player: Player,
  tile: Tile,
  speed: number,
  half: number,
  damage: number,
): boolean {
  tile.age += 1;
  if (tile.back) {
    const dx = player.x - tile.x;
    const dy = player.y - tile.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= speed) return false;
    tile.x += (dx / distance) * speed;
    tile.y += (dy / distance) * speed;
    strike(state, player, tile, half, damage);
  } else {
    tile.x += tile.dx * speed;
    tile.y += tile.dy * speed;
    tile.travelled += speed;
    strike(state, player, tile, half, damage);
    if (tile.travelled >= SKIMMER_REACH) {
      tile.back = true;
      tile.hit = [];
    }
  }
  return tile.age < SKIMMER_LIFE_TICKS;
}

/** Unit direction of `facing` (integer axes, never 0, 0), turned by `units` of `TURN`. */
function throwDirection(facing: Point, units: number): Point {
  const length = Math.sqrt(facing.x * facing.x + facing.y * facing.y);
  const ux = facing.x / length;
  const uy = facing.y / length;
  const { cos, sin } = turnCosSin(units);
  return { x: ux * cos - uy * sin, y: ux * sin + uy * cos };
}

/**
 * Skimmer (specs/011-new-weapons-1 research.md R6). First the tiles in flight, in throw order, each
 * moved and hitting as `flyTile` says. Then the timer counts down like Pulse's; at 0 it throws
 * `skimmerTiles` tiles from the holder's centre, tile `i` of `n` along the holder's `facing` turned
 * by `i × TURN / n` (2 tiles: ahead and behind; 4: a cross), records one `fire` and resets. A tile
 * thrown this tick first moves on the next one.
 */
export function fireSkimmer(state: RunState, player: Player, slot: WeaponSlot): void {
  if (slot.tiles.length > 0) {
    const speed = skimmerSpeed(slot);
    const half = skimmerHalf(player);
    const damage = skimmerDamage(player, slot);
    slot.tiles = slot.tiles.filter((tile) => flyTile(state, player, tile, speed, half, damage));
  }
  slot.timer -= 1;
  if (slot.timer > 0) return;
  slot.timer = skimmerTicks(player, slot);
  const count = skimmerTiles(player, slot);
  for (let i = 0; i < count; i += 1) {
    const direction = throwDirection(player.facing, (i * TURN) / count);
    slot.tiles.push({
      x: player.x,
      y: player.y,
      dx: direction.x,
      dy: direction.y,
      travelled: 0,
      back: false,
      age: 0,
      hit: [],
      shard: false,
    });
  }
  recordEvent(state, 'fire', player.id);
}

/** Skimmer's line of the debug snapshot's `weapons` (specs/011-new-weapons-1 contracts/debug-api.md). */
export interface SkimmerSummary {
  readonly kind: 'skimmer';
  readonly cooldown: number;
  readonly tiles: number;
  readonly speed: number;
  readonly damage: number;
  readonly facing: Point;
  readonly active: readonly { readonly x: number; readonly y: number; readonly back: boolean }[];
}

export function skimmerSummary(
  p: Holder & { readonly facing: Point },
  slot: WeaponSlot,
): SkimmerSummary {
  return {
    kind: 'skimmer',
    cooldown: slot.timer,
    tiles: skimmerTiles(p, slot),
    speed: skimmerSpeed(slot),
    damage: skimmerDamage(p, slot),
    facing: Object.freeze({ x: p.facing.x, y: p.facing.y }),
    active: Object.freeze(
      slot.tiles.map((tile) => Object.freeze({ x: tile.x, y: tile.y, back: tile.back })),
    ),
  };
}
