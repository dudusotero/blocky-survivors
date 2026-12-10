import { describe, expect, it } from 'vitest';
import { stepUntil } from '../bounded';
import {
  BRICK_MAX_HEALTH,
  BOLT_RANGE,
  BOLT_SPEED,
  BRICK_DAMAGE_TAKEN,
  CUBE_CONTACT_DAMAGE,
  CUBE_HEALTH,
  DASH_MAX_HEALTH,
  MAX_BOLTS_PER_SHOT,
  SPREAD_TURNS,
  TARGET_HALF,
} from '../../src/core/balance';
import {
  applyContactDamage,
  applyRegeneration,
  findTargets,
  fireWeapons,
  updateBolts,
} from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { FUSED_STATS, WEAPON_LEVELS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import { eligibleCards, giveItem } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { boltTicks, pulseTicks, satelliteSpeed } from '../../src/core/stats';
import type {
  GameEventKind,
  HeroKind,
  RunState,
  StartItem,
  WeaponKind,
  WeaponSlot,
} from '../../src/core/types';

/** Ticks between Bolt shots at level 1. */
const BOLT_COOLDOWN = WEAPON_LEVELS.bolt[0]!.ticks;

function newRun(
  invulnerable = false,
  hero: HeroKind = 'dash',
  startItems: readonly StartItem[] = [],
): RunState {
  return createRun({ seed: 9, heroes: [hero], invulnerable, startItems });
}

/** Player 0's slot of `weapon`. */
function slotOf(state: RunState, weapon: WeaponKind = 'bolt'): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => slot.item === weapon)!;
}

function addCube(state: RunState, x: number, y: number): void {
  state.enemies.push({ id: state.nextId, kind: 'cube', x, y, px: x, py: y, health: CUBE_HEALTH });
  state.nextId += 1;
}

function addBolt(state: RunState, x: number, y: number, dx: number, dy: number): void {
  state.bolts.push({
    id: state.nextId,
    owner: 0,
    x,
    y,
    px: x,
    py: y,
    dx,
    dy,
    travelled: 0,
    pierce: 1,
    hit: [],
    rivet: false,
  });
  state.nextId += 1;
}

describe('Bolt targeting', () => {
  it('does not fire without a Cube and keeps its cooldown at 0', () => {
    const state = newRun();
    fireWeapons(state);
    expect(state.bolts).toHaveLength(0);
    expect(slotOf(state).timer).toBe(0);
  });

  it('never targets a Cube outside the target square, even when it is the nearest', () => {
    const state = newRun();
    addCube(state, TARGET_HALF + 1, 0);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(0);

    addCube(state, TARGET_HALF - 10, TARGET_HALF - 10);
    expect(findTargets(state, state.players[0]!, 1)[0]?.id).toBe(2);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(1);
    expect(slotOf(state).timer).toBe(BOLT_COOLDOWN);
  });

  it('fires at the nearest Cube from the hero, then waits for its cooldown', () => {
    const state = newRun();
    addCube(state, 200, 0);
    addCube(state, 0, -100);
    fireWeapons(state);
    expect(state.bolts[0]).toMatchObject({ owner: 0, x: 0, y: 0, dx: 0, dy: -1 });
    for (let i = 1; i < BOLT_COOLDOWN; i++) fireWeapons(state);
    expect(state.bolts).toHaveLength(1);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(2);
  });
});

describe('Bolt flight', () => {
  it('is removed when it leaves the target square', () => {
    const state = newRun();
    addBolt(state, 0, 0, 1, 0);
    // Ten times the updates a bolt can live before its range removes it.
    const maxUpdates = 10 * Math.ceil(BOLT_RANGE / BOLT_SPEED);
    const updates = stepUntil(
      () => state.bolts.length === 0,
      () => updateBolts(state),
      maxUpdates,
      'bolt removed',
    );
    expect(updates).toBe(Math.ceil((TARGET_HALF + 1) / BOLT_SPEED));
    expect(updates * BOLT_SPEED).toBeLessThan(BOLT_RANGE);
  });

  it('is removed at its range', () => {
    const state = newRun();
    const d = Math.sqrt(0.5);
    addBolt(state, 0, 0, d, d);
    const rangeUpdates = Math.ceil(BOLT_RANGE / BOLT_SPEED);
    for (let i = 1; i < rangeUpdates; i++) updateBolts(state);
    expect(state.bolts).toHaveLength(1);
    expect(state.bolts[0]!.x).toBeLessThan(TARGET_HALF);
    updateBolts(state);
    expect(state.bolts).toHaveLength(0);
  });

  it('kills a Cube with two hits and counts the kill', () => {
    const state = newRun();
    addCube(state, 100, 0);
    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.bolts).toHaveLength(0);
    expect(state.enemies[0]!.health).toBe(CUBE_HEALTH - 1);
    expect(state.kills).toBe(0);

    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
  });
});

