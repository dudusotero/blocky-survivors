import { describe, expect, it } from 'vitest';
import {
  MAX_SKIMMER_TILES,
  ORBIT_TIMER_PERCENT,
  SKIMMER_HALF,
  SKIMMER_LIFE_TICKS,
  SKIMMER_REACH,
} from '../../src/core/balance';
import { ENEMY_STATS } from '../../src/core/enemies';
import { FUSED_STATS, WEAPON_LEVELS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import { TURN } from '../../src/core/trig';
import { giveItem } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { fireSkimmer, skimmerSummary } from '../../src/core/skimmer';
import {
  areaFactor,
  skimmerDamage,
  skimmerHalf,
  skimmerTicks,
  skimmerTiles,
  type Holder,
} from '../../src/core/stats';
import {
  EMPTY_COMMAND,
  type HeroKind,
  type ItemKind,
  type RunState,
  type WeaponSlot,
} from '../../src/core/types';

const HEALTH = 100;
const CUBE_HALF = ENEMY_STATS.cube.half;

/** A run of `hero` holding Skimmer at `level` alone (its own weapon removed) and `passives`; no spawns. */
function skimmerRun(
  level = 1,
  passives: readonly [ItemKind, number][] = [],
  hero: HeroKind = 'dash',
  invulnerable = true,
): RunState {
  const state = createRun({ seed: 3, heroes: [hero], invulnerable });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  const player = state.players[0]!;
  player.build.weapons = [];
  giveItem(player, 'skimmer', level);
  for (const [item, itemLevel] of passives) giveItem(player, item, itemLevel);
  return state;
}

function slotOf(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => slot.item === 'skimmer')!;
}

/** Adds a Cube at (x, y) with `health`; returns its id. */
function addCube(state: RunState, x: number, y: number, health = HEALTH): number {
  const id = state.nextId;
  state.enemies.push({ id, kind: 'cube', x, y, px: x, py: y, health });
  state.nextId += 1;
  return id;
}

/** One Skimmer step, as `fireWeapons` runs it every tick. */
function tick(state: RunState): void {
  fireSkimmer(state, state.players[0]!, slotOf(state));
}

/** Makes the slot throw on the next step and steps it once. */
function toss(state: RunState): void {
  slotOf(state).timer = 1;
  tick(state);
}

/** Steps until every tile is gone (at most the life of a tile); returns the steps taken. */
function flyAll(state: RunState): number {
  let steps = 0;
  while (slotOf(state).tiles.length > 0 && steps <= SKIMMER_LIFE_TICKS) {
    tick(state);
    steps += 1;
  }
  return steps;
}

function healthOf(state: RunState, id: number): number | undefined {
  return state.enemies.find((enemy) => enemy.id === id)?.health;
}

describe('facing (specs/011-new-weapons-1 data-model.md Player.facing)', () => {
  it('faces right at the start, follows every non-zero move and is kept while standing still', () => {
    const state = skimmerRun();
    const player = state.players[0]!;
    expect(player.facing).toEqual({ x: 1, y: 0 });
    stepRun(state, [{ ...EMPTY_COMMAND, moveX: -90, moveY: 90 }]);
    expect(player.facing).toEqual({ x: -90, y: 90 });
    for (let i = 0; i < 30; i++) stepRun(state, [EMPTY_COMMAND]);
    expect(player.facing).toEqual({ x: -90, y: 90 });
    stepRun(state, [{ ...EMPTY_COMMAND, moveX: 0, moveY: -127 }]);
    expect(player.facing).toEqual({ x: 0, y: -127 });
  });
});

