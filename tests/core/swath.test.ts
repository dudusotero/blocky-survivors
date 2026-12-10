import { describe, expect, it } from 'vitest';
import {
  CUBE_HEALTH,
  MAX_CROSSCUT_BARS,
  MOVE_AXIS_MAX,
  SLAB_HEALTH,
  SWATH_REACH,
} from '../../src/core/balance';
import { ENEMY_STATS } from '../../src/core/enemies';
import { baseWeapon, FUSED_STATS, WEAPON_LEVELS } from '../../src/core/items';
import { giveItem } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { fireSwath, swathSummary } from '../../src/core/swath';
import {
  areaFactor,
  damageFactor,
  swathDamage,
  swathReach,
  swathSwipes,
  swathTicks,
  swathWidth,
  weaponTicks,
} from '../../src/core/stats';
import {
  EMPTY_COMMAND,
  type EnemyKind,
  type ItemKind,
  type RunState,
  type WeaponSlot,
} from '../../src/core/types';

const HEALTH = 100;
const CUBE_HALF = ENEMY_STATS.cube.half;

/** A run of Dash holding Swath at `level` alone (its own weapon removed) and `passives`; no spawns. */
function swathRun(level = 1, passives: readonly [ItemKind, number][] = []): RunState {
  const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  const player = state.players[0]!;
  player.build.weapons = [];
  giveItem(player, 'swath', level);
  for (const [item, itemLevel] of passives) giveItem(player, item, itemLevel);
  return state;
}

/** A run of Dash holding Crosscut alone (its own weapon removed) and `passives`; no spawns. */
function crosscutRun(passives: readonly [ItemKind, number][] = []): RunState {
  const state = swathRun(1, passives);
  state.players[0]!.build.weapons = [];
  giveItem(state.players[0]!, 'crosscut', 1);
  return state;
}

/** The Swath-family slot: Swath or Crosscut. */
function slotOf(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => baseWeapon(slot.item) === 'swath')!;
}

/** Adds an enemy of `kind` at (dx, dy) from the hero with `health`; returns its id. */
function addEnemy(
  state: RunState,
  dx: number,
  dy: number,
  health = HEALTH,
  kind: EnemyKind = 'cube',
): number {
  const player = state.players[0]!;
  const id = state.nextId;
  const x = player.x + dx;
  const y = player.y + dy;
  state.enemies.push({ id, kind, x, y, px: x, py: y, health });
  state.nextId += 1;
  return id;
}

/** Makes the slot swipe on the next step and runs that step of Swath alone. */
function swipe(state: RunState): void {
  state.events = [];
  slotOf(state).timer = 1;
  fireSwath(state, state.players[0]!, slotOf(state));
}

function healthOf(state: RunState, id: number): number | undefined {
  return state.enemies.find((enemy) => enemy.id === id)?.health;
}

function eventCount(state: RunState, kind: string): number {
  return state.events.filter((e) => e.kind === kind).reduce((sum, e) => sum + e.count, 0);
}

