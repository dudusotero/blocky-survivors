import { describe, expect, it } from 'vitest';
import { stepUntil } from '../bounded';
import { CUBE_HEALTH, PULSE_PUSH } from '../../src/core/balance';
import { collisionStats } from '../../src/core/collision';
import { fireWeapons } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import { WEAPON_LEVELS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import { pulseDamage, pulseHalf, pulseTicks } from '../../src/core/stats';
import type { EnemyKind, RunState, WeaponSlot } from '../../src/core/types';
import { weaponSummary } from '../../src/core/weapons';

/** Pulse at level 1, as Brick starts with it. */
const PULSE_INTERVAL = WEAPON_LEVELS.pulse[0]!.ticks;
const PULSE_HALF = WEAPON_LEVELS.pulse[0]!.half;
const PULSE_DAMAGE = WEAPON_LEVELS.pulse[0]!.damage;

function brickRun(): RunState {
  return createRun({ seed: 11, heroes: ['brick'], invulnerable: false });
}

/** Brick's Pulse slot. */
function pulseSlot(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons[0]!;
}

function addCube(state: RunState, x: number, y: number, health = CUBE_HEALTH): void {
  state.enemies.push({ id: state.nextId, kind: 'cube', x, y, px: x, py: y, health });
  state.nextId += 1;
}

/** Runs `fireWeapons` until the next pulse; returns how many calls it took. */
function untilPulse(state: RunState): number {
  fireWeapons(state);
  // A pulse comes at most every PULSE_INTERVAL calls; ten times that is a safe bound.
  return (
    1 +
    stepUntil(
      () => pulseSlot(state).timer === PULSE_INTERVAL,
      () => fireWeapons(state),
      10 * PULSE_INTERVAL,
      'next pulse',
    )
  );
}

const distance = (x: number, y: number) => Math.sqrt(x * x + y * y);

describe('Pulse: a constant area (US1, SC-002)', () => {
  it('pulses first on tick 15, then every 15 ticks, with or without enemies', () => {
    const state = brickRun();
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    expect(pulseSlot(state).timer).toBe(PULSE_INTERVAL);
    const pulses: number[] = [];
    for (let i = 0; i < 4 * PULSE_INTERVAL; i++) {
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
      if (pulseSlot(state).timer === PULSE_INTERVAL) pulses.push(state.tick);
    }
    expect(pulses).toEqual([15, 30, 45, 60]);
    expect(weaponSummary(state.players[0]!, pulseSlot(state))).toEqual({
      item: 'pulse',
      kind: 'pulse',
      half: 60,
      interval: 15,
      damage: 0.2025,
      push: 8,
      nextPulse: 15,
    });
  });

  it('takes 0.2025 from an enemy held inside four times per second, below 1 per pulse', () => {
    const state = brickRun();
    addCube(state, 30, 0, 100);
    const cube = state.enemies[0]!;
    const healths: number[] = [];
    for (let i = 0; i < 60; i++) {
      cube.x = 30;
      cube.y = 0;
      fireWeapons(state);
      healths.push(cube.health);
    }
    const drops = healths.filter((h, i) => h !== (i === 0 ? 100 : healths[i - 1]));
    expect(drops).toHaveLength(4);
    expect(PULSE_DAMAGE).toBe(0.2025);
    expect(PULSE_DAMAGE).toBeLessThan(1);
    expect(cube.health).toBeCloseTo(100 - 4 * 0.2025, 9);
    expect(4 * PULSE_DAMAGE).toBeGreaterThanOrEqual(0.8);
  });

  it('hits an enemy that walks in between two pulses on the next pulse, once', () => {
    const state = brickRun();
    addCube(state, 100, 0); // out of reach: 60 + 12 = 72
    untilPulse(state);
    const cube = state.enemies[0]!;
    expect(cube.health).toBe(CUBE_HEALTH);
    fireWeapons(state);
    cube.x = 50; // walked in after the pulse
    for (let i = 0; i < PULSE_INTERVAL - 2; i++) fireWeapons(state);
    expect(cube.health).toBe(CUBE_HEALTH);
    fireWeapons(state); // the next pulse
    expect(cube.health).toBeCloseTo(CUBE_HEALTH - 0.2025, 9);
    expect(cube.x).toBe(50 + PULSE_PUSH);
  });

  it('lets a Cube walking at a standing Brick reach Brick’s body (SC-002)', () => {
    const state = brickRun();
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    addCube(state, 150, 0);
    let touched = false;
    for (let i = 0; i < 600 && !touched && state.enemies.length > 0; i++) {
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
      touched = collisionStats(state).players[0]!.touching > 0;
    }
    expect(touched).toBe(true);
  });

  it('records one pulse event and no fire or hit per pulse that hits, none on an empty field', () => {
    const state = brickRun();
    untilPulse(state);
    expect(state.events).toEqual([]);
    for (let i = 0; i < 30; i++) addCube(state, (i % 6) * 10 - 25, Math.floor(i / 6) * 10 - 20, 5);
    untilPulse(state);
    expect(state.events).toEqual([{ kind: 'pulse', player: 0, enemy: null, count: 1 }]);
  });

  it('grows with its levels: area, damage and interval follow the level table', () => {
    const state = brickRun();
    const player = state.players[0]!;
    const slot = pulseSlot(state);
    for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
      slot.level = level;
      const row = WEAPON_LEVELS.pulse[level - 1]!;
      expect([
        pulseHalf(player, slot),
        pulseDamage(player, slot),
        pulseTicks(player, slot),
      ]).toEqual([row.half, row.damage, row.ticks]);
      if (level > 1) {
        const before = WEAPON_LEVELS.pulse[level - 2]!;
        expect(row.half).toBeGreaterThanOrEqual(before.half);
        expect(row.damage).toBeGreaterThanOrEqual(before.damage);
      }
    }
  });

  it('hits each reached Cube once and pushes it away, even Cubes on Brick’s centre', () => {
    const state = brickRun();
    addCube(state, 0, 0, 5); // ids 1, 2, 3 on the centre
    addCube(state, 0, 0, 5);
    addCube(state, 0, 0, 5);
    addCube(state, 40, -30, 5);
    addCube(state, -PULSE_HALF, 10, 5);
    addCube(state, PULSE_HALF + 20, 0, 5); // out of reach
    pulseSlot(state).timer = 1;
    const before = state.enemies.map((c) => distance(c.x, c.y));
    fireWeapons(state);
    expect(state.enemies.map((c) => c.health)).toEqual([4.7975, 4.7975, 4.7975, 4.7975, 4.7975, 5]);
    state.enemies.slice(0, 5).forEach((cube, i) => {
      expect(Number.isFinite(cube.x) && Number.isFinite(cube.y)).toBe(true);
      expect(distance(cube.x, cube.y)).toBeGreaterThan(before[i]!);
    });
    const centred = state.enemies.slice(0, 3).map((c) => `${c.x},${c.y}`);
    expect(new Set(centred).size).toBe(3);
    expect(Number.isFinite(hashState(state))).toBe(true);
  });

  it('defeats a weakened Chip (counted, gem dropped) and pushes a Slab away', () => {
    const state = brickRun();
    const add = (kind: EnemyKind, x: number, health: number) => {
      state.enemies.push({ id: state.nextId, kind, x, y: 0, px: x, py: 0, health });
      state.nextId += 1;
    };
    add('chip', 40, 0.2);
    add('slab', -(PULSE_HALF + 20), ENEMY_STATS.slab.health); // reached through the Slab's larger half
    pulseSlot(state).timer = 1;
    fireWeapons(state);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
    expect(state.enemies).toHaveLength(1);
    const slab = state.enemies[0]!;
    expect(slab.kind).toBe('slab');
    expect(slab.health).toBeCloseTo(ENEMY_STATS.slab.health - 0.2025, 9);
    expect(slab.x).toBeLessThan(-(PULSE_HALF + 20));
    expect(state.events.map((e) => e.kind).sort()).toEqual(['defeat', 'pulse']);
  });

  it('passes its push on: a reached Cube pushes an out-of-reach Cube behind it away', () => {
    const state = brickRun();
    addCube(state, PULSE_HALF, 0); // reached
    addCube(state, PULSE_HALF + 20, 0); // out of reach (60 + 12 = 72), apart from the first by less than its push
    state.enemies[1]!.x = PULSE_HALF + 25;
    pulseSlot(state).timer = 1;
    fireWeapons(state);
    const [reached, behind] = state.enemies;
    expect(reached!.health).toBeCloseTo(CUBE_HEALTH - 0.2025, 9);
    expect(behind!.health).toBe(CUBE_HEALTH);
    expect(reached!.x).toBeGreaterThan(PULSE_HALF);
    expect(behind!.x).toBeGreaterThan(PULSE_HALF + 25);
    expect(behind!.y).toBe(0);
    expect(collisionStats(state).overlapPairs).toBe(0);
  });

  it('kills a Cube within 30 s of a run without input, and never fires Bolts', () => {
    const state = brickRun();
    for (let i = 0; i < 1800 && state.kills === 0; i++) {
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
      expect(state.bolts).toHaveLength(0);
    }
    expect(state.kills).toBeGreaterThanOrEqual(1);
  });
});

