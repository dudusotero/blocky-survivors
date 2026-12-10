import { describe, expect, it } from 'vitest';
import { MAX_HOPWIRE_HITS, ORBIT_TIMER_PERCENT, TARGET_HALF } from '../../src/core/balance';
import { fireHopwire, hopwireSummary } from '../../src/core/hopwire';
import { FUSED_STATS, WEAPON_LEVELS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import { giveItem } from '../../src/core/offers';
import { createRun } from '../../src/core/run';
import { hopwireDamage, hopwireHits, hopwireJump, hopwireTicks } from '../../src/core/stats';
import type { HeroKind, ItemKind, RunState, WeaponSlot } from '../../src/core/types';

const HEALTH = 100;

/** A run of `hero` holding Hopwire at `level` alone (its own weapon removed) and `passives`. */
function hopwireRun(
  level = 1,
  passives: readonly [ItemKind, number][] = [],
  hero: HeroKind = 'dash',
): RunState {
  const state = createRun({ seed: 3, heroes: [hero], invulnerable: true });
  const player = state.players[0]!;
  player.build.weapons = [];
  giveItem(player, 'hopwire', level);
  for (const [item, itemLevel] of passives) giveItem(player, item, itemLevel);
  return state;
}

function slotOf(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => slot.item === 'hopwire')!;
}

/** Adds a Cube at (x, y) with `health`; returns its id. */
function addCube(state: RunState, x: number, y: number, health = HEALTH): number {
  const id = state.nextId;
  state.enemies.push({ id, kind: 'cube', x, y, px: x, py: y, health });
  state.nextId += 1;
  return id;
}

/** Makes the slot strike on the next call and calls it once. */
function strike(state: RunState): void {
  slotOf(state).timer = 1;
  fireHopwire(state, state.players[0]!, slotOf(state));
}

function healthOf(state: RunState, id: number): number | undefined {
  return state.enemies.find((enemy) => enemy.id === id)?.health;
}

const eventKinds = (state: RunState) => state.events.map((e) => [e.kind, e.count]);

describe('Hopwire chain (specs/011-new-weapons-1 US2, research.md R4)', () => {
  it('hits the nearest enemy, then the nearest not yet hit within jump range, 3 in all at level 1 (US2 scenario 1)', () => {
    const state = hopwireRun(1);
    const a = addCube(state, 100, 0);
    const b = addCube(state, 100, 50); // 50 from A
    const c = addCube(state, 160, 0); // 60 from A, 78 from B
    const d = addCube(state, 100, 110); // 60 from B
    const e = addCube(state, 300, 0);
    strike(state);
    const damage = WEAPON_LEVELS.hopwire[0]!.damage;
    expect(healthOf(state, a)).toBe(HEALTH - damage);
    expect(healthOf(state, b)).toBe(HEALTH - damage);
    expect(healthOf(state, d)).toBe(HEALTH - damage);
    expect(healthOf(state, c)).toBe(HEALTH);
    expect(healthOf(state, e)).toBe(HEALTH);
    expect(slotOf(state).strike).toEqual({
      tick: 0,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 50 },
        { x: 100, y: 110 },
      ],
      from: [0, 1, 2],
    });
    expect(eventKinds(state)).toEqual([
      ['fire', 1],
      ['hit', 3],
    ]);
    expect(slotOf(state).timer).toBe(WEAPON_LEVELS.hopwire[0]!.ticks);
  });

  it('ends the strike early when no enemy is within jump range', () => {
    const state = hopwireRun(1);
    const a = addCube(state, 100, 0);
    const far = addCube(state, 181, 0); // 81 from A, jump range 80
    strike(state);
    expect(healthOf(state, a)).toBeLessThan(HEALTH);
    expect(healthOf(state, far)).toBe(HEALTH);
    expect(slotOf(state).strike!.points).toHaveLength(2);
  });

  it('reaches an enemy exactly at jump range and breaks ties to the lowest id', () => {
    const state = hopwireRun(1);
    addCube(state, 100, 0);
    const up = addCube(state, 100, -80);
    const down = addCube(state, 100, 80);
    strike(state);
    expect(slotOf(state).strike!.points.slice(2)).toEqual([
      { x: 100, y: -80 },
      // From `up`, `down` is 160 away: the chain ends.
    ]);
    expect(healthOf(state, up)).toBeLessThan(HEALTH);
    expect(healthOf(state, down)).toBe(HEALTH);
  });

  it('waits at 0 without an enemy in the target square, then strikes as soon as one is inside', () => {
    const state = hopwireRun(1);
    const slot = slotOf(state);
    slot.timer = 1;
    addCube(state, TARGET_HALF + 20, 0);
    for (let i = 0; i < 5; i++) fireHopwire(state, state.players[0]!, slot);
    expect(slot.timer).toBe(0);
    expect(slot.strike).toBeNull();
    expect(state.events).toEqual([]);
    state.enemies[0]!.x = TARGET_HALF - 20;
    fireHopwire(state, state.players[0]!, slot);
    expect(slot.strike).not.toBeNull();
    expect(slot.timer).toBe(WEAPON_LEVELS.hopwire[0]!.ticks);
  });

  it('jumps on from where a defeated enemy stood', () => {
    const state = hopwireRun(1);
    addCube(state, 100, 0, 1);
    const next = addCube(state, 170, 0);
    strike(state);
    expect(state.kills).toBe(1);
    expect(state.enemies.map((e) => e.id)).toEqual([next]);
    expect(healthOf(state, next)).toBe(HEALTH - WEAPON_LEVELS.hopwire[0]!.damage);
    expect(slotOf(state).strike!.points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 170, y: 0 },
    ]);
    expect(state.gems).toHaveLength(1);
    expect(eventKinds(state)).toEqual([
      ['fire', 1],
      ['defeat', 1],
      ['hit', 1],
    ]);
  });

  it('strikes again one interval later', () => {
    const state = hopwireRun(1);
    addCube(state, 100, 0, 1000);
    strike(state);
    const slot = slotOf(state);
    const ticks = WEAPON_LEVELS.hopwire[0]!.ticks;
    for (let i = 1; i < ticks; i++) {
      state.tick = i;
      fireHopwire(state, state.players[0]!, slot);
    }
    expect(slot.strike!.tick).toBe(0);
    state.tick = ticks;
    fireHopwire(state, state.players[0]!, slot);
    expect(slot.strike!.tick).toBe(ticks);
  });
});

