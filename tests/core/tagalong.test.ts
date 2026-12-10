import { describe, expect, it } from 'vitest';
import {
  CHIP_HEALTH,
  CUBE_HEALTH,
  MAX_ENTOURAGE_DRONES,
  MAX_TAGALONG_DRONES,
  SLAB_HEALTH,
  TAGALONG_DRONE_RADIUS,
} from '../../src/core/balance';
import { baseWeapon, FUSED_STATS, topLevel, WEAPON_LEVELS } from '../../src/core/items';
import { giveItem } from '../../src/core/offers';
import { createRun } from '../../src/core/run';
import {
  areaFactor,
  damageFactor,
  tagalongDamage,
  tagalongDrones,
  tagalongRange,
  tagalongSpots,
  tagalongTicks,
  weaponTicks,
} from '../../src/core/stats';
import { fireTagalong, tagalongSummary } from '../../src/core/tagalong';
import type { EnemyKind, ItemKind, RunState, WeaponSlot } from '../../src/core/types';

const HEALTH = 100;
const LEVEL_1 = WEAPON_LEVELS.tagalong[0]!;
const LEVEL_4 = WEAPON_LEVELS.tagalong[3]!;

/** A run of Dash at (0, 0) holding Tagalong at `level` alone (its own weapon removed) and `passives`; no spawns. */
function tagalongRun(level = 1, passives: readonly [ItemKind, number][] = []): RunState {
  const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  const player = state.players[0]!;
  player.build.weapons = [];
  giveItem(player, 'tagalong', level);
  for (const [item, itemLevel] of passives) giveItem(player, item, itemLevel);
  return state;
}

/** A run of Dash at (0, 0) holding Entourage alone (its own weapon removed); no spawns. */
function entourageRun(): RunState {
  const state = tagalongRun(1);
  state.players[0]!.build.weapons = [];
  giveItem(state.players[0]!, 'entourage', 1);
  return state;
}

/** The Tagalong-family slot: Tagalong or Entourage. */
function slotOf(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => baseWeapon(slot.item) === 'tagalong')!;
}

/** Adds an enemy of `kind` at (x, y) with `health`; returns its id. */
function addEnemy(
  state: RunState,
  x: number,
  y: number,
  health = HEALTH,
  kind: EnemyKind = 'cube',
): number {
  const id = state.nextId;
  state.enemies.push({ id, kind, x, y, px: x, py: y, health });
  state.nextId += 1;
  return id;
}

/** Runs one tick of Tagalong alone, with fresh events. */
function tick(state: RunState): void {
  state.events = [];
  fireTagalong(state, state.players[0]!, slotOf(state));
}

/** Makes the slot ready on its next tick and runs that tick alone. */
function fire(state: RunState): void {
  slotOf(state).timer = 1;
  tick(state);
}

/** Ids of the targets of the last volley, in drone order. */
function targets(state: RunState): number[] {
  return slotOf(state).volley!.shots.map((shot) => shot.target.id);
}

function healthOf(state: RunState, id: number): number | undefined {
  return state.enemies.find((enemy) => enemy.id === id)?.health;
}

function eventCount(state: RunState, kind: string): number {
  return state.events.filter((e) => e.kind === kind).reduce((sum, e) => sum + e.count, 0);
}

