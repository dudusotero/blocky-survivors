import { describe, expect, it } from 'vitest';
import {
  ENEMY_CAP,
  CUBE_HALF,
  SPAWN_HALF,
  TARGET_HALF,
  TICKS_PER_SECOND,
  VIEW_MAX_HALF,
} from '../../src/core/balance';
import { createRun, stepRun } from '../../src/core/run';
import { spawnEnemies } from '../../src/core/spawn';
import type { RunState } from '../../src/core/types';
import { WAVE_TICKS, waveAt } from '../../src/core/waves';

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
      spawnEnemies(state);
      const cube = state.enemies[0]!;
      const reach = Math.max(Math.abs(cube.x - 1000), Math.abs(cube.y + 400));
      expect(reach).toBeCloseTo(SPAWN_HALF, 9);
      expect(reach - CUBE_HALF).toBeGreaterThan(VIEW_MAX_HALF);
    }
  });

  it('waits until the spawn tick, then schedules the next one', () => {
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: false });
    spawnEnemies(state);
    expect(state.enemies).toHaveLength(0);
    state.tick = state.nextSpawnTick;
    spawnEnemies(state);
    expect(state.enemies.map((c) => c.id)).toEqual([1]);
    expect(state.nextId).toBe(2);
    expect(state.nextSpawnTick).toBe(state.tick + waveAt(state.tick).interval);
  });

  it('follows waveAt for the spawn interval', () => {
    for (const tick of [30, WAVE_TICKS + 5, 5 * WAVE_TICKS, 12 * WAVE_TICKS]) {
      const state = readyToSpawn(7);
      state.tick = tick;
      spawnEnemies(state);
      expect(state.nextSpawnTick, `tick ${tick}`).toBe(tick + waveAt(tick).interval);
    }
  });

  it('adds group enemies per spawn, all on the spawn square', () => {
    const state = readyToSpawn(9);
    state.tick = 9 * WAVE_TICKS;
    spawnEnemies(state);
    const { group } = waveAt(state.tick);
    expect(group).toBeGreaterThan(1);
    expect(state.enemies).toHaveLength(group);
    for (const enemy of state.enemies) {
      const reach = Math.max(
        Math.abs(enemy.x - state.players[0]!.x),
        Math.abs(enemy.y - state.players[0]!.y),
      );
      expect(reach).toBeCloseTo(SPAWN_HALF, 9);
    }
  });

  it('retries every tick while the cap is reached and stops a group at the cap', () => {
    const state = readyToSpawn(5);
    for (let i = 0; i < ENEMY_CAP; i++) {
      state.enemies.push({ id: state.nextId, kind: 'cube', x: 0, y: 0, px: 0, py: 0, health: 2 });
      state.nextId += 1;
    }
    state.tick = 500;
    spawnEnemies(state);
    expect(state.enemies).toHaveLength(ENEMY_CAP);
    expect(state.nextSpawnTick).toBe(0);

    state.enemies.shift();
    state.tick = 9 * WAVE_TICKS;
    spawnEnemies(state);
    expect(state.enemies).toHaveLength(ENEMY_CAP);
    expect(state.enemies.at(-1)!.id).toBe(ENEMY_CAP + 1);
    expect(state.nextSpawnTick).toBe(state.tick + waveAt(state.tick).interval);
  });

  it('never has more than ENEMY_CAP enemies in a 20-minute run while the schedule asks for more (US1-3, SC-002)', () => {
    // Dash: invulnerable Brick and Orbit clear the field well enough to reach the cap only late.
    const state = createRun({ seed: 2024, heroes: ['dash'], invulnerable: true });
    let reached = false;
    while (state.tick < 20 * WAVE_TICKS) {
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      // A living boss never counts toward the cap (specs/019-bosses-anvil research.md R3).
      const regular = state.enemies.length - state.bosses.length;
      expect(regular).toBeLessThanOrEqual(ENEMY_CAP);
      if (regular === ENEMY_CAP) reached = true;
    }
    expect(reached).toBe(true);
  }, 120_000);

  it('brings Chips before 2:00, Slabs before 3:00 and more enemies at 3:00 than at 1:00 (US1-1, SC-001)', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: true });
    let chipTick = -1;
    let slabTick = -1;
    let atOneMinute = 0;
    while (state.tick < 3 * WAVE_TICKS) {
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      if (chipTick < 0 && state.enemies.some((e) => e.kind === 'chip')) chipTick = state.tick;
      if (slabTick < 0 && state.enemies.some((e) => e.kind === 'slab')) slabTick = state.tick;
      if (state.tick === WAVE_TICKS) atOneMinute = state.enemies.length;
    }
    expect(chipTick).toBeGreaterThan(0);
    expect(chipTick).toBeLessThan(2 * WAVE_TICKS);
    expect(slabTick).toBeGreaterThan(0);
    expect(slabTick).toBeLessThan(3 * WAVE_TICKS);
    expect(state.enemies.length).toBeGreaterThan(atOneMinute);
  }, 30_000);

  it('keeps Cubes arriving near a hero who holds one direction for 10 minutes', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: true });
    const right = [{ moveX: 127, moveY: 0 }];
    const nearHero = () =>
      state.enemies.some(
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
  }, 60_000);
});
