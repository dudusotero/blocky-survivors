import { describe, expect, it } from 'vitest';
import {
  CUBE_HEALTH,
  EMBERSTEP_BURN_TICKS,
  MAX_EMBER_TILES,
  MOVE_AXIS_MAX,
} from '../../src/core/balance';
import { emberstepSummary, fireEmberstep } from '../../src/core/emberstep';
import { ENEMY_STATS } from '../../src/core/enemies';
import { baseWeapon, FUSED_STATS, WEAPON_LEVELS } from '../../src/core/items';
import { giveItem } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import {
  areaFactor,
  damageFactor,
  emberstepDamage,
  emberstepHalf,
  emberstepLife,
  emberstepTicks,
  weaponTicks,
} from '../../src/core/stats';
import {
  EMPTY_COMMAND,
  type EmberTile,
  type EnemyKind,
  type ItemKind,
  type RunState,
  type WeaponSlot,
} from '../../src/core/types';

const HEALTH = 100;
const CUBE_HALF = ENEMY_STATS.cube.half;
const LEVEL_1 = WEAPON_LEVELS.emberstep[0]!;

/** A run of Dash holding Emberstep at `level` alone (its own weapon removed) and `passives`; no spawns. */
function emberRun(level = 1, passives: readonly [ItemKind, number][] = []): RunState {
  const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  const player = state.players[0]!;
  player.build.weapons = [];
  giveItem(player, 'emberstep', level);
  for (const [item, itemLevel] of passives) giveItem(player, item, itemLevel);
  return state;
}

/** A run of Dash holding Cinderpath alone (its own weapon removed); no spawns. */
function cinderRun(): RunState {
  const state = emberRun(1);
  state.players[0]!.build.weapons = [];
  giveItem(state.players[0]!, 'cinderpath', 1);
  return state;
}

/** The Emberstep-family slot: Emberstep or Cinderpath. */
function slotOf(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => baseWeapon(slot.item) === 'emberstep')!;
}

/** Adds an enemy of `kind` at (x, y) with `health`; returns its id. */
function addEnemy(
  state: RunState,
  x: number,
  y: number,
  health = HEALTH,
  kind: EnemyKind = 'cube',
) {
  const id = state.nextId;
  state.enemies.push({ id, kind, x, y, px: x, py: y, health });
  state.nextId += 1;
  return id;
}

/** Runs one tick of Emberstep alone, with the hero at `x, y`. */
function tick(state: RunState, x?: number, y?: number): void {
  const player = state.players[0]!;
  if (x !== undefined) player.x = x;
  if (y !== undefined) player.y = y;
  fireEmberstep(state, player, slotOf(state));
}

/** Makes the slot burn on its next tick and runs that tick alone, with fresh events. */
function burn(state: RunState): void {
  state.events = [];
  slotOf(state).timer = 1;
  tick(state);
}

function healthOf(state: RunState, id: number): number | undefined {
  return state.enemies.find((enemy) => enemy.id === id)?.health;
}

function eventCount(state: RunState, kind: string): number {
  return state.events.filter((e) => e.kind === kind).reduce((sum, e) => sum + e.count, 0);
}

