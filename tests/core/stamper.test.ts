import { describe, expect, it } from 'vitest';
import {
  MAX_STAMPER_BLOCKS,
  ORBIT_TIMER_PERCENT,
  STAMPER_FALL_TICKS,
  TARGET_HALF,
} from '../../src/core/balance';
import { ENEMY_STATS } from '../../src/core/enemies';
import { FUSED_STATS, WEAPON_LEVELS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import { giveItem } from '../../src/core/offers';
import { nextInt } from '../../src/core/rng';
import { createRun } from '../../src/core/run';
import { fireStamper, stamperSummary } from '../../src/core/stamper';
import {
  stamperBlocks,
  stamperDamage,
  stamperHalf,
  stamperTicks,
  type Holder,
} from '../../src/core/stats';
import type { HeroKind, ItemKind, RunState, WeaponSlot } from '../../src/core/types';

const HEALTH = 100;
const CUBE_HALF = ENEMY_STATS.cube.half;

/** A run of `hero` holding Stamper at `level` alone (its own weapon removed) and `passives`. */
function stamperRun(
  level = 1,
  passives: readonly [ItemKind, number][] = [],
  hero: HeroKind = 'dash',
  seed = 3,
): RunState {
  const state = createRun({ seed, heroes: [hero], invulnerable: true });
  const player = state.players[0]!;
  player.build.weapons = [];
  giveItem(player, 'stamper', level);
  for (const [item, itemLevel] of passives) giveItem(player, item, itemLevel);
  return state;
}

function slotOf(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => slot.item === 'stamper')!;
}

/** Adds a Cube at (x, y) with `health`; returns its id. */
function addCube(state: RunState, x: number, y: number, health = HEALTH): number {
  const id = state.nextId;
  state.enemies.push({ id, kind: 'cube', x, y, px: x, py: y, health });
  state.nextId += 1;
  return id;
}

/** One Stamper step, as `fireWeapons` runs it every tick. */
function tick(state: RunState): void {
  fireStamper(state, state.players[0]!, slotOf(state));
}

/** Makes the slot drop on the next step and steps it once. */
function drop(state: RunState): void {
  slotOf(state).timer = 1;
  tick(state);
}

/** Steps the slot until the blocks of the last drop land (`STAMPER_FALL_TICKS` steps after it). */
function fall(state: RunState): void {
  for (let i = 0; i < STAMPER_FALL_TICKS; i++) tick(state);
}

function healthOf(state: RunState, id: number): number | undefined {
  return state.enemies.find((enemy) => enemy.id === id)?.health;
}

const eventKinds = (state: RunState) => state.events.map((e) => [e.kind, e.count]);

/** Ten Cubes inside the target square, far enough apart that a block hits only its own. */
function tenCubes(state: RunState): number[] {
  const ids: number[] = [];
  for (const y of [-150, 150]) {
    for (const x of [-240, -120, 0, 120, 240]) ids.push(addCube(state, x, y));
  }
  return ids;
}

/** The marks a level-2 drop should choose: a partial Fisher–Yates on a copy of the generator. */
function expectedMarks(state: RunState, count: number) {
  const rng = { ...state.rng };
  const candidates = state.enemies.map((e) => ({ x: e.x, y: e.y }));
  const marks: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const j = i + nextInt(rng, candidates.length - i);
    const chosen = candidates[j]!;
    candidates[j] = candidates[i]!;
    candidates[i] = chosen;
    marks.push(chosen);
  }
  return { marks, rng };
}