describe('Tagalong picks on the toughest (specs/012-new-weapons-2 US4, FR-003)', () => {
  it('at level 4 the first drone hits the Slab and the second the Cube nearer to it, each for level 4’s damage (US4 scenario 1)', () => {
    const state = tagalongRun(4);
    // Drone 0 sits straight up at (0, −40), drone 1 straight down at (0, 40).
    const farCube = addEnemy(state, -50, -30, CUBE_HEALTH, 'cube');
    const slab = addEnemy(state, 100, 0, SLAB_HEALTH, 'slab');
    const nearCube = addEnemy(state, -50, 30, CUBE_HEALTH, 'cube');
    addEnemy(state, 60, 60, CHIP_HEALTH, 'chip');
    fire(state);
    const volley = slotOf(state).volley!;
    expect(volley.tick).toBe(state.tick);
    expect(volley.shots).toEqual([
      {
        drone: 0,
        target: { id: slab, kind: 'slab', health: SLAB_HEALTH, x: 100, y: 0 },
        splash: [],
      },
      {
        drone: 1,
        target: { id: nearCube, kind: 'cube', health: CUBE_HEALTH, x: -50, y: 30 },
        splash: [],
      },
    ]);
    expect(LEVEL_4.damage).toBe(3);
    expect(healthOf(state, slab)).toBe(SLAB_HEALTH - LEVEL_4.damage);
    expect(healthOf(state, nearCube)).toBeUndefined();
    expect(healthOf(state, farCube)).toBe(CUBE_HEALTH);
  });

  it('places drones 40 from the holder, straight up first, evenly spread for 2 to 4', () => {
    const at = (spare: number) => {
      const state = tagalongRun(1, spare > 0 ? [['spareParts', spare]] : []);
      const player = state.players[0]!;
      player.x = 10;
      player.y = 20;
      return tagalongSpots(player, slotOf(state));
    };
    expect(TAGALONG_DRONE_RADIUS).toBe(40);
    expect(at(0)).toEqual([{ x: 10, y: -20 }]);
    expect(at(1)).toEqual([
      { x: 10, y: -20 },
      { x: 10, y: 60 },
    ]);
    const three = at(2);
    expect(three).toHaveLength(3);
    expect(three[0]).toEqual({ x: 10, y: -20 });
    expect(three[1]!.x).toBeCloseTo(10 + 20 * Math.sqrt(3), 9);
    expect(three[1]!.y).toBeCloseTo(40, 9);
    expect(three[2]!.x).toBeCloseTo(10 - 20 * Math.sqrt(3), 9);
    expect(three[2]!.y).toBeCloseTo(40, 9);
    const state = tagalongRun(4, [['spareParts', 2]]);
    expect(tagalongSpots(state.players[0]!, slotOf(state))).toEqual([
      { x: 0, y: -40 },
      { x: 40, y: 0 },
      { x: 0, y: 40 },
      { x: -40, y: 0 },
    ]);
  });

  it('breaks health ties by the distance to the drone, then by the lowest id', () => {
    const state = tagalongRun(1);
    addEnemy(state, 0, -150);
    const near = addEnemy(state, 0, -100);
    fire(state);
    expect(targets(state)).toEqual([near]);

    const tie = tagalongRun(1);
    const first = addEnemy(tie, 50, -40);
    addEnemy(tie, -50, -40);
    fire(tie);
    expect(targets(tie)).toEqual([first]);
  });

  it('turns from a hurt Slab to a fresh one', () => {
    const state = tagalongRun(1);
    addEnemy(state, 0, -60, SLAB_HEALTH - 2, 'slab');
    const fresh = addEnemy(state, 0, -150, SLAB_HEALTH, 'slab');
    fire(state);
    expect(targets(state)).toEqual([fresh]);
  });

  it('shares the toughest again when a drone’s candidates were all chosen', () => {
    const state = tagalongRun(4);
    const only = addEnemy(state, 100, 0);
    fire(state);
    expect(slotOf(state).volley!.shots.map((shot) => [shot.drone, shot.target.id])).toEqual([
      [0, only],
      [1, only],
    ]);
    expect(healthOf(state, only)).toBe(HEALTH - 2 * LEVEL_4.damage);
  });

  it('a drone with no enemy in its range does not shoot', () => {
    const state = tagalongRun(4);
    // 190 from drone 0 at (0, −40), 270 from drone 1 at (0, 40); the range is 200.
    const id = addEnemy(state, 0, -230);
    fire(state);
    expect(slotOf(state).volley!.shots).toEqual([
      { drone: 0, target: { id, kind: 'cube', health: HEALTH, x: 0, y: -230 }, splash: [] },
    ]);
    expect(healthOf(state, id)).toBe(HEALTH - LEVEL_4.damage);
  });

  it('shoots only within range of the drone and inside the holder’s target square', () => {
    const state = tagalongRun(1);
    // 201 from drone 0 at (0, −40).
    addEnemy(state, 0, -241);
    fire(state);
    expect(slotOf(state).volley).toBeNull();

    const wide = tagalongRun(8, [['wideGrid', topLevel('wideGrid')]]);
    // 270 from drone 0, inside its grown range, but outside the target square (half side 300).
    expect(tagalongRange(wide.players[0]!, slotOf(wide))).toBeGreaterThan(270);
    addEnemy(wide, 0, -310);
    fire(wide);
    expect(slotOf(wide).volley).toBeNull();
  });

  it('waits at 0 without a candidate and fires as soon as one comes in range', () => {
    const state = tagalongRun(1);
    const slot = slotOf(state);
    expect(slot.timer).toBe(LEVEL_1.ticks);
    for (let i = 0; i < LEVEL_1.ticks + 5; i += 1) tick(state);
    expect(slot.timer).toBe(0);
    expect(slot.volley).toBeNull();
    expect(state.events).toEqual([]);
    const id = addEnemy(state, 0, -100);
    tick(state);
    expect(targets(state)).toEqual([id]);
    expect(slot.timer).toBe(LEVEL_1.ticks);
  });

  it('records one fire per volley and a hit or a defeat per shot', () => {
    const state = tagalongRun(4);
    addEnemy(state, 0, -100, HEALTH, 'slab');
    addEnemy(state, 0, 100, CHIP_HEALTH, 'chip');
    fire(state);
    expect(eventCount(state, 'fire')).toBe(1);
    expect(eventCount(state, 'hit')).toBe(1);
    expect(eventCount(state, 'defeat')).toBe(1);
    expect(state.kills).toBe(1);
  });
});