describe('contact damage', () => {
  it('costs health for each touching Cube', () => {
    const state = newRun();
    addCube(state, 0, 0);
    addCube(state, 10, -10);
    addCube(state, -20, 5);
    addCube(state, 100, 0);
    applyContactDamage(state);
    expect(state.players[0]!.health).toBe(DASH_MAX_HEALTH - 3);
  });

  it('counts Cubes pressed at the reach and within the 1-unit margin, not beyond (US2-2, SC-005)', () => {
    for (const [hero, reach, maxHealth, factor] of [
      ['dash', 12 + 12, DASH_MAX_HEALTH, 1],
      ['brick', 20 + 12, BRICK_MAX_HEALTH, BRICK_DAMAGE_TAKEN],
    ] as const) {
      const state = newRun(false, hero);
      addCube(state, reach, 0);
      addCube(state, -reach, 0);
      addCube(state, 0, reach);
      addCube(state, 0, -(reach + 0.5));
      addCube(state, reach + 1.5, reach); // beyond the margin
      applyContactDamage(state);
      expect(maxHealth - state.players[0]!.health, hero).toBe(4 * CUBE_CONTACT_DAMAGE * factor);
    }
  });

  it('does not hurt an invulnerable hero', () => {
    const state = newRun(true);
    addCube(state, 0, 0);
    applyContactDamage(state);
    expect(state.players[0]!.health).toBe(DASH_MAX_HEALTH);
  });
});

describe("Brick's armor and regeneration (US2-2, SC-003)", () => {
  it('loses less health than Dash from the same touch, with its larger body', () => {
    const dash = newRun();
    const brick = newRun(false, 'brick');
    for (const state of [dash, brick]) {
      addCube(state, 0, 0);
      addCube(state, 28, 0); // touches Brick's body (half 20), not Dash's (half 12)
      applyContactDamage(state);
    }
    const dashLoss = DASH_MAX_HEALTH - dash.players[0]!.health;
    const brickLoss = BRICK_MAX_HEALTH - brick.players[0]!.health;
    expect(dashLoss).toBe(1);
    expect(brickLoss).toBe(2 * 0.625);
    expect(brickLoss / 2).toBeLessThan(dashLoss);
  });

  it('heals while untouched, never above its maximum, and not at 0 health', () => {
    const state = newRun(false, 'brick');
    const brick = state.players[0]!;
    brick.health = BRICK_MAX_HEALTH - 1;
    applyRegeneration(state);
    expect(brick.health).toBeGreaterThan(BRICK_MAX_HEALTH - 1);
    for (let i = 0; i < 100; i++) applyRegeneration(state);
    expect(brick.health).toBe(BRICK_MAX_HEALTH);
    brick.health = 0;
    applyRegeneration(state);
    expect(brick.health).toBe(0);
  });
});

describe('Bolt levels', () => {
  it('kills a Cube in one hit at level 6, the first level whose damage (2.5) reaches its health (read at hit time), and drops its gem', () => {
    const state = newRun();
    expect(WEAPON_LEVELS.bolt[4]!.damage).toBeLessThan(CUBE_HEALTH);
    expect(WEAPON_LEVELS.bolt[5]!.damage).toBe(2.5);
    expect(WEAPON_LEVELS.bolt[5]!.damage).toBeGreaterThanOrEqual(CUBE_HEALTH);
    slotOf(state).level = 6;
    addCube(state, 100, 0);
    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
  });

  it('kills a Chip with one base Bolt, counts the kill and drops one gem', () => {
    const state = newRun();
    const health = ENEMY_STATS.chip.health;
    state.enemies.push({ id: state.nextId, kind: 'chip', x: 100, y: 0, px: 100, py: 0, health });
    state.nextId += 1;
    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
  });

  it('fires more often at level 3 (42 ticks between shots)', () => {
    const state = newRun();
    slotOf(state).level = 3;
    const ticks = WEAPON_LEVELS.bolt[2]!.ticks;
    expect(ticks).toBeLessThan(BOLT_COOLDOWN);
    addCube(state, 200, 0);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(WEAPON_LEVELS.bolt[2]!.count);
    state.bolts = [];
    expect(slotOf(state).timer).toBe(ticks);
    for (let i = 1; i < ticks; i++) fireWeapons(state);
    expect(state.bolts).toHaveLength(0);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(WEAPON_LEVELS.bolt[2]!.count);
  });

  it('aims two Bolts at the two nearest Cubes', () => {
    const state = newRun();
    slotOf(state).level = 2; // 2 Bolts per shot
    addCube(state, 200, 0);
    addCube(state, 0, -100);
    fireWeapons(state);
    expect(state.bolts.map((b) => [b.id, b.dx, b.dy])).toEqual([
      [3, 0, -1],
      [4, 1, 0],
    ]);
  });

  it('turns the second Bolt by the first spread entry when only one Cube is in range', () => {
    const state = newRun();
    slotOf(state).level = 2; // 2 Bolts per shot
    addCube(state, 100, 0);
    fireWeapons(state);
    const turn = SPREAD_TURNS[0]!;
    expect(state.bolts.map((b) => [b.dx, b.dy])).toEqual([
      [1, 0],
      [turn.cos, turn.sin],
    ]);
  });
});

