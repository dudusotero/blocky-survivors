import { describe, expect, it } from 'vitest';
import { CUBE_HEALTH, PULSE_COOLDOWN, PULSE_HALF } from '../../src/core/balance';
import { collisionStats } from '../../src/core/collision';
import { fireWeapons } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import type { EnemyKind, RunState } from '../../src/core/types';

function brickRun(): RunState {
  return createRun({ seed: 11, heroes: ['brick'], invulnerable: false });
}

function addCube(state: RunState, x: number, y: number, health = CUBE_HEALTH): void {
  state.enemies.push({ id: state.nextId, kind: 'cube', x, y, px: x, py: y, health });
  state.nextId += 1;
}

const distance = (x: number, y: number) => Math.sqrt(x * x + y * y);

describe('Pulse (Brick, US2-1, SC-002)', () => {
  it('fires on an empty field and resets its cooldown', () => {
    const state = brickRun();
    fireWeapons(state);
    expect(state.players[0]!.cooldown).toBe(PULSE_COOLDOWN);
    for (let i = 1; i < PULSE_COOLDOWN; i++) fireWeapons(state);
    expect(state.players[0]!.cooldown).toBe(1);
    fireWeapons(state);
    expect(state.players[0]!.cooldown).toBe(PULSE_COOLDOWN);
  });

  it('hits each reached Cube once and pushes it away, even Cubes on Brick’s centre (review note a)', () => {
    const state = brickRun();
    addCube(state, 0, 0, 5); // ids 1, 2, 3 on the centre
    addCube(state, 0, 0, 5);
    addCube(state, 0, 0, 5);
    addCube(state, 40, -30, 5);
    addCube(state, -PULSE_HALF, 10, 5);
    addCube(state, PULSE_HALF + 20, 0, 5); // out of reach
    const before = state.enemies.map((c) => distance(c.x, c.y));
    stepRun(state, [{ moveX: 0, moveY: 0 }]); // Cubes move first, then Pulse fires this tick
    expect(state.enemies.map((c) => c.health)).toEqual([4, 4, 4, 4, 4, 5]);
    state.enemies.slice(0, 5).forEach((cube, i) => {
      expect(Number.isFinite(cube.x) && Number.isFinite(cube.y)).toBe(true);
      expect(distance(cube.x, cube.y)).toBeGreaterThan(before[i]!);
    });
    const centred = state.enemies.slice(0, 3).map((c) => `${c.x},${c.y}`);
    expect(new Set(centred).size).toBe(3);
    expect(Number.isFinite(hashState(state))).toBe(true);
  });

  it('kills a Chip (counted, gem dropped) and pushes a Slab away (research.md R2)', () => {
    const state = brickRun();
    const add = (kind: EnemyKind, x: number) => {
      state.enemies.push({
        id: state.nextId,
        kind,
        x,
        y: 0,
        px: x,
        py: 0,
        health: ENEMY_STATS[kind].health,
      });
      state.nextId += 1;
    };
    add('chip', 40);
    add('slab', -(PULSE_HALF + 20)); // reached through the Slab's larger half, a Cube would not be
    fireWeapons(state);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
    expect(state.enemies).toHaveLength(1);
    const slab = state.enemies[0]!;
    expect(slab.kind).toBe('slab');
    expect(slab.health).toBe(ENEMY_STATS.slab.health - 1);
    expect(slab.x).toBeLessThan(-(PULSE_HALF + 20));
  });

  it('passes its push on: a reached Cube pushes an out-of-reach Cube behind it away (US1-3, SC-005)', () => {
    const state = brickRun();
    addCube(state, PULSE_HALF, 0); // reached
    addCube(state, PULSE_HALF + 25, 0); // out of reach (80 + 12 = 92), just apart from the first
    fireWeapons(state);
    const [reached, behind] = state.enemies;
    expect(reached!.health).toBe(CUBE_HEALTH - 1);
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