describe('Hopwire and the passives (specs/011-new-weapons-1 FR-004)', () => {
  const row = WEAPON_LEVELS.hopwire[0]!;

  it('Hard Edge multiplies the damage per hit', () => {
    const state = hopwireRun(1, [['hardEdge', 2]]);
    expect(hopwireDamage(state.players[0]!, slotOf(state))).toBeCloseTo(row.damage * 1.34, 9);
    const a = addCube(state, 100, 0);
    strike(state);
    expect(healthOf(state, a)).toBeCloseTo(HEALTH - row.damage * 1.34, 9);
  });

  it('Tight Spring and Orbit shorten the ticks between strikes, floored once', () => {
    const spring = hopwireRun(1, [['tightSpring', 5]]);
    expect(hopwireTicks(spring.players[0]!, slotOf(spring))).toBe(
      Math.floor((row.ticks * 60) / 100),
    );
    const orbit = hopwireRun(1, [['tightSpring', 1]], 'orbit');
    expect(hopwireTicks(orbit.players[0]!, slotOf(orbit))).toBe(
      Math.floor((row.ticks * 92 * ORBIT_TIMER_PERCENT) / 10000),
    );
    const a = addCube(spring, 100, 0);
    strike(spring);
    expect(healthOf(spring, a)).toBeLessThan(HEALTH);
    expect(slotOf(spring).timer).toBe(36);
  });

  it('Wide Grid grows the jump range', () => {
    const state = hopwireRun(1, [['wideGrid', 5]]);
    expect(hopwireJump(state.players[0]!, slotOf(state))).toBeCloseTo(row.jump * 1.4, 9);
    addCube(state, 100, 0);
    const far = addCube(state, 200, 0); // 100 from the first: outside 80, inside 112
    strike(state);
    expect(healthOf(state, far)).toBeLessThan(HEALTH);
  });

  it('Spare Parts adds one hit per level, capped at 14', () => {
    const low = hopwireRun(1, [['spareParts', 2]]);
    expect(hopwireHits(low.players[0]!, slotOf(low))).toBe(row.hits + 2);
    const top = hopwireRun(WEAPON_TOP_LEVEL, [['spareParts', 2]]);
    expect(hopwireHits(top.players[0]!, slotOf(top))).toBe(MAX_HOPWIRE_HITS);
    for (let i = 0; i < 20; i++) addCube(top, 50 + i * 30, 0);
    strike(top);
    expect(top.enemies.filter((e) => e.health < HEALTH)).toHaveLength(MAX_HOPWIRE_HITS);
    expect(slotOf(top).strike!.points).toHaveLength(MAX_HOPWIRE_HITS + 1);
  });
});