describe('Skimmer (specs/011-new-weapons-1 US4, FR-003, SC-002)', () => {
  const row = WEAPON_LEVELS.skimmer[0]!;

  it('US4-1: thrown right after moving right, hits an enemy ahead once out and once back, then vanishes at the hero', () => {
    const state = skimmerRun();
    const player = state.players[0]!;
    stepRun(state, [{ ...EMPTY_COMMAND, moveX: 127, moveY: 0 }]);
    for (let i = 0; i < 5; i++) stepRun(state, [EMPTY_COMMAND]);
    expect(player.facing).toEqual({ x: 127, y: 0 });
    const a = addCube(state, player.x + 100, player.y);
    toss(state);
    expect(slotOf(state).tiles).toHaveLength(1);
    const tile = slotOf(state).tiles[0]!;
    expect([tile.x, tile.y, tile.dx, tile.dy, tile.back]).toEqual([
      player.x,
      player.y,
      1,
      0,
      false,
    ]);
    expect(state.events.find((e) => e.kind === 'fire')!.count).toBe(1);
    // Out: one hit while the tile crosses the enemy, none more on the way out.
    let steps = 0;
    while (!tile.back) {
      tick(state);
      steps += 1;
    }
    expect(steps).toBe(Math.ceil(SKIMMER_REACH / row.speed));
    expect(healthOf(state, a)).toBe(HEALTH - row.damage);
    // Back: one more hit, then the tile disappears on reaching the hero.
    flyAll(state);
    expect(healthOf(state, a)).toBe(HEALTH - 2 * row.damage);
    expect(slotOf(state).tiles).toEqual([]);
  });

  it('throws along a diagonal facing as a unit direction', () => {
    const state = skimmerRun();
    state.players[0]!.facing = { x: -90, y: 90 };
    toss(state);
    const tile = slotOf(state).tiles[0]!;
    expect(tile.dx).toBeCloseTo(-Math.SQRT1_2, 12);
    expect(tile.dy).toBeCloseTo(Math.SQRT1_2, 12);
    expect(tile.dx * tile.dx + tile.dy * tile.dy).toBeCloseTo(1, 12);
  });

  it('spreads 2 tiles ahead and behind and 4 tiles in a cross', () => {
    const two = skimmerRun(2);
    expect(skimmerTiles(two.players[0]!, slotOf(two))).toBe(2);
    toss(two);
    const pairs = slotOf(two).tiles.map((t) => [t.dx, t.dy]);
    expect(pairs[0]).toEqual([1, 0]);
    expect(pairs[1]![0]).toBeCloseTo(-1, 12);
    expect(pairs[1]![1]).toBeCloseTo(0, 12);
    const four = skimmerRun(8);
    expect(skimmerTiles(four.players[0]!, slotOf(four))).toBe(4);
    four.players[0]!.facing = { x: 0, y: 127 };
    toss(four);
    const cross = slotOf(four).tiles.map((t) => [t.dx, t.dy]);
    const expected = [
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 0],
    ];
    cross.forEach(([dx, dy], i) => {
      expect(dx).toBeCloseTo(expected[i]![0]!, 12);
      expect(dy).toBeCloseTo(expected[i]![1]!, 12);
    });
  });

  it('turns at its reach and flies back to the holder’s current centre while the holder moves', () => {
    const state = skimmerRun();
    const player = state.players[0]!;
    toss(state);
    const tile = slotOf(state).tiles[0]!;
    while (!tile.back) tick(state);
    expect(tile.travelled).toBeGreaterThanOrEqual(SKIMMER_REACH);
    // The holder walks down 2 units a tick; each step the tile heads at its new centre.
    let steps = 0;
    while (slotOf(state).tiles.length > 0) {
      player.y += 2;
      const before = { x: tile.x, y: tile.y };
      tick(state);
      steps += 1;
      if (slotOf(state).tiles.length === 0) break;
      const mx = tile.x - before.x;
      const my = tile.y - before.y;
      expect(Math.sqrt(mx * mx + my * my)).toBeCloseTo(row.speed, 9);
      // Moving straight at the holder: the cross product with the way to the holder is 0.
      expect(mx * (player.y - before.y) - my * (player.x - before.x)).toBeCloseTo(0, 6);
    }
    expect(steps).toBeLessThan(SKIMMER_LIFE_TICKS);
    const dx = player.x - tile.x;
    const dy = player.y - tile.y;
    expect(Math.sqrt(dx * dx + dy * dy)).toBeLessThanOrEqual(row.speed);
  });

  it('hits an enemy at most once each way, even when it stays under the tile', () => {
    const state = skimmerRun();
    // A Slab at the turning point stays under the tile while it turns.
    state.enemies.push({ id: 50, kind: 'slab', x: 182, y: 0, px: 182, py: 0, health: 1000 });
    toss(state);
    flyAll(state);
    expect(state.enemies[0]!.health).toBe(1000 - 2 * row.damage);
    expect(state.events.find((e) => e.kind === 'hit')!.count).toBe(2);
  });

  it('defeats an enemy, which drops a gem and is counted', () => {
    const state = skimmerRun();
    addCube(state, 60, 0, row.damage);
    toss(state);
    flyAll(state);
    expect(state.enemies).toEqual([]);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
  });

  it('throws without an enemy and again every interval', () => {
    const state = skimmerRun();
    const ticks = skimmerTicks(state.players[0]!, slotOf(state));
    expect(slotOf(state).timer).toBe(ticks);
    for (let i = 0; i < ticks - 1; i++) tick(state);
    expect(slotOf(state).tiles).toEqual([]);
    tick(state);
    expect(slotOf(state).tiles).toHaveLength(1);
    expect(slotOf(state).timer).toBe(ticks);
  });

  it('removes a tile after 3 seconds even when it has not reached the holder', () => {
    const state = skimmerRun();
    const player = state.players[0]!;
    toss(state);
    slotOf(state).timer = 10 * SKIMMER_LIFE_TICKS;
    // The holder keeps out of reach: far ahead of the tile on its way back.
    for (let i = 1; i < SKIMMER_LIFE_TICKS; i++) {
      player.x = 10_000;
      tick(state);
      expect(slotOf(state).tiles, `age ${i}`).toHaveLength(1);
      expect(slotOf(state).tiles[0]!.age).toBe(i);
    }
    tick(state);
    expect(slotOf(state).tiles).toEqual([]);
  });

  it('drops every tile in flight when its holder falls', () => {
    const state = skimmerRun(1, [], 'dash', false);
    const player = state.players[0]!;
    toss(state);
    tick(state);
    expect(slotOf(state).tiles).toHaveLength(1);
    player.health = 0.001;
    addCube(state, player.x + 5, player.y);
    stepRun(state, [EMPTY_COMMAND]);
    expect(player.health).toBe(0);
    expect(slotOf(state).tiles).toEqual([]);
  });

  it('Hard Edge multiplies the damage per hit', () => {
    const state = skimmerRun(1, [['hardEdge', 5]]);
    const damage = skimmerDamage(state.players[0]!, slotOf(state));
    expect(damage).toBeGreaterThan(row.damage);
    const a = addCube(state, 60, 0);
    toss(state);
    flyAll(state);
    expect(healthOf(state, a)).toBeCloseTo(HEALTH - 2 * damage, 9);
  });

  it('Wide Grid grows the tile’s hit size', () => {
    const plain = skimmerRun();
    const wide = skimmerRun(1, [['wideGrid', 5]]);
    const factor = areaFactor(wide.players[0]!);
    expect(skimmerHalf(plain.players[0]!)).toBe(SKIMMER_HALF);
    expect(skimmerHalf(wide.players[0]!)).toBeCloseTo(SKIMMER_HALF * factor, 9);
    // Beside the flight line: missed by a plain tile, hit by a wide one.
    const side = CUBE_HALF + SKIMMER_HALF * (1 + factor) * 0.5;
    const a = addCube(plain, 100, side);
    const b = addCube(wide, 100, side);
    toss(plain);
    toss(wide);
    flyAll(plain);
    flyAll(wide);
    expect(healthOf(plain, a)).toBe(HEALTH);
    expect(healthOf(wide, b)).toBe(HEALTH - 2 * row.damage);
  });

  it('Tight Spring and Orbit’s passive shorten the ticks between throws', () => {
    const spring = skimmerRun(1, [['tightSpring', 5]]);
    expect(skimmerTicks(spring.players[0]!, slotOf(spring))).toBe(
      Math.floor((row.ticks * 60) / 100),
    );
    const orbit = skimmerRun(1, [['tightSpring', 1]], 'orbit');
    expect(skimmerTicks(orbit.players[0]!, slotOf(orbit))).toBe(
      Math.floor((row.ticks * 92 * ORBIT_TIMER_PERCENT) / 10000),
    );
    for (const state of [spring, orbit]) {
      const ticks = skimmerTicks(state.players[0]!, slotOf(state));
      toss(state);
      for (let i = 1; i < ticks; i++) tick(state);
      const thrown = slotOf(state).tiles.length;
      tick(state);
      expect(slotOf(state).tiles.length).toBe(thrown + 1);
    }
  });

  it('Spare Parts adds one tile per throw per level, capped at 8', () => {
    const low = skimmerRun(1, [['spareParts', 2]]);
    expect(skimmerTiles(low.players[0]!, slotOf(low))).toBe(row.tiles + 2);
    toss(low);
    expect(slotOf(low).tiles).toHaveLength(row.tiles + 2);
    // Spare Parts tops out at 2 today; a deeper holder shows the cap.
    const deep: Holder = {
      hero: 'dash',
      build: { weapons: [], passives: [{ item: 'spareParts', level: 10 }] },
    };
    expect(skimmerTiles(deep, { item: 'skimmer', level: WEAPON_TOP_LEVEL })).toBe(
      MAX_SKIMMER_TILES,
    );
  });
});