describe('Emberstep leaves a burning trail (specs/012-new-weapons-2 US3, FR-003)', () => {
  it('lays a trail while walking, each tile gone 120 ticks after it was laid, one tile under the standing hero, and burns every enemy on a tile once (US3 scenario 1)', () => {
    const state = emberRun(1);
    const player = state.players[0]!;
    const start = { x: player.x, y: player.y };
    // Run tick of each tile's laying and of the last step after which it was still alive.
    const seen = new Map<EmberTile, { laid: number; last: number }>();
    const watch = (step: number) => {
      for (const tile of slotOf(state).embers) {
        const entry = seen.get(tile);
        if (entry === undefined) seen.set(tile, { laid: step, last: step });
        else entry.last = step;
      }
    };
    for (let step = 1; step <= 60; step++) {
      stepRun(state, [{ moveX: MOVE_AXIS_MAX, moveY: 0 }]);
      watch(step);
    }
    const trail = [...slotOf(state).embers];
    expect(trail.length).toBeGreaterThanOrEqual(2);
    for (const [i, tile] of trail.entries()) {
      expect(tile.y).toBe(start.y);
      expect(tile.half).toBe(LEVEL_1.half);
      if (i > 0) expect(tile.x - trail[i - 1]!.x).toBeGreaterThan(LEVEL_1.half);
    }
    expect(trail[trail.length - 1]!.x).toBeLessThanOrEqual(player.x);
    for (let step = 61; step <= 400; step++) {
      stepRun(state, [EMPTY_COMMAND]);
      watch(step);
    }
    for (const { laid, last } of seen.values()) {
      if (last < 400) expect(last - laid + 1).toBe(LEVEL_1.life);
    }
    expect(slotOf(state).embers).toHaveLength(1);
    expect(slotOf(state).embers[0]).toMatchObject({ x: player.x, y: player.y });
    const on = addEnemy(state, player.x + LEVEL_1.half + CUBE_HALF - 1, player.y);
    const off = addEnemy(state, player.x + LEVEL_1.half + CUBE_HALF, player.y);
    burn(state);
    expect(healthOf(state, on)).toBe(HEALTH - LEVEL_1.damage);
    expect(healthOf(state, off)).toBe(HEALTH);
  });

  it('expires, lays, then burns in one tick: a standing hero burns on every burn tick across a tile’s expiry', () => {
    const state = emberRun(1);
    const player = state.players[0]!;
    const id = addEnemy(state, player.x, player.y);
    const tiles = new Set<EmberTile>();
    let burns = 0;
    for (let i = 0; i < 400; i++) {
      state.events = [];
      tick(state);
      tiles.add(slotOf(state).embers[0]!);
      expect(slotOf(state).embers).toHaveLength(1);
      burns += eventCount(state, 'pulse');
    }
    // Laid again at ticks 121, 241 and 361, without losing one of the 20 burns.
    expect(tiles.size).toBe(4);
    expect(burns).toBe(400 / EMBERSTEP_BURN_TICKS);
    expect(healthOf(state, id)).toBe(HEALTH - burns * LEVEL_1.damage);
  });

  it('lays nothing when walking back over a live trail', () => {
    const state = emberRun(1);
    const x0 = state.players[0]!.x;
    for (let i = 1; i <= 30; i++) tick(state, x0 + 3 * i);
    const count = slotOf(state).embers.length;
    expect(count).toBeGreaterThanOrEqual(2);
    for (let i = 29; i >= 0; i--) tick(state, x0 + 3 * i);
    expect(slotOf(state).embers).toHaveLength(count);
  });

  it('keeps at most 100 tiles, removing the oldest', () => {
    const state = emberRun(1);
    const x0 = state.players[0]!.x;
    for (let i = 0; i <= MAX_EMBER_TILES; i++) tick(state, x0 + 100 * i);
    const embers = slotOf(state).embers;
    expect(embers).toHaveLength(MAX_EMBER_TILES);
    expect(embers[0]!.x).toBe(x0 + 100);
    expect(embers[MAX_EMBER_TILES - 1]!.x).toBe(x0 + 100 * MAX_EMBER_TILES);
  });

  it('burns an enemy on several tiles once, in id order, and records one pulse and no hit', () => {
    const state = emberRun(1);
    const x0 = state.players[0]!.x;
    const y0 = state.players[0]!.y;
    tick(state, x0);
    tick(state, x0 + LEVEL_1.half + 1);
    expect(slotOf(state).embers).toHaveLength(2);
    const both = addEnemy(state, x0 + LEVEL_1.half / 2, y0);
    const weak = addEnemy(state, x0, y0, LEVEL_1.damage, 'chip');
    burn(state);
    expect(healthOf(state, both)).toBe(HEALTH - LEVEL_1.damage);
    expect(healthOf(state, weak)).toBeUndefined();
    expect(state.kills).toBe(1);
    expect(eventCount(state, 'pulse')).toBe(1);
    expect(eventCount(state, 'hit')).toBe(0);
    expect(eventCount(state, 'defeat')).toBe(1);
    expect(slotOf(state).timer).toBe(emberstepTicks(state.players[0]!, slotOf(state)));
  });

  it('burns with no enemy on a tile record no pulse', () => {
    const state = emberRun(1);
    addEnemy(state, state.players[0]!.x + 200, state.players[0]!.y, CUBE_HEALTH);
    burn(state);
    expect(state.events).toEqual([]);
    expect(slotOf(state).embers).toHaveLength(1);
  });
});

describe('Emberstep with passives (specs/012-new-weapons-2 FR-004)', () => {
  it('Hard Edge multiplies the damage', () => {
    const state = emberRun(1, [['hardEdge', 2]]);
    const player = state.players[0]!;
    const id = addEnemy(state, player.x, player.y);
    burn(state);
    expect(emberstepDamage(player, slotOf(state))).toBeCloseTo(
      LEVEL_1.damage * damageFactor(player),
      12,
    );
    expect(healthOf(state, id)).toBeCloseTo(HEALTH - LEVEL_1.damage * damageFactor(player), 12);
  });

  it('Tight Spring and Orbit shorten the ticks between burns, floored once', () => {
    const state = emberRun(1, [['tightSpring', 3]]);
    const player = state.players[0]!;
    const slot = slotOf(state);
    expect(emberstepTicks(player, slot)).toBe(weaponTicks(player, EMBERSTEP_BURN_TICKS));
    expect(emberstepTicks(player, slot)).toBeLessThan(EMBERSTEP_BURN_TICKS);
    burn(state);
    expect(slotOf(state).timer).toBe(emberstepTicks(player, slot));
    const orbit = { hero: 'orbit' as const, build: player.build };
    expect(emberstepTicks(orbit, slot)).toBe(weaponTicks(orbit, EMBERSTEP_BURN_TICKS));
    expect(emberstepTicks(orbit, slot)).toBeLessThan(emberstepTicks(player, slot));
  });

  it('Wide Grid grows the half side of new tiles', () => {
    const state = emberRun(1, [['wideGrid', 2]]);
    const player = state.players[0]!;
    expect(areaFactor(player)).toBeGreaterThan(1);
    tick(state);
    expect(slotOf(state).embers[0]!.half).toBeCloseTo(LEVEL_1.half * areaFactor(player), 12);
  });

  it('Spare Parts makes each tile live 50% of the level’s lifetime longer per level', () => {
    for (const level of [1, 2]) {
      const state = emberRun(1, [['spareParts', level]]);
      const player = state.players[0]!;
      expect(emberstepLife(player, slotOf(state))).toBe((LEVEL_1.life * (2 + level)) / 2);
      tick(state);
      expect(slotOf(state).embers[0]!.left).toBe((LEVEL_1.life * (2 + level)) / 2);
    }
  });
});