/**
 * Gives player 0 a pending offer of the first three eligible cards, which must hold the NEW card of
 * `weapon`, and chooses that card through a decision step; returns the tick of the choice.
 */
function takeNewWeapon(state: RunState, weapon: WeaponKind): number {
  const player = state.players[0]!;
  player.offer = eligibleCards(player.build).slice(0, 3);
  const choice = player.offer.findIndex((card) => card.item === weapon && card.card === 'new');
  expect(choice, `NEW ${weapon} offered`).toBeGreaterThanOrEqual(0);
  const tick = state.tick;
  expect(stepRun(state, [{ moveX: 0, moveY: 0, choice }])).toBe(true);
  expect(state.tick).toBe(tick);
  expect(player.offer).toBeNull();
  expect(state.events).toEqual([{ kind: 'upgrade', player: 0, enemy: null, count: 1 }]);
  return tick;
}

/** Steps `ticks` ticks without input and without spawns. */
function idle(state: RunState, ticks: number): void {
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  for (let i = 0; i < ticks; i++) stepRun(state, [{ moveX: 0, moveY: 0 }]);
}

function addEnemy(state: RunState, kind: 'cube' | 'slab', x: number, y: number, health: number) {
  state.enemies.push({ id: state.nextId, kind, x, y, px: x, py: y, health });
  state.nextId += 1;
}

const kinds = (state: RunState): GameEventKind[] => state.events.map((event) => event.kind);

describe('a second weapon (specs/009-build-slots US2)', () => {
  it('lets Dash take a NEW Pulse; within 60 ticks both a Bolt and a pulse damage enemies (US2-1, SC-003)', () => {
    const state = newRun();
    idle(state, 20);
    takeNewWeapon(state, 'pulse');
    expect(state.players[0]!.build.weapons.map((slot) => [slot.item, slot.level])).toEqual([
      ['bolt', 1],
      ['pulse', 1],
    ]);
    addEnemy(state, 'slab', 40, 0, 1000);
    const slab = state.enemies[0]!;
    const boltDamage = WEAPON_LEVELS.bolt[0]!.damage;
    const pulseDamage = WEAPON_LEVELS.pulse[0]!.damage;
    let boltDrops = 0;
    let pulseDrops = 0;
    for (let i = 0; i < 60; i++) {
      const before = slab.health;
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
      const drop = before - slab.health;
      const hit = kinds(state).includes('hit');
      const pulse = kinds(state).includes('pulse');
      if (hit && !pulse) {
        expect(drop).toBeCloseTo(boltDamage, 9);
        boltDrops += 1;
      } else if (pulse && !hit) {
        expect(drop).toBeCloseTo(pulseDamage, 9);
        pulseDrops += 1;
      } else if (hit && pulse) {
        expect(drop).toBeCloseTo(boltDamage + pulseDamage, 9);
        boltDrops += 1;
        pulseDrops += 1;
      } else {
        expect(drop).toBe(0);
      }
    }
    expect(state.enemies).toEqual([slab]);
    expect(boltDrops).toBeGreaterThanOrEqual(1);
    expect(pulseDrops).toBeGreaterThanOrEqual(1);
  });
});

