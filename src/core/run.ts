import { HERO_MAX_HEALTH, HERO_SPEED, MOVE_AXIS_MAX, SPAWN_FIRST_TICK } from './balance';
import { applyContactDamage, fireWeapons, moveCubes, updateBolts } from './combat';
import { createRng } from './rng';
import { recycleCubes, spawnCubes } from './spawn';
import {
  EMPTY_COMMAND,
  type InputCommand,
  type Player,
  type RunConfig,
  type RunState,
} from './types';

/** A fresh run: every player as Dash at (0, 0) with full health, no enemies, tick 0. */
export function createRun(config: RunConfig): RunState {
  const players: Player[] = [];
  for (let id = 0; id < config.playerCount; id++) {
    players.push({
      id,
      hero: 'dash',
      x: 0,
      y: 0,
      px: 0,
      py: 0,
      health: HERO_MAX_HEALTH,
      cooldown: 0,
    });
  }
  return {
    tick: 0,
    phase: 'running',
    seed: config.seed >>> 0,
    invulnerable: config.invulnerable,
    rng: createRng(config.seed),
    nextId: 1,
    nextSpawnTick: SPAWN_FIRST_TICK,
    players,
    cubes: [],
    bolts: [],
    kills: 0,
  };
}

/** Moves living players by their command; every direction shares the top speed `HERO_SPEED`. */
function movePlayers(state: RunState, commands: readonly InputCommand[]): void {
  for (const player of state.players) {
    if (player.health <= 0) continue;
    const { moveX, moveY } = commands[player.id] ?? EMPTY_COMMAND;
    if (moveX === 0 && moveY === 0) continue;
    const length = Math.sqrt(moveX * moveX + moveY * moveY);
    const scale = HERO_SPEED / Math.max(MOVE_AXIS_MAX, length);
    player.x += moveX * scale;
    player.y += moveY * scale;
  }
}

function copyPreviousPositions(state: RunState): void {
  for (const entity of state.players) {
    entity.px = entity.x;
    entity.py = entity.y;
  }
  for (const entity of state.cubes) {
    entity.px = entity.x;
    entity.py = entity.y;
  }
  for (const entity of state.bolts) {
    entity.px = entity.x;
    entity.py = entity.y;
  }
}

/**
 * Advances the run by one tick, consuming one command per player (indexed by player id; a missing
 * command counts as no input). Mutates `state`. Does nothing once the run is over.
 */
export function stepRun(state: RunState, commands: readonly InputCommand[]): void {
  if (state.phase === 'over') return;
  copyPreviousPositions(state);
  movePlayers(state, commands);
  spawnCubes(state);
  moveCubes(state);
  recycleCubes(state);
  updateBolts(state);
  fireWeapons(state);
  applyContactDamage(state);
  state.tick += 1;
  if (state.players.every((player) => player.health <= 0)) state.phase = 'over';
}