describe('Tagalong with passives (specs/012-new-weapons-2 FR-004)', () => {
  it('Hard Edge multiplies the damage', () => {
    const state = tagalongRun(1, [['hardEdge', 2]]);
    const player = state.players[0]!;
    const id = addEnemy(state, 0, -100);
    fire(state);
    const damage = LEVEL_1.damage * damageFactor(player);
    expect(tagalongDamage(player, slotOf(state))).toBeCloseTo(damage, 12);
    expect(healthOf(state, id)).toBeCloseTo(HEALTH - damage, 12);
  });

  it('Tight Spring and Orbit shorten the ticks between volleys, floored once', () => {
    const state = tagalongRun(1, [['tightSpring', 3]]);
    const player = state.players[0]!;
    const slot = slotOf(state);
    expect(tagalongTicks(player, slot)).toBe(weaponTicks(player, LEVEL_1.ticks));
    expect(tagalongTicks(player, slot)).toBeLessThan(LEVEL_1.ticks);
    addEnemy(state, 0, -100);
    fire(state);
    expect(slot.timer).toBe(tagalongTicks(player, slot));
    const orbit = { hero: 'orbit' as const, build: player.build };
    expect(tagalongTicks(orbit, slot)).toBe(weaponTicks(orbit, LEVEL_1.ticks));
    expect(tagalongTicks(orbit, slot)).toBeLessThan(tagalongTicks(player, slot));
  });

  it('Wide Grid grows the range', () => {
    const state = tagalongRun(1, [['wideGrid', 2]]);
    const player = state.players[0]!;
    expect(areaFactor(player)).toBeGreaterThan(1);
    expect(tagalongRange(player, slotOf(state))).toBeCloseTo(
      LEVEL_1.range * areaFactor(player),
      12,
    );
    // 210 from drone 0: outside level 1's 200, inside the grown range.
    const id = addEnemy(state, 0, -250);
    fire(state);
    expect(targets(state)).toEqual([id]);
  });

  it('Spare Parts adds a drone per level, capped at 4', () => {
    for (const [level, spare, drones] of [
      [1, 1, 2],
      [1, 2, 3],
      [4, 1, 3],
      [8, 2, 4],
    ] as const) {
      const state = tagalongRun(level, [['spareParts', spare]]);
      expect(tagalongDrones(state.players[0]!, slotOf(state))).toBe(drones);
    }
    expect(MAX_TAGALONG_DRONES).toBe(4);
  });
});