describe('a weapon taken mid-run starts as at run start (specs/009-build-slots research.md R4)', () => {
  it('fires a NEW Bolt on the next tick with a target', () => {
    const state = newRun(false, 'brick');
    idle(state, 100);
    takeNewWeapon(state, 'bolt');
    expect(slotOf(state, 'bolt')).toEqual({
      item: 'bolt',
      level: 1,
      timer: 0,
      angle: 0,
      rehits: [],
      strike: null,
      blocks: [],
      tiles: [],
      swipe: null,
      embers: [],
      volley: null,
      beats: 0,
    });
    addEnemy(state, 'cube', 150, 0, CUBE_HEALTH);
    stepRun(state, [{ moveX: 0, moveY: 0 }]);
    expect(state.bolts).toHaveLength(1);
    expect(kinds(state)).toContain('fire');
    expect(slotOf(state, 'bolt').timer).toBe(BOLT_COOLDOWN);
  });

  it.each<HeroKind>(['dash', 'orbit'])(
    'pulses a NEW Pulse of %s first one interval after the choice',
    (hero) => {
      const state = newRun(false, hero);
      idle(state, 37);
      const tick = takeNewWeapon(state, 'pulse');
      const player = state.players[0]!;
      const slot = slotOf(state, 'pulse');
      const interval = pulseTicks(player, slot);
      expect(interval).toBe(hero === 'orbit' ? 11 : 15);
      expect([slot.timer, slot.angle, slot.rehits]).toEqual([interval, 0, []]);
      addEnemy(state, 'slab', 40, 0, 1000);
      const pulses: number[] = [];
      for (let i = 0; i < 2 * interval; i++) {
        stepRun(state, [{ moveX: 0, moveY: 0 }]);
        if (kinds(state).includes('pulse')) pulses.push(state.tick - tick);
      }
      expect(pulses).toEqual([interval, 2 * interval]);
    },
  );

  it('starts NEW Satellites from angle 0 with no re-hit memory', () => {
    const state = newRun();
    idle(state, 50);
    takeNewWeapon(state, 'satellites');
    const slot = slotOf(state, 'satellites');
    expect([slot.level, slot.timer, slot.angle, slot.rehits]).toEqual([1, 0, 0, []]);
    stepRun(state, [{ moveX: 0, moveY: 0 }]);
    expect(slot.angle).toBe(satelliteSpeed(state.players[0]!, slot));
  });

  it('defeats an enemy hit by Pulse and Satellites in one tick once, with one gem', () => {
    for (const pulseFirst of [true, false]) {
      const state = newRun(false, 'brick', [{ item: 'satellites', level: 1 }]);
      // The tether from Brick to satellite 0 crosses (30, 0) after this call's advance.
      addEnemy(state, 'cube', 30, 0, 0.1);
      slotOf(state, 'pulse').timer = pulseFirst ? 1 : 5;
      fireWeapons(state);
      expect(state.kills, `pulse first: ${pulseFirst}`).toBe(1);
      expect(state.enemies).toHaveLength(0);
      expect(state.gems).toHaveLength(1);
      expect(state.events.filter((e) => e.kind === 'defeat')).toEqual([
        { kind: 'defeat', player: 0, enemy: 'cube', count: 1 },
      ]);
      expect(slotOf(state, 'satellites').rehits).toEqual([]);
    }
  });

  it('defeats an enemy hit by a Bolt and a pulse in one tick once, with one gem', () => {
    const state = newRun(true, 'dash', [{ item: 'pulse', level: 1 }]);
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    addEnemy(state, 'cube', 40, 0, 0.2); // walks to 38.8 this tick, inside the pulse area
    addBolt(state, 20, 0, 1, 0); // flies to 28 this tick and hits it
    slotOf(state, 'pulse').timer = 1;
    stepRun(state, [{ moveX: 0, moveY: 0 }]);
    expect(state.kills).toBe(1);
    expect(state.enemies).toHaveLength(0);
    expect(state.gems).toHaveLength(1);
    expect(state.events.filter((e) => e.kind === 'defeat')).toEqual([
      { kind: 'defeat', player: 0, enemy: 'cube', count: 1 },
    ]);
    expect(kinds(state)).not.toContain('pulse');
    expect(slotOf(state, 'pulse').timer).toBe(
      pulseTicks(state.players[0]!, slotOf(state, 'pulse')),
    );
  });
});