describe('Emberstep snapshot summary (specs/012-new-weapons-2 contracts/debug-api.md)', () => {
  it('gives cooldown, half, life, damage and the live tiles', () => {
    const state = emberRun(1);
    const player = state.players[0]!;
    expect(emberstepSummary(player, slotOf(state))).toEqual({
      kind: 'emberstep',
      cooldown: EMBERSTEP_BURN_TICKS,
      half: emberstepHalf(player, slotOf(state)),
      life: LEVEL_1.life,
      damage: LEVEL_1.damage,
      tiles: [],
    });
    tick(state);
    expect(emberstepSummary(player, slotOf(state)).tiles).toEqual([
      { x: player.x, y: player.y, left: LEVEL_1.life },
    ]);
  });
});

describe('Cinderpath (specs/018-fusions research.md R11, SC-002)', () => {
  it('burns every 13 ticks', () => {
    const state = cinderRun();
    const player = state.players[0]!;
    expect(slotOf(state).item).toBe('cinderpath');
    expect(emberstepTicks(player, slotOf(state))).toBe(FUSED_STATS.cinderpath.burnTicks);
    expect(FUSED_STATS.cinderpath.burnTicks).toBe(13);
    const id = addEnemy(state, player.x, player.y, 1000);
    const burns: number[] = [];
    slotOf(state).timer = 1;
    for (let t = 0; t < 40; t++) {
      const before = healthOf(state, id)!;
      tick(state);
      if (healthOf(state, id)! < before) burns.push(t);
    }
    expect(burns).toEqual([0, 13, 26, 39]);
  });

  it('lays no tile where a Cube defeated by a plain Emberstep burn stood', () => {
    const state = emberRun(8);
    const player = state.players[0]!;
    tick(state);
    const before = slotOf(state).embers.length;
    const dying = addEnemy(state, player.x + 30, player.y + 10, 1);
    burn(state);
    expect(healthOf(state, dying)).toBeUndefined();
    expect(slotOf(state).embers).toHaveLength(before);
  });

  it('lays a tile where a Cube defeated by the burn stood', () => {
    const state = cinderRun();
    const player = state.players[0]!;
    tick(state);
    expect(slotOf(state).embers).toHaveLength(1);
    const dying = addEnemy(state, player.x + 30, player.y + 10, 1);
    const alive = addEnemy(state, player.x - 30, player.y, 1000);
    burn(state);
    expect(healthOf(state, dying)).toBeUndefined();
    expect(healthOf(state, alive)).toBeDefined();
    const embers = slotOf(state).embers;
    expect(embers).toHaveLength(2);
    expect(embers[1]).toEqual({
      x: player.x + 30,
      y: player.y + 10,
      half: emberstepHalf(player, slotOf(state)),
      left: emberstepLife(player, slotOf(state)),
    });
  });

  it('keeps the tile cap, removing the oldest tiles first', () => {
    const state = cinderRun();
    const player = state.players[0]!;
    tick(state);
    const slot = slotOf(state);
    // Fill to the cap with old tiles far away; the one under the hero stays first.
    for (let k = 1; k < MAX_EMBER_TILES; k++) {
      slot.embers.push({ x: 5000 + k * 100, y: 5000, half: 40, left: 400 });
    }
    expect(slot.embers).toHaveLength(MAX_EMBER_TILES);
    const first = addEnemy(state, player.x + 20, player.y, 1);
    const second = addEnemy(state, player.x - 20, player.y, 1);
    burn(state);
    expect(healthOf(state, first)).toBeUndefined();
    expect(healthOf(state, second)).toBeUndefined();
    const embers = slotOf(state).embers;
    expect(embers).toHaveLength(MAX_EMBER_TILES);
    // The two oldest (the hero's and the first far one) are gone; the new ones are last, in id order.
    expect(embers[0]!.x).toBe(5000 + 2 * 100);
    expect(embers.slice(-2).map((tile) => tile.x)).toEqual([player.x + 20, player.x - 20]);
  });
});