describe('Skimmer summary (specs/011-new-weapons-1 contracts/debug-api.md)', () => {
  it('reports the cooldown, stats, facing and tiles in flight', () => {
    const state = skimmerRun(4);
    const player = state.players[0]!;
    const row = WEAPON_LEVELS.skimmer[3]!;
    expect(skimmerSummary(player, slotOf(state))).toEqual({
      kind: 'skimmer',
      cooldown: row.ticks,
      tiles: row.tiles,
      speed: row.speed,
      damage: row.damage,
      facing: { x: 1, y: 0 },
      active: [],
    });
    toss(state);
    tick(state);
    const summary = skimmerSummary(player, slotOf(state));
    expect(summary.active).toHaveLength(row.tiles);
    expect(summary.active[0]).toEqual({ x: row.speed, y: 0, back: false, shard: false });
    expect(Object.isFrozen(summary.active)).toBe(true);
    expect(Object.isFrozen(summary.active[0])).toBe(true);
    expect(Object.isFrozen(summary.facing)).toBe(true);
  });
});

describe('Scatterskim (specs/018-fusions research.md R10, SC-002)', () => {
  /** A run of Dash (facing right) holding Scatterskim alone; no spawns. */
  function scatterRun(): RunState {
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true });
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    const player = state.players[0]!;
    player.build.weapons = [];
    giveItem(player, 'scatterskim', 1);
    return state;
  }
  const scatterSlot = (state: RunState) => state.players[0]!.build.weapons[0]!;
  const step = (state: RunState) => fireSkimmer(state, state.players[0]!, scatterSlot(state));

  it('splits a tile at its reach into 3 shards flying back in a fan, each hitting an enemy on its line once', () => {
    const state = scatterRun();
    const row = FUSED_STATS.scatterskim;
    scatterSlot(state).timer = 1;
    step(state);
    expect(scatterSlot(state).tiles).toHaveLength(row.tiles);
    // Fly until the tiles reach their reach and split (bounded, so a broken split fails, not hangs).
    let steps = 0;
    while (steps <= SKIMMER_LIFE_TICKS && scatterSlot(state).tiles.every((tile) => !tile.shard)) {
      step(state);
      steps += 1;
    }
    expect(steps).toBe(Math.ceil(SKIMMER_REACH / row.speed));
    const tiles = scatterSlot(state).tiles;
    expect(tiles).toHaveLength(row.tiles * row.shards);
    expect(tiles.every((tile) => tile.shard && !tile.back && tile.travelled === 0)).toBe(true);
    // The right tile's three shards, at its reach, fly back left: `spread` turn units up, straight, down.
    const right = tiles.filter((tile) => tile.x === SKIMMER_REACH && tile.y === 0);
    expect(right).toHaveLength(3);
    expect(right[1]).toMatchObject({ dx: -1, dy: 0 });
    for (const shard of [right[0]!, right[2]!]) {
      const angle = (2 * Math.PI * row.spread) / TURN;
      expect(shard.dx).toBeCloseTo(-Math.cos(angle), 9);
      expect(Math.abs(shard.dy)).toBeCloseTo(Math.sin(angle), 9);
    }
    expect(Math.sign(right[0]!.dy)).toBe(-Math.sign(right[2]!.dy));
    // One enemy on each shard's line, 75 units along it (clear of the other shards' paths).
    const ids = right.map((shard) =>
      addCube(state, shard.x + 75 * shard.dx, shard.y + 75 * shard.dy),
    );
    for (let i = 0; i <= SKIMMER_LIFE_TICKS && scatterSlot(state).tiles.length > 0; i++)
      step(state);
    for (const id of ids) expect(healthOf(state, id), `${id}`).toBe(HEALTH - row.damage);
    expect(scatterSlot(state).tiles).toEqual([]);
  });

  it('a shard flies straight and is gone once it has flown its reach', () => {
    const state = scatterRun();
    const row = FUSED_STATS.scatterskim;
    scatterSlot(state).timer = 1;
    step(state);
    scatterSlot(state).timer = 1000;
    for (let i = 0; i <= SKIMMER_LIFE_TICKS; i++) {
      if (scatterSlot(state).tiles.some((tile) => tile.shard)) break;
      step(state);
    }
    const shard = scatterSlot(state).tiles[0]!;
    expect(shard.shard).toBe(true);
    const { x, y } = shard;
    const flights = Math.ceil(SKIMMER_REACH / row.speed);
    for (let i = 0; i < flights - 1; i++) step(state);
    expect(shard.x).toBeCloseTo(x + shard.dx * row.speed * (flights - 1), 9);
    expect(shard.y).toBeCloseTo(y + shard.dy * row.speed * (flights - 1), 9);
    expect(scatterSlot(state).tiles).toContain(shard);
    step(state);
    expect(scatterSlot(state).tiles).toEqual([]);
  });

  it('reports shards in its summary and marks shards in flight; Skimmer has none', () => {
    const state = scatterRun();
    const player = state.players[0]!;
    const summary = skimmerSummary(player, scatterSlot(state));
    expect(summary.shards).toBe(FUSED_STATS.scatterskim.shards);
    const plain = skimmerRun(WEAPON_TOP_LEVEL);
    expect(skimmerSummary(plain.players[0]!, slotOf(plain))).not.toHaveProperty('shards');
  });
});