describe('Swath swipes ahead (specs/012-new-weapons-2 US2, FR-003)', () => {
  it('hits only the Cube 40 units ahead of a hero facing right, defeating it with level 1’s 2.0 (US2 scenario 1)', () => {
    const state = swathRun(1);
    const ahead = addEnemy(state, 40, 0, CUBE_HEALTH);
    const behind = addEnemy(state, -40, 0, CUBE_HEALTH);
    const far = addEnemy(state, 150, 0, CUBE_HEALTH);
    swipe(state);
    expect(healthOf(state, ahead)).toBeUndefined();
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
    expect(healthOf(state, behind)).toBe(CUBE_HEALTH);
    expect(healthOf(state, far)).toBe(CUBE_HEALTH);
    expect(slotOf(state).swipe).toEqual({
      tick: state.tick,
      directions: [{ x: 1, y: 0 }],
      hits: [ahead],
    });
    expect(eventCount(state, 'fire')).toBe(1);
    expect(eventCount(state, 'defeat')).toBe(1);
    expect(slotOf(state).timer).toBe(swathTicks(state.players[0]!, slotOf(state)));
  });

  it('takes level 1’s damage off a Slab ahead, once, and records a hit', () => {
    const state = swathRun(1);
    const slab = addEnemy(state, 40, 0, SLAB_HEALTH, 'slab');
    swipe(state);
    expect(healthOf(state, slab)).toBe(SLAB_HEALTH - 2);
    expect(eventCount(state, 'hit')).toBe(1);
  });

  it('swipes along the last facing while the hero stands still', () => {
    const state = swathRun(1);
    stepRun(state, [{ moveX: 0, moveY: -MOVE_AXIS_MAX }]);
    const above = addEnemy(state, 0, -40);
    const right = addEnemy(state, 80, 0);
    slotOf(state).timer = 1;
    stepRun(state, [EMPTY_COMMAND]);
    expect(slotOf(state).swipe?.directions).toEqual([{ x: 0, y: -1 }]);
    expect(healthOf(state, above)).toBe(HEALTH - 2);
    expect(healthOf(state, right)).toBe(HEALTH);
  });

  it('reaches from −half to reach + half along and width / 2 + half across, grown by the enemy’s half size', () => {
    const state = swathRun(1);
    const across = WEAPON_LEVELS.swath[0]!.width / 2 + CUBE_HALF;
    const inside = [
      addEnemy(state, SWATH_REACH + CUBE_HALF, 0),
      addEnemy(state, -CUBE_HALF, 0),
      addEnemy(state, 40, across),
      addEnemy(state, 40, -across),
    ];
    const outside = [
      addEnemy(state, SWATH_REACH + CUBE_HALF + 0.5, 0),
      addEnemy(state, -CUBE_HALF - 0.5, 0),
      addEnemy(state, 40, across + 0.5),
    ];
    swipe(state);
    expect(slotOf(state).swipe?.hits).toEqual(inside);
    for (const id of outside) expect(healthOf(state, id)).toBe(HEALTH);
  });

  it('hits an enemy under two overlapping bars once, and enemies in id order', () => {
    const state = swathRun(1, [['spareParts', 2]]);
    const first = addEnemy(state, 0, 0);
    const second = addEnemy(state, 5, 5);
    swipe(state);
    expect(slotOf(state).swipe?.directions).toHaveLength(3);
    expect(slotOf(state).swipe?.hits).toEqual([first, second]);
    expect(healthOf(state, first)).toBe(HEALTH - 2);
    expect(eventCount(state, 'hit')).toBe(2);
    expect(eventCount(state, 'fire')).toBe(1);
  });

  it('adds a bar per Spare Parts level: 2 opposite, 3 at thirds, capped at 3', () => {
    const two = swathRun(1, [['spareParts', 1]]);
    swipe(two);
    const [a, b] = slotOf(two).swipe!.directions;
    expect(a).toEqual({ x: 1, y: 0 });
    expect(b!.x).toBeCloseTo(-1, 12);
    expect(b!.y).toBeCloseTo(0, 12);
    const three = swathRun(1, [['spareParts', 2]]);
    swipe(three);
    const directions = slotOf(three).swipe!.directions;
    expect(directions).toHaveLength(3);
    expect(directions[1]!.x).toBeCloseTo(-0.5, 12);
    expect(directions[1]!.y).toBeCloseTo(Math.sqrt(3) / 2, 12);
    expect(directions[2]!.x).toBeCloseTo(-0.5, 12);
    expect(directions[2]!.y).toBeCloseTo(-Math.sqrt(3) / 2, 12);
    const holder = { hero: 'dash' as const, build: { weapons: [], passives: [] } };
    expect(
      swathSwipes(
        {
          ...holder,
          build: { weapons: [], passives: [{ item: 'spareParts', level: 5 }] },
        },
        { item: 'swath', level: 1 },
      ),
    ).toBe(3);
  });

  it('swipes with no enemy near, recording the swipe but no fire', () => {
    const state = swathRun(1);
    swipe(state);
    expect(slotOf(state).swipe?.hits).toEqual([]);
    expect(state.events).toEqual([]);
  });
});