describe('Plateshock (specs/018-fusions research.md R7, SC-002)', () => {
  it('deals 3 times the damage on the 3rd and 6th pulses, the others normal', () => {
    const state = createRun({
      seed: 11,
      heroes: ['brick'],
      invulnerable: true,
      startItems: [{ item: 'plateshock', level: 1 }],
    });
    const slot = pulseSlot(state);
    expect(slot.item).toBe('plateshock');
    addCube(state, 20, 0, 1e6);
    const cube = state.enemies[0]!;
    const damage = pulseDamage(state.players[0]!, slot);
    const dealt: number[] = [];
    for (let pulse = 0; pulse < 6; pulse++) {
      const before = cube.health;
      untilPulse(state);
      dealt.push(Math.round(((before - cube.health) / damage) * 1000) / 1000);
    }
    expect(dealt).toEqual([1, 1, 3, 1, 1, 3]);
  });
});

describe('Pulse and a boss (specs/019-bosses-anvil research.md R7)', () => {
  it('hits Anvil but never pushes it', () => {
    const state = brickRun();
    const id = state.nextId;
    state.nextId += 1;
    state.enemies.push({ id, kind: 'anvil', x: 20, y: 5, px: 20, py: 5, health: 600 });
    state.bosses.push({
      id,
      kind: 'anvil',
      cycle: 1,
      round: 1,
      maxHealth: 600,
      target: 0,
      attack: 'charge',
      attacks: 0,
      phase: 'walk',
      phaseEnd: Number.MAX_SAFE_INTEGER,
      rushTo: null,
      dash: null,
    });
    // Brick stands still while Anvil overlaps it, so only the Pulse could move it on x.
    state.players[0]!.x = -100;
    const anvil = state.enemies[0]!;
    anvil.x = -100 + 20 + 30 + 10;
    pulseSlot(state).timer = 1;
    fireWeapons(state);
    expect(anvil.health).toBe(600 - PULSE_DAMAGE);
    expect([anvil.x, anvil.y]).toEqual([-40, 5]);
  });
});
