import { describe, expect, it } from 'vitest';
import {
  CUBE_HEALTH,
  PULSE_DAMAGE,
  PULSE_HALF,
  PULSE_INTERVAL,
  PULSE_PUSH,
} from '../../src/core/balance';
import { collisionStats } from '../../src/core/collision';
import { fireWeapons } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import type { EnemyKind, RunState } from '../../src/core/types';
import { pulseDamage, pulseHalf, weaponSummary } from '../../src/core/upgrades';

function brickRun(): RunState {
  return createRun({ seed: 11, heroes: ['brick'], invulnerable: false });
}

function addCube(state: RunState, x: number, y: number, health = CUBE_HEALTH): void {
  state.enemies.push({ id: state.nextId, kind: 'cube', x, y, px: x, py: y, health });
  state.nextId += 1;
}

/** Runs `fireWeapons` until the next pulse; returns how many calls it took. */
function untilPulse(state: RunState): number {
  let calls = 0;
  do {
    fireWeapons(state);
    calls += 1;
  } while (state.players[0]!.cooldown !== PULSE_INTERVAL);
  return calls;
}

const distance = (x: number, y: number) => Math.sqrt(x * x + y * y);

describe('Pulse: a constant area (US1, SC-002)', () => {
  it('pulses first on tick 15, then every 15 ticks, with or without enemies', () => {
    const state = brickRun();
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    expect(state.players[0]!.cooldown).toBe(PULSE_INTERVAL);
    const pulses: number[] = [];
    for (let i = 0; i < 4 * PULSE_INTERVAL; i++) {
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
      if (state.players[0]!.cooldown === PULSE_INTERVAL) pulses.push(state.tick);
    }
    expect(pulses).toEqual([15, 30, 45, 60]);
    expect(weaponSummary(state.players[0]!)).toEqual({
      kind: 'pulse',
      half: 60,
      interval: 15,
      damage: 0.21,
      push: 8,
      nextPulse: 15,
    });
  });

  it('takes 0.21 from an enemy held inside four times per second, below 1 per pulse', () => {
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
    expect(PULSE_DAMAGE).toBe(0.21);
    expect(PULSE_DAMAGE).toBeLessThan(1);
    expect(cube.health).toBeCloseTo(100 - 4 * 0.21, 9);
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
    expect(cube.health).toBeCloseTo(CUBE_HEALTH - 0.21, 9);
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

  it('grows with Wide Pulse and Heavy Pulse: half 60 + 7 × level, damage 0.21 + 0.02 × level', () => {
    const player = brickRun().players[0]!;
    for (let level = 0; level <= 5; level++) {
      player.upgrades.pulseSize = level;
      player.upgrades.pulseDamage = level;
      expect(pulseHalf(player)).toBe(60 + 7 * level);
      expect(pulseDamage(player)).toBeCloseTo(0.21 + 0.02 * level, 12);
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
    state.players[0]!.cooldown = 1;
    const before = state.enemies.map((c) => distance(c.x, c.y));
    fireWeapons(state);
    expect(state.enemies.map((c) => c.health)).toEqual([4.79, 4.79, 4.79, 4.79, 4.79, 5]);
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
    state.players[0]!.cooldown = 1;
    fireWeapons(state);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
    expect(state.enemies).toHaveLength(1);
    const slab = state.enemies[0]!;
    expect(slab.kind).toBe('slab');
    expect(slab.health).toBeCloseTo(ENEMY_STATS.slab.health - 0.21, 9);
    expect(slab.x).toBeLessThan(-(PULSE_HALF + 20));
    expect(state.events.map((e) => e.kind).sort()).toEqual(['defeat', 'pulse']);
  });

  it('passes its push on: a reached Cube pushes an out-of-reach Cube behind it away', () => {
    const state = brickRun();
    addCube(state, PULSE_HALF, 0); // reached
    addCube(state, PULSE_HALF + 20, 0); // out of reach (60 + 12 = 72), apart from the first by less than its push
    state.enemies[1]!.x = PULSE_HALF + 25;
    state.players[0]!.cooldown = 1;
    fireWeapons(state);
    const [reached, behind] = state.enemies;
    expect(reached!.health).toBeCloseTo(CUBE_HEALTH - 0.21, 9);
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