describe('Hopwire summary (specs/011-new-weapons-1 contracts/debug-api.md)', () => {
  it('reports the cooldown, stats and last strike', () => {
    const state = hopwireRun(3);
    const player = state.players[0]!;
    expect(hopwireSummary(player, slotOf(state))).toEqual({
      kind: 'hopwire',
      cooldown: WEAPON_LEVELS.hopwire[2]!.ticks,
      hits: 4,
      jump: 80,
      damage: 2.5,
      lastStrike: null,
    });
    addCube(state, 100, 0);
    strike(state);
    const summary = hopwireSummary(player, slotOf(state));
    expect(summary.lastStrike).toEqual({
      tick: 0,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      from: [0],
    });
    expect(Object.isFrozen(summary.lastStrike)).toBe(true);
    expect(Object.isFrozen(summary.lastStrike!.points)).toBe(true);
  });
});

describe('Forkwire (specs/018-fusions research.md R9, SC-002)', () => {
  /** A run of Dash holding Forkwire alone. */
  function forkwireRun(): RunState {
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true });
    const player = state.players[0]!;
    player.build.weapons = [];
    giveItem(player, 'forkwire', 1);
    return state;
  }
  const forkwireSlot = (state: RunState) => state.players[0]!.build.weapons[0]!;
  function forkStrike(state: RunState): void {
    forkwireSlot(state).timer = 1;
    fireHopwire(state, state.players[0]!, forkwireSlot(state));
  }

  it('from one hit passes the spark to the two nearest enemies within jump, breadth-first, each once', () => {
    const state = forkwireRun();
    expect(forkwireSlot(state).item).toBe('forkwire');
    const a = addCube(state, 100, 0);
    const b = addCube(state, 100, 50); // 50 from A
    const c = addCube(state, 160, 0); // 60 from A
    const d = addCube(state, 100, -80); // 80 from A: A's third nearest, too far from every other hit
    const f = addCube(state, 100, 120); // 70 from B
    const g = addCube(state, 240, 0); // 80 from C
    forkStrike(state);
    const damage = FUSED_STATS.forkwire.damage;
    for (const id of [a, b, c, f, g]) expect(healthOf(state, id), `${id}`).toBe(HEALTH - damage);
    expect(healthOf(state, d)).toBe(HEALTH);
    expect(forkwireSlot(state).strike).toEqual({
      tick: 0,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 50 },
        { x: 160, y: 0 },
        { x: 100, y: 120 },
        { x: 240, y: 0 },
      ],
      from: [0, 1, 1, 2, 3],
    });
  });

  it('never hits an enemy twice and stops at the hit limit', () => {
    const state = forkwireRun();
    const ids: number[] = [];
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 6; col++) ids.push(addCube(state, 60 + col * 30, -75 + row * 30));
    }
    forkStrike(state);
    const strike = forkwireSlot(state).strike!;
    const limit = hopwireHits(state.players[0]!, forkwireSlot(state));
    expect(limit).toBe(FUSED_STATS.forkwire.hits);
    expect(strike.points).toHaveLength(1 + limit);
    const hurt = ids.filter((id) => healthOf(state, id) !== HEALTH);
    expect(hurt).toHaveLength(limit);
    for (const id of hurt) expect(healthOf(state, id)).toBe(HEALTH - FUSED_STATS.forkwire.damage);
    // Every hit came from an earlier point, at most `forks` hits from each.
    strike.from.forEach((source, i) => expect(source).toBeLessThanOrEqual(i));
    for (let p = 1; p < strike.points.length; p++) {
      expect(strike.from.filter((source) => source === p).length).toBeLessThanOrEqual(
        FUSED_STATS.forkwire.forks,
      );
    }
  });

  it('reports forks in its summary, and Hopwire none', () => {
    const state = forkwireRun();
    const player = state.players[0]!;
    expect(hopwireSummary(player, forkwireSlot(state)).forks).toBe(FUSED_STATS.forkwire.forks);
    const plain = hopwireRun(WEAPON_TOP_LEVEL);
    expect(hopwireSummary(plain.players[0]!, slotOf(plain))).not.toHaveProperty('forks');
  });
});