describe('passive items on Bolt (specs/009-build-slots US3)', () => {
  it('gives Orbit’s Bolt fewer ticks between shots than Dash’s at every Bolt level (US3-2)', () => {
    const dash = newRun(false, 'dash').players[0]!;
    const orbit = newRun(false, 'orbit', [{ item: 'bolt', level: 1 }]).players[0]!;
    for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
      expect(boltTicks(orbit, { item: 'bolt', level }), `level ${level}`).toBeLessThan(
        boltTicks(dash, { item: 'bolt', level }),
      );
    }
  });

  it('fires 8 Bolts at Bolt level 8 with Spare Parts 2, main then the 7 spread turns for one enemy', () => {
    expect(WEAPON_LEVELS.bolt[WEAPON_TOP_LEVEL - 1]!.count + 2).toBe(MAX_BOLTS_PER_SHOT);
    const state = newRun();
    const player = state.players[0]!;
    slotOf(state).level = WEAPON_TOP_LEVEL;
    giveItem(player, 'spareParts', 2);
    addCube(state, 0, -100);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(MAX_BOLTS_PER_SHOT);
    // Main direction (0, −1); each turn rotates it: (x cos − y sin, x sin + y cos).
    expect(state.bolts.map((b) => [b.dx, b.dy])).toEqual([
      [0, -1],
      ...SPREAD_TURNS.slice(0, MAX_BOLTS_PER_SHOT - 1).map((turn) => [turn.sin, -turn.cos]),
    ]);
  });

  it('aims 8 Bolts at the enemies nearest first, then spreads the rest around the nearest', () => {
    const state = newRun();
    const player = state.players[0]!;
    slotOf(state).level = WEAPON_TOP_LEVEL;
    giveItem(player, 'spareParts', 2);
    addCube(state, 200, 0);
    addCube(state, 0, 150);
    addCube(state, TARGET_HALF + 50, 0); // outside the target square: never aimed at
    addCube(state, -100, 0);
    fireWeapons(state);
    const turns = SPREAD_TURNS.slice(0, MAX_BOLTS_PER_SHOT - 3);
    expect(state.bolts.map((b) => [b.dx, b.dy])).toEqual([
      [-1, 0],
      [0, 1],
      [1, 0],
      ...turns.map((turn) => [-turn.cos, -turn.sin]),
    ]);
    expect(slotOf(state).timer).toBe(boltTicks(player, slotOf(state)));
  });
});

describe('Rivetstorm (specs/018-fusions research.md R6, SC-002)', () => {
  const TOUGH = 1e6;

  function addTough(state: RunState, x: number): number {
    const id = state.nextId;
    state.enemies.push({ id, kind: 'cube', x, y: 0, px: x, py: 0, health: TOUGH });
    state.nextId += 1;
    return id;
  }

  /** Flies one projectile of player 0 along the x axis through Cubes at `xs`; damage each took. */
  function throughLine(state: RunState, xs: readonly number[], rivet: boolean): number[] {
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    const ids = xs.map((x) => addTough(state, x));
    addBolt(state, 0, 0, 1, 0);
    if (rivet) state.bolts[0] = { ...state.bolts[0]!, pierce: 3, rivet: true };
    stepUntil(
      () => state.bolts.length === 0,
      () => updateBolts(state),
      200,
      'projectile gone',
    );
    return ids.map((id) => TOUGH - state.enemies.find((e) => e.id === id)!.health);
  }

  it('fires 9 rivets per shot that each pierce 3 enemies', () => {
    const state = newRun(true, 'dash', [{ item: 'rivetstorm', level: 1 }]);
    addTough(state, 100);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(9);
    expect(state.bolts.every((b) => b.rivet && b.pierce === 3 && b.hit.length === 0)).toBe(true);
  });

  it('a rivet hits 3 Cubes placed on one line, each once, the later two at the pierce share, and a plain Bolt stops at its first hit', () => {
    const rivetstorm = newRun(true, 'dash', [{ item: 'rivetstorm', level: 1 }]);
    const { damage, pierceShare } = FUSED_STATS.rivetstorm;
    expect(pierceShare).toBeGreaterThan(0);
    expect(pierceShare).toBeLessThan(1);
    const taken = throughLine(rivetstorm, [60, 100, 140, 180], true);
    expect(taken[0]).toBe(damage);
    expect(taken[1]).toBeCloseTo(damage * pierceShare, 6);
    expect(taken[2]).toBeCloseTo(damage * pierceShare, 6);
    expect(taken[3]).toBe(0);
    expect(throughLine(newRun(true, 'dash'), [60, 100], false)).toEqual([1, 0]);
  });
});