describe('Swath with passives (specs/012-new-weapons-2 FR-004)', () => {
  it('Hard Edge multiplies the damage', () => {
    const state = swathRun(1, [['hardEdge', 2]]);
    const player = state.players[0]!;
    expect(swathDamage(player, slotOf(state))).toBeCloseTo(2 * damageFactor(player), 12);
    const slab = addEnemy(state, 40, 0);
    swipe(state);
    expect(healthOf(state, slab)).toBeCloseTo(HEALTH - 2 * damageFactor(player), 12);
  });

  it('Tight Spring and Orbit shorten the ticks between swipes, floored once', () => {
    const state = swathRun(1, [['tightSpring', 3]]);
    const player = state.players[0]!;
    expect(swathTicks(player, slotOf(state))).toBe(weaponTicks(player, 60));
    expect(swathTicks(player, slotOf(state))).toBeLessThan(60);
    const orbit = { hero: 'orbit' as const, build: state.players[0]!.build };
    expect(swathTicks(orbit, slotOf(state))).toBe(weaponTicks(orbit, 60));
    expect(swathTicks(orbit, slotOf(state))).toBeLessThan(swathTicks(player, slotOf(state)));
  });

  it('Wide Grid grows the reach and the width', () => {
    const state = swathRun(1, [['wideGrid', 2]]);
    const player = state.players[0]!;
    expect(areaFactor(player)).toBeGreaterThan(1);
    expect(swathReach(player)).toBeCloseTo(SWATH_REACH * areaFactor(player), 12);
    expect(swathWidth(player, slotOf(state))).toBeCloseTo(90 * areaFactor(player), 12);
    const far = addEnemy(state, SWATH_REACH + CUBE_HALF + 2, 0);
    swipe(state);
    expect(healthOf(state, far)).toBe(HEALTH - 2);
  });
});

describe('Swath snapshot summary (specs/012-new-weapons-2 contracts/debug-api.md)', () => {
  it('gives cooldown, swipes, reach, width, damage and the last swipe', () => {
    const state = swathRun(1);
    const player = state.players[0]!;
    expect(swathSummary(player, slotOf(state))).toEqual({
      kind: 'swath',
      cooldown: 60,
      swipes: 1,
      reach: SWATH_REACH,
      width: 90,
      damage: 2,
      lastSwipe: null,
    });
    const id = addEnemy(state, 40, 0);
    swipe(state);
    expect(swathSummary(player, slotOf(state)).lastSwipe).toEqual({
      tick: state.tick,
      directions: [{ x: 1, y: 0 }],
      hits: [id],
    });
  });
});

describe('Crosscut (specs/018-fusions research.md R11, SC-002)', () => {
  it('swipes 4 bars evenly spaced from the facing, 5 and 6 with Spare Parts 1 and 2', () => {
    for (const [spare, bars] of [
      [0, 4],
      [1, 5],
      [2, 6],
    ] as const) {
      const state = crosscutRun(spare === 0 ? [] : [['spareParts', spare]]);
      expect(slotOf(state).item).toBe('crosscut');
      swipe(state);
      const directions = slotOf(state).swipe!.directions;
      expect(directions, `Spare Parts ${spare}`).toHaveLength(bars);
      expect(bars).toBeLessThanOrEqual(MAX_CROSSCUT_BARS);
      // The first bar along the facing (1, 0), bar i turned by i / bars of a turn.
      directions.forEach((d, i) => {
        expect(d.x, `bar ${i}`).toBeCloseTo(Math.cos((2 * Math.PI * i) / bars), 9);
        expect(d.y, `bar ${i}`).toBeCloseTo(Math.sin((2 * Math.PI * i) / bars), 9);
      });
    }
  });

  it('hits an enemy under each bar, and each enemy once even under every bar', () => {
    const state = crosscutRun();
    const damage = swathDamage(state.players[0]!, slotOf(state));
    expect(damage).toBe(FUSED_STATS.crosscut.damage);
    const ahead = addEnemy(state, 50, 0);
    const below = addEnemy(state, 0, 50);
    const behind = addEnemy(state, -50, 0);
    const above = addEnemy(state, 0, -50);
    const centre = addEnemy(state, 0, 0);
    swipe(state);
    for (const id of [ahead, below, behind, above, centre]) {
      expect(healthOf(state, id), `enemy ${id}`).toBe(HEALTH - damage);
    }
    expect(slotOf(state).swipe!.hits).toEqual([ahead, below, behind, above, centre]);
  });
});