describe('Tagalong snapshot summary (specs/012-new-weapons-2 contracts/debug-api.md)', () => {
  it('gives cooldown, range, damage, the drones and the last volley', () => {
    const state = tagalongRun(1);
    const player = state.players[0]!;
    expect(tagalongSummary(player, slotOf(state))).toEqual({
      kind: 'tagalong',
      cooldown: LEVEL_1.ticks,
      range: LEVEL_1.range,
      damage: LEVEL_1.damage,
      drones: [{ x: 0, y: -40 }],
      lastVolley: null,
    });
    const id = addEnemy(state, 30, -100, SLAB_HEALTH, 'slab');
    fire(state);
    expect(tagalongSummary(player, slotOf(state)).lastVolley).toEqual({
      tick: state.tick,
      shots: [
        { drone: 0, target: { id, kind: 'slab', health: SLAB_HEALTH, x: 30, y: -100 }, splash: [] },
      ],
    });
  });
});

describe('Entourage (specs/018-fusions research.md R11, SC-002)', () => {
  it('flies 3 drones', () => {
    const state = entourageRun();
    expect(slotOf(state).item).toBe('entourage');
    expect(tagalongDrones(state.players[0]!, slotOf(state))).toBe(3);
    expect(tagalongSpots(state.players[0]!, slotOf(state))).toHaveLength(3);
  });

  it('flies one more drone per Spare Parts level, as Tagalong, up to its cap (card text)', () => {
    for (const [spare, drones] of [
      [1, 4],
      [2, 5],
    ] as const) {
      const state = entourageRun();
      giveItem(state.players[0]!, 'spareParts', spare);
      expect(tagalongDrones(state.players[0]!, slotOf(state))).toBe(drones);
    }
    expect(MAX_ENTOURAGE_DRONES).toBe(5);
  });

  it('removes an enemy its splash defeats before the next drone picks a target', () => {
    const state = entourageRun();
    const damage = tagalongDamage(state.players[0]!, slotOf(state));
    // The Slab is the toughest and draws the first shot; a Cube touching it has only the splash's
    // health left, so the splash defeats it and the later drones shoot the Slab and the far Chip.
    const slab = addEnemy(state, 100, 0, 1000, 'slab');
    const dying = addEnemy(state, 100, 34, damage * FUSED_STATS.entourage.splash);
    const chip = addEnemy(state, 100, -120, CHIP_HEALTH, 'chip');
    const kills = state.kills;
    fire(state);
    const shots = slotOf(state).volley!.shots;
    expect(shots[0]!.target.id).toBe(slab);
    expect(shots[0]!.splash).toEqual([dying]);
    expect(healthOf(state, dying)).toBeUndefined();
    expect(state.kills).toBeGreaterThan(kills);
    expect(targets(state)).not.toContain(dying);
    expect(targets(state)).toContain(chip);
  });

  it('splashes an enemy next to the target for the splash share, and not one farther away', () => {
    const state = entourageRun();
    const damage = tagalongDamage(state.players[0]!, slotOf(state));
    const splash = FUSED_STATS.entourage.splash;
    expect(splash).toBeGreaterThan(0);
    expect(splash).toBeLessThan(1);
    // The Slab is the toughest; the near Cube touches it 34 below (inside the splash square grown by
    // its half), the far Cube 90 above it (outside); the Cubes are 124 apart.
    expect(FUSED_STATS.entourage.splashHalf + 12).toBeGreaterThan(34);
    const slab = addEnemy(state, 100, 0, 1000, 'slab');
    const near = addEnemy(state, 100, 34);
    const far = addEnemy(state, 100, -90);
    fire(state);
    const shots = slotOf(state).volley!.shots;
    expect(shots).toHaveLength(3);
    expect(shots[0]!.target.id).toBe(slab);
    expect(shots[0]!.splash).toEqual([near]);
    expect(new Set(targets(state))).toEqual(new Set([slab, near, far]));
    // Each enemy is shot once; the near Cube also takes the Slab shot's splash, the far Cube none.
    expect(healthOf(state, near)).toBeCloseTo(HEALTH - damage - damage * splash, 12);
    expect(healthOf(state, far)).toBeCloseTo(HEALTH - damage, 12);
    expect(shots.flatMap((shot) => shot.splash)).not.toContain(far);
  });
});
