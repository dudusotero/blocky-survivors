import { SKIMMER_LIFE_TICKS, SKIMMER_REACH } from './balance';
import { defeatEnemy, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import {
  scatterShards,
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
 * toward the holder's current centre, gone on reaching it (within `speed`), hitting otherwise. A
 * Scatterskim shard only flies out, never turns back and is gone once it has flown `SKIMMER_REACH`.
 * Gone at `SKIMMER_LIFE_TICKS` ticks of age whatever its way.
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
      if (tile.shard) return false;
      tile.back = true;
      tile.hit = [];
    }
  }
  return tile.age < SKIMMER_LIFE_TICKS;
}

/** A new tile at (x, y) flying out along the unit (dx, dy). */
function newTile(x: number, y: number, dx: number, dy: number, shard: boolean): Tile {
  return { x, y, dx, dy, travelled: 0, back: false, age: 0, hit: [], shard };
}

/**
 * Scatterskim's split (specs/018-fusions research.md R10): the `shards` shards `tile` becomes at its
 * reach, at its position, flying back along its reversed direction turned by `spread` turn units
 * between neighbours, centred on it (3 shards: −spread, 0, +spread).
 */
function splitTile(tile: Tile, split: { shards: number; spread: number }): Tile[] {
  const shards: Tile[] = [];
  for (let k = 0; k < split.shards; k += 1) {
    const { cos, sin } = turnCosSin(
      k * split.spread - Math.floor(((split.shards - 1) * split.spread) / 2),
    );
    const ux = -tile.dx;
    const uy = -tile.dy;
    // `+ 0` turns a negative zero into 0.
    shards.push(newTile(tile.x, tile.y, ux * cos - uy * sin + 0, ux * sin + uy * cos + 0, true));
  }
  return shards;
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
 * thrown this tick first moves on the next one. Scatterskim's tiles split into shards at their reach
 * (`splitTile`); the shards first move on the next tick.
 */
export function fireSkimmer(state: RunState, player: Player, slot: WeaponSlot): void {
  if (slot.tiles.length > 0) {
    const speed = skimmerSpeed(slot);
    const half = skimmerHalf(player);
    const damage = skimmerDamage(player, slot);
    const split = scatterShards(slot);
    const flying: Tile[] = [];
    for (const tile of slot.tiles) {
      const wasBack = tile.back;
      if (!flyTile(state, player, tile, speed, half, damage)) continue;
      // Scatterskim: a tile that just reached its reach splits instead of coming back.
      if (split !== null && tile.back && !wasBack) flying.push(...splitTile(tile, split));
      else flying.push(tile);
    }
    slot.tiles = flying;
  }
  slot.timer -= 1;
  if (slot.timer > 0) return;
  slot.timer = skimmerTicks(player, slot);
  const count = skimmerTiles(player, slot);
  for (let i = 0; i < count; i += 1) {
    const direction = throwDirection(player.facing, (i * TURN) / count);
    slot.tiles.push(newTile(player.x, player.y, direction.x, direction.y, false));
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
  readonly active: readonly {
    readonly x: number;
    readonly y: number;
    readonly back: boolean;
    /** A Scatterskim shard (specs/018-fusions contracts/debug-api.md); always false for Skimmer. */
    readonly shard: boolean;
  }[];
  /** Scatterskim only: shards each tile splits into at its reach. */
  readonly shards?: number;
}

export function skimmerSummary(
  p: Holder & { readonly facing: Point },
  slot: WeaponSlot,
): SkimmerSummary {
  const split = scatterShards(slot);
  const summary: SkimmerSummary = {
    kind: 'skimmer',
    cooldown: slot.timer,
    tiles: skimmerTiles(p, slot),
    speed: skimmerSpeed(slot),
    damage: skimmerDamage(p, slot),
    facing: Object.freeze({ x: p.facing.x, y: p.facing.y }),
    active: Object.freeze(
      slot.tiles.map((tile) =>
        Object.freeze({ x: tile.x, y: tile.y, back: tile.back, shard: tile.shard }),
      ),
    ),
  };
  return split === null ? summary : { ...summary, shards: split.shards };
}