describe('Stamper drops (specs/011-new-weapons-1 US3, research.md R5)', () => {
  it('drops on 2 different enemies chosen with the run generator, lands 24 ticks later and hits each once (US3 scenario 1)', () => {
    const state = stamperRun(2);
    const ids = tenCubes(state);
    const expected = expectedMarks(state, 2);
    drop(state);
    const slot = slotOf(state);
    expect(slot.blocks).toEqual(
      expected.marks.map((mark) => ({ ...mark, landsIn: STAMPER_FALL_TICKS })),
    );
    expect(slot.blocks[0]).not.toEqual(slot.blocks[1]);
    expect(state.rng).toEqual(expected.rng);
    expect(eventKinds(state)).toEqual([['fire', 1]]);
    expect(slot.timer).toBe(WEAPON_LEVELS.stamper[1]!.ticks);

    for (let i = 1; i < STAMPER_FALL_TICKS; i++) tick(state);
    expect(slot.blocks.map((b) => b.landsIn)).toEqual([1, 1]);
    expect(state.enemies.every((e) => e.health === HEALTH)).toBe(true);
    tick(state);
    expect(slot.blocks).toEqual([]);
    const damage = WEAPON_LEVELS.stamper[1]!.damage;
    const hit = ids.filter((id) => healthOf(state, id) === HEALTH - damage);
    expect(hit).toHaveLength(2);
    expect(ids.filter((id) => healthOf(state, id) === HEALTH)).toHaveLength(8);
    const marked = hit.map((id) => state.enemies.find((e) => e.id === id)!);
    expect(marked.map((e) => ({ x: e.x, y: e.y }))).toEqual(expect.arrayContaining(expected.marks));
  });

  it('makes the same choices for the same seed and different ones for another', () => {
    const marks = (seed: number) => {
      const state = stamperRun(2, [], 'dash', seed);
      tenCubes(state);
      drop(state);
      return slotOf(state).blocks;
    };
    expect(marks(11)).toEqual(marks(11));
    const seeds = [12, 13, 14, 15, 16].map((seed) => JSON.stringify(marks(seed)));
    expect(new Set(seeds).size).toBeGreaterThan(1);
  });

  it('hits every enemy overlapping the impact square once, and no other', () => {
    const state = stamperRun(1);
    const a = addCube(state, 100, 0);
    const b = addCube(state, 100 + 30, 0); // 30 apart: inside each other's impact reach of 38
    const c = addCube(state, 100 + 90, 0); // 90 from A, 60 from B: outside both
    state.enemies = state.enemies.filter((e) => e.id !== c);
    drop(state); // only A and B can be marked
    state.enemies.push({ id: c, kind: 'cube', x: 190, y: 0, px: 190, py: 0, health: HEALTH });
    fall(state);
    const damage = WEAPON_LEVELS.stamper[0]!.damage;
    expect(healthOf(state, a)).toBe(HEALTH - damage);
    expect(healthOf(state, b)).toBe(HEALTH - damage);
    expect(healthOf(state, c)).toBe(HEALTH);
    expect(eventKinds(state)).toEqual([
      ['fire', 1],
      ['hit', 2],
    ]);
  });

  it('misses an enemy that walked away from the mark', () => {
    const state = stamperRun(1);
    const a = addCube(state, 100, 0);
    drop(state);
    const enemy = state.enemies[0]!;
    enemy.x = 100 + stamperHalf(state.players[0]!, slotOf(state)) + CUBE_HALF;
    fall(state);
    expect(healthOf(state, a)).toBe(HEALTH);
    expect(slotOf(state).blocks).toEqual([]);
    expect(eventKinds(state)).toEqual([['fire', 1]]);
  });

  it('still lands after its enemy was defeated, on whatever stands on the mark', () => {
    const state = stamperRun(1);
    const a = addCube(state, 100, 0);
    drop(state);
    state.enemies = state.enemies.filter((e) => e.id !== a);
    const b = addCube(state, 110, 10);
    fall(state);
    expect(healthOf(state, b)).toBe(HEALTH - WEAPON_LEVELS.stamper[0]!.damage);
  });

  it('defeats an enemy the landing brings to 0, which drops a gem', () => {
    const state = stamperRun(1);
    addCube(state, 100, 0, 1);
    drop(state);
    fall(state);
    expect(state.enemies).toEqual([]);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
    expect(eventKinds(state)).toEqual([
      ['fire', 1],
      ['defeat', 1],
    ]);
  });

  it('drops one block per enemy when there are fewer enemies than blocks', () => {
    const state = stamperRun(WEAPON_TOP_LEVEL);
    addCube(state, 100, 0);
    addCube(state, -100, 0);
    const rng = { ...state.rng };
    drop(state);
    expect(slotOf(state).blocks).toHaveLength(2);
    nextInt(rng, 2);
    nextInt(rng, 1);
    expect(state.rng).toEqual(rng);
  });

  it('waits at 0 without an enemy in the target square, then drops as soon as one is inside', () => {
    const state = stamperRun(1);
    const outside = addCube(state, TARGET_HALF + 1, 0);
    const rng = { ...state.rng };
    drop(state);
    expect(slotOf(state).timer).toBe(0);
    expect(slotOf(state).blocks).toEqual([]);
    expect(state.rng).toEqual(rng);
    expect(state.events).toEqual([]);
    tick(state);
    expect(slotOf(state).timer).toBe(0);
    state.enemies.find((e) => e.id === outside)!.x = TARGET_HALF;
    tick(state);
    expect(slotOf(state).blocks).toEqual([{ x: TARGET_HALF, y: 0, landsIn: STAMPER_FALL_TICKS }]);
    expect(slotOf(state).timer).toBe(WEAPON_LEVELS.stamper[0]!.ticks);
  });

  it('drops again one interval later while earlier blocks may still fall', () => {
    const state = stamperRun(1, [['tightSpring', 5]]);
    addCube(state, 100, 0, 1e6);
    drop(state);
    const ticks = stamperTicks(state.players[0]!, slotOf(state));
    for (let i = 1; i < ticks; i++) tick(state);
    expect(slotOf(state).blocks).toHaveLength(0);
    tick(state);
    expect(slotOf(state).blocks).toHaveLength(1);
  });
});

