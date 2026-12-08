import { describe, expect, it } from 'vitest';
import {
  CUBE_CAP,
  CUBE_HALF,
  SPAWN_HALF,
  TARGET_HALF,
  TICKS_PER_SECOND,
  VIEW_MAX_HALF,
} from '../../src/core/balance';
import { createRun, stepRun } from '../../src/core/run';
import { spawnCubes, spawnInterval } from '../../src/core/spawn';
import type { RunState } from '../../src/core/types';

function readyToSpawn(seed: number): RunState {
  const state = createRun({ seed, heroes: ['dash'], invulnerable: false });
  state.nextSpawnTick = 0;
  return state;
}

describe('spawning', () => {
  it('places Cubes on the spawn square around the hero, fully outside the visible area', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const state = readyToSpawn(seed);
      state.players[0]!.x = 1000;
      state.players[0]!.y = -400;
      spawnCubes(state);
      const cube = state.cubes[0]!;
      const reach = Math.max(Math.abs(cube.x - 1000), Math.abs(cube.y + 400));
      expect(reach).toBeCloseTo(SPAWN_HALF, 9);
      expect(reach - CUBE_HALF).toBeGreaterThan(VIEW_MAX_HALF);
    }
  });

  it('waits until the spawn tick, then schedules the next one', () => {
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: false });
    spawnCubes(state);
    expect(state.cubes).toHaveLength(0);
    state.tick = state.nextSpawnTick;
    spawnCubes(state);
    expect(state.cubes.map((c) => c.id)).toEqual([1]);
    expect(state.nextId).toBe(2);
    expect(state.nextSpawnTick).toBe(state.tick + spawnInterval(state.tick));
  });

  it('spawns faster as the run goes on, down to a minimum interval', () => {
    expect(spawnInterval(0)).toBe(90);
    expect(spawnInterval(60 * 60)).toBeLessThan(spawnInterval(0));
    expect(spawnInterval(60 * 60 * 3)).toBeLessThan(spawnInterval(60 * 60));
    expect(spawnInterval(60 * 60 * 60)).toBe(12);
  });

  it('keeps at most 100 Cubes and retries every tick while the cap is reached', () => {
    const state = readyToSpawn(5);
    for (let i = 0; i < CUBE_CAP; i++) {
      state.cubes.push({ id: state.nextId, x: 0, y: 0, px: 0, py: 0, health: 2 });
      state.nextId += 1;
    }
    state.tick = 500;
    spawnCubes(state);
    expect(state.cubes).toHaveLength(CUBE_CAP);
    expect(state.nextSpawnTick).toBe(0);

    state.cubes.shift();
    state.tick = 501;
    spawnCubes(state);
    expect(state.cubes).toHaveLength(CUBE_CAP);
    expect(state.cubes.at(-1)!.id).toBe(CUBE_CAP + 1);
    expect(state.nextSpawnTick).toBe(501 + spawnInterval(501));
  });

  it('keeps Cubes arriving near a hero who holds one direction for 10 minutes', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: true });
    const right = [{ moveX: 127, moveY: 0 }];
    const nearHero = () =>
      state.cubes.some(
        (c) =>
          Math.abs(c.x - state.players[0]!.x) <= TARGET_HALF &&
          Math.abs(c.y - state.players[0]!.y) <= TARGET_HALF,
      );
    const seen: boolean[] = [];
    for (const seconds of [300, 600]) {
      // Any Cube inside the target square during the last second before the checkpoint.
      let found = false;
      while (state.phase === 'running' && state.tick < seconds * TICKS_PER_SECOND) {
        stepRun(state, right);
        if (state.tick >= (seconds - 1) * TICKS_PER_SECOND && nearHero()) found = true;
      }
      seen.push(found);
    }
    expect(seen).toEqual([true, true]);
  });
});
