import {
  ENEMY_CAP,
  RECYCLE_DISTANCE,
  SPAWN_HALF,
  SPAWN_INTERVAL_MIN,
  SPAWN_INTERVAL_START,
  SPAWN_RAMP_TICKS,
} from './balance';
import { ENEMY_STATS } from './enemies';
import { nextFloat, nextInt } from './rng';
import type { Player, RunState } from './types';

/** Ticks until the next spawn after a spawn at `tick`; shrinks slowly as the run goes on. */
export function spawnInterval(tick: number): number {
  return Math.max(SPAWN_INTERVAL_MIN, SPAWN_INTERVAL_START - Math.floor(tick / SPAWN_RAMP_TICKS));
}

/**
 * Picks a spawn point on the perimeter of the spawn square around a random living player. Draws
 * from the RNG in a fixed order: first the player (`nextInt`), then the point along the perimeter
 * (`nextFloat`). Returns undefined, without drawing, when no player is living.
 */
function spawnPoint(
  state: RunState,
  living: readonly Player[],
): { x: number; y: number } | undefined {
  if (living.length === 0) return undefined;
  const anchor = living[nextInt(state.rng, living.length)];
  if (anchor === undefined) return undefined;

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
  return { x: x + anchor.x, y: y + anchor.y };
}

/**
 * Spawn step of a tick: when the spawn tick has come and the cap is not reached, adds one enemy on
 * the perimeter of the spawn square around a random living player and schedules the next spawn.
 * At the cap the spawn waits and is retried every tick. Only Cubes spawn until the wave schedule
 * lands (specs/004-waves, slice 2).
 */
export function spawnEnemies(state: RunState): void {
  if (state.tick < state.nextSpawnTick || state.enemies.length >= ENEMY_CAP) return;
  const point = spawnPoint(
    state,
    state.players.filter((p) => p.health > 0),
  );
  if (point === undefined) return;

  const { x, y } = point;
  const kind = 'cube';
  state.enemies.push({
    id: state.nextId,
    kind,
    x,
    y,
    px: x,
    py: y,
    health: ENEMY_STATS[kind].health,
  });
  state.nextId += 1;
  state.nextSpawnTick = state.tick + spawnInterval(state.tick);
}

/**
 * Recycle step of a tick: an enemy farther than `RECYCLE_DISTANCE` from every living player (heroes
 * outrun slow enemies) is moved to a fresh spawn point, keeping its id, kind and health, so a hero
 * who keeps running still meets enemies. Enemies are checked in list order (ascending id) and each
 * recycled enemy draws its spawn point as a new spawn does. Its previous position is set to the new
 * one so the view does not draw it sliding across the field. One pass over at most `ENEMY_CAP`.
 */
export function recycleEnemies(state: RunState): void {
  const living = state.players.filter((p) => p.health > 0);
  if (living.length === 0) return;
  const limit = RECYCLE_DISTANCE * RECYCLE_DISTANCE;
  for (const enemy of state.enemies) {
    const far = living.every((p) => {
      const dx = p.x - enemy.x;
      const dy = p.y - enemy.y;
      return dx * dx + dy * dy > limit;
    });
    if (!far) continue;
    const point = spawnPoint(state, living);
    if (point === undefined) return;
    enemy.x = point.x;
    enemy.y = point.y;
    enemy.px = point.x;
    enemy.py = point.y;
  }
}