describe('Stamper and the passives (specs/011-new-weapons-1 FR-004)', () => {
  const row = WEAPON_LEVELS.stamper[0]!;

  it('Hard Edge multiplies the damage per block', () => {
    const state = stamperRun(1, [['hardEdge', 2]]);
    expect(stamperDamage(state.players[0]!, slotOf(state))).toBeCloseTo(row.damage * 1.34, 9);
    const a = addCube(state, 100, 0);
    drop(state);
    fall(state);
    expect(healthOf(state, a)).toBeCloseTo(HEALTH - row.damage * 1.34, 9);
  });

  it('Tight Spring and Orbit shorten the ticks between drops, floored once, but never the fall', () => {
    const spring = stamperRun(1, [['tightSpring', 5]]);
    expect(stamperTicks(spring.players[0]!, slotOf(spring))).toBe(
      Math.floor((row.ticks * 60) / 100),
    );
    const orbit = stamperRun(1, [['tightSpring', 1]], 'orbit');
    expect(stamperTicks(orbit.players[0]!, slotOf(orbit))).toBe(
      Math.floor((row.ticks * 92 * ORBIT_TIMER_PERCENT) / 10000),
    );
    for (const state of [spring, orbit]) {
      const a = addCube(state, 100, 0);
      drop(state);
      expect(slotOf(state).blocks[0]!.landsIn).toBe(STAMPER_FALL_TICKS);
      for (let i = 1; i < STAMPER_FALL_TICKS; i++) tick(state);
      expect(healthOf(state, a)).toBe(HEALTH);
      tick(state);
      expect(healthOf(state, a)).toBeLessThan(HEALTH);
    }
  });

  it('Wide Grid grows the impact half side', () => {
    const state = stamperRun(1, [['wideGrid', 5]]);
    expect(stamperHalf(state.players[0]!, slotOf(state))).toBeCloseTo(row.half * 1.4, 9);
    const a = addCube(state, 100, 0);
    drop(state);
    // 45 from the mark: outside 26 + 12, inside 36.4 + 12.
    const far = addCube(state, 145, 0);
    fall(state);
    expect(healthOf(state, a)).toBeLessThan(HEALTH);
    expect(healthOf(state, far)).toBeLessThan(HEALTH);
  });

  it('Spare Parts adds one block per drop per level, capped at 8', () => {
    const low = stamperRun(1, [['spareParts', 2]]);
    expect(stamperBlocks(low.players[0]!, slotOf(low))).toBe(row.blocks + 2);
    for (let i = 0; i < 6; i++) addCube(low, -250 + i * 100, 0);
    drop(low);
    expect(low.players[0]!.build.weapons[0]!.blocks).toHaveLength(row.blocks + 2);
    // Spare Parts tops out at 2 today; a deeper holder shows the cap.
    const deep: Holder = {
      hero: 'dash',
      build: { weapons: [], passives: [{ item: 'spareParts', level: 10 }] },
    };
    expect(stamperBlocks(deep, { item: 'stamper', level: WEAPON_TOP_LEVEL })).toBe(
      MAX_STAMPER_BLOCKS,
    );
  });
});

