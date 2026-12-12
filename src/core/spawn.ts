import { BOSS_SPAWN_INTERVAL_FACTOR, ENEMY_CAP, RECYCLE_DISTANCE, SPAWN_HALF } from './balance';
import { ENEMY_STATS } from './enemies';
import { healthGrowth } from './growth';
import { nextFloat, nextInt } from './rng';
import type { Player, RunState } from './types';
import { drawKind, waveAt } from './waves';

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
 * Spawn step of a tick: when the spawn tick has come and the cap is not reached, adds up to
 * `group` enemies of the wave in force (`waveAt(tick)`), stopping at `ENEMY_CAP`. For each enemy
 * the RNG draws, in this fixed order, its kind (`drawKind`) and then its own spawn point on the
 * perimeter of the spawn square around a random living player. Its health is its kind's times
 * `healthGrowth` for the living heroes at the start of this step, and later changes of the growth
 * never touch it (specs/030-harder-runs FR-001, FR-003). Then schedules the next spawn
 * `floor(base × 2 / (L + 1))` ticks later, at least 1, where `base` is the wave's `interval`
 * (`× BOSS_SPAWN_INTERVAL_FACTOR` while a boss lives) and `L` the living heroes at the start of this
 * step: `base` itself with one living hero (specs/022-coop-revive-four FR-003, research.md R3). At the cap the
 * spawn waits and is retried every tick; with no living player nothing is drawn. Bosses never count
 * toward the cap (specs/019-bosses-anvil research.md R3).
 */
export function spawnEnemies(state: RunState): void {
  const bosses = state.bosses.length;
  if (state.tick < state.nextSpawnTick || state.enemies.length - bosses >= ENEMY_CAP) return;
  const living = state.players.filter((p) => p.health > 0);
  if (living.length === 0) return;

  const wave = waveAt(state.tick);
  const growth = healthGrowth(state.tick, living.length);
  for (let i = 0; i < wave.group && state.enemies.length - bosses < ENEMY_CAP; i += 1) {
    const kind = drawKind(state.rng, wave.weights);
    const point = spawnPoint(state, living);
    if (point === undefined) return;
    const { x, y } = point;
    state.enemies.push({
      id: state.nextId,
      kind,
      x,
      y,
      px: x,
      py: y,
      health: ENEMY_STATS[kind].health * growth,
    });
    state.nextId += 1;
  }
  const base = bosses > 0 ? wave.interval * BOSS_SPAWN_INTERVAL_FACTOR : wave.interval;
  state.nextSpawnTick = state.tick + Math.max(1, Math.floor((base * 2) / (living.length + 1)));
}

/**
 * Recycle step of a tick: an enemy farther than `RECYCLE_DISTANCE` from every living player (heroes
 * outrun slow enemies) is moved to a fresh spawn point, keeping its id, kind and health, so a hero
 * who keeps running still meets enemies. Enemies are checked in list order (ascending id) and each
 * recycled enemy draws its spawn point as a new spawn does; a boss is recycled as any enemy. Its previous position is set to the new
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
