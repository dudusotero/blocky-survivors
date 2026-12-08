import {
  CUBE_CAP,
  CUBE_HEALTH,
  SPAWN_HALF,
  SPAWN_INTERVAL_MIN,
  SPAWN_INTERVAL_START,
  SPAWN_RAMP_TICKS,
} from './balance';
import { nextFloat, nextInt } from './rng';
import type { RunState } from './types';

/** Ticks until the next spawn after a spawn at `tick`; shrinks slowly as the run goes on. */
export function spawnInterval(tick: number): number {
  return Math.max(SPAWN_INTERVAL_MIN, SPAWN_INTERVAL_START - Math.floor(tick / SPAWN_RAMP_TICKS));
}

/**
 * Spawn step of a tick: when the spawn tick has come and the cap is not reached, adds one Cube on
 * the perimeter of the spawn square around a random living player and schedules the next spawn.
 * At the cap the spawn waits and is retried every tick.
 */
export function spawnCubes(state: RunState): void {
  if (state.tick < state.nextSpawnTick || state.cubes.length >= CUBE_CAP) return;
  const living = state.players.filter((p) => p.health > 0);
  const anchor = living[nextInt(state.rng, living.length)];
  if (anchor === undefined) return;

  // One draw picks a point along the square's perimeter (no trigonometry needed).
  const side = 2 * SPAWN_HALF;
  const along = nextFloat(state.rng) * 4 * side;
  const edge = Math.floor(along / side);
  const offset = along - edge * side - SPAWN_HALF;
  let x: number;
  let y: number;
  if (edge === 0) {
    x = offset;
    y = -SPAWN_HALF;
  } else if (edge === 1) {
    x = SPAWN_HALF;
    y = offset;
  } else if (edge === 2) {
    x = -offset;
    y = SPAWN_HALF;
  } else {
    x = -SPAWN_HALF;
    y = -offset;
  }
  x += anchor.x;
  y += anchor.y;

  state.cubes.push({ id: state.nextId, x, y, px: x, py: y, health: CUBE_HEALTH });
  state.nextId += 1;
  state.nextSpawnTick = state.tick + spawnInterval(state.tick);
}
