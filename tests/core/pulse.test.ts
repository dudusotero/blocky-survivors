import { describe, expect, it } from 'vitest';
import { CUBE_HEALTH, PULSE_COOLDOWN, PULSE_HALF } from '../../src/core/balance';
import { fireWeapons } from '../../src/core/combat';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import type { RunState } from '../../src/core/types';

function brickRun(): RunState {
  return createRun({ seed: 11, heroes: ['brick'], invulnerable: false });
}

function addCube(state: RunState, x: number, y: number, health = CUBE_HEALTH): void {
  state.cubes.push({ id: state.nextId, x, y, px: x, py: y, health });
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
    const before = state.cubes.map((c) => distance(c.x, c.y));
    stepRun(state, [{ moveX: 0, moveY: 0 }]); // Cubes move first, then Pulse fires this tick
    expect(state.cubes.map((c) => c.health)).toEqual([4, 4, 4, 4, 4, 5]);
    state.cubes.slice(0, 5).forEach((cube, i) => {
      expect(Number.isFinite(cube.x) && Number.isFinite(cube.y)).toBe(true);
      expect(distance(cube.x, cube.y)).toBeGreaterThan(before[i]!);
    });
    const centred = state.cubes.slice(0, 3).map((c) => `${c.x},${c.y}`);
    expect(new Set(centred).size).toBe(3);
    expect(Number.isFinite(hashState(state))).toBe(true);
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