describe('Stamper summary (specs/011-new-weapons-1 contracts/debug-api.md)', () => {
  it('reports the cooldown, stats and falling blocks', () => {
    const state = stamperRun(4);
    const player = state.players[0]!;
    expect(stamperSummary(player, slotOf(state))).toEqual({
      kind: 'stamper',
      cooldown: WEAPON_LEVELS.stamper[3]!.ticks,
      blocks: 2,
      half: 28,
      damage: 2.5,
      falling: [],
    });
    addCube(state, 100, 0);
    drop(state);
    tick(state);
    const summary = stamperSummary(player, slotOf(state));
    expect(summary.falling).toEqual([{ x: 100, y: 0, landsIn: STAMPER_FALL_TICKS - 1 }]);
    expect(Object.isFrozen(summary.falling)).toBe(true);
    expect(Object.isFrozen(summary.falling[0])).toBe(true);
  });
});

describe('Quakeblock (specs/018-fusions research.md R10, SC-002)', () => {
  /** A run of Dash holding Quakeblock alone, with one block about to land on (0, 100). */
  function quakeRun(): RunState {
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true });
    const player = state.players[0]!;
    player.build.weapons = [];
    giveItem(player, 'quakeblock', 1);
    const slot = player.build.weapons[0]!;
    slot.timer = 1000;
    slot.blocks = [{ x: 0, y: 100, landsIn: 1 }];
    return state;
  }
  const quakeSlot = (state: RunState) => state.players[0]!.build.weapons[0]!;

  it('hits an enemy in the impact square for full damage, one only in the wide square for half, each once', () => {
    const state = quakeRun();
    const row = FUSED_STATS.quakeblock;
    const impact = addCube(state, 0, 100);
    const edge = addCube(state, row.half + CUBE_HALF - 1, 100); // touches the impact square
    const wide = addCube(state, row.half + CUBE_HALF + 10, 100); // only in the wide square
    const out = addCube(state, row.wideHalf + CUBE_HALF + 1, 100); // past the wide square
    fireStamper(state, state.players[0]!, quakeSlot(state));
    expect(quakeSlot(state).blocks).toEqual([]);
    expect(healthOf(state, impact)).toBe(HEALTH - row.damage);
    expect(healthOf(state, edge)).toBe(HEALTH - row.damage);
    expect(healthOf(state, wide)).toBe(HEALTH - row.damage * row.shock);
    expect(healthOf(state, out)).toBe(HEALTH);
    expect(eventKinds(state)).toEqual([['hit', 3]]);
  });

  it('Wide Grid grows the wide square; the summary reports it and the shock, Stamper neither', () => {
    const state = quakeRun();
    const player = state.players[0]!;
    const row = FUSED_STATS.quakeblock;
    expect(stamperSummary(player, quakeSlot(state))).toMatchObject({
      wideHalf: row.wideHalf,
      shock: row.shock,
    });
    giveItem(player, 'wideGrid', 1);
    expect(stamperSummary(player, quakeSlot(state)).wideHalf).toBeGreaterThan(row.wideHalf);
    const plain = stamperRun(WEAPON_TOP_LEVEL);
    expect(stamperSummary(plain.players[0]!, slotOf(plain))).not.toHaveProperty('wideHalf');
  });
});
