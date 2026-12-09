import { BENCH_DUMMY_HEALTH, BENCH_RADIUS } from './balance';
import { createRun } from './run';
import { TURN, turnCosSin } from './trig';
import type { HeroKind, RunState, StartItem } from './types';

export interface BenchConfig {
  readonly hero: HeroKind;
  /** Items given at the start, after the hero's own weapon (`RunConfig.startItems`). */
  readonly items: readonly StartItem[];
  /** Dummy Cubes: 1, 5 or 30. */
  readonly dummies: number;
}

/**
 * A damage bench for the balance lab (specs/008-balance-lab/research.md R4): an ordinary run (seed 0,
 * invulnerable, so no contact damage and no gems) holding `items`, no spawns ever (so the run
 * generator is never drawn from) and `dummies` Cubes of `BENCH_DUMMY_HEALTH` evenly placed on the
 * circle of `BENCH_RADIUS` around the hero. Adds no field to the run state; never used by the game.
 */
export function createBench(config: BenchConfig): RunState {
  const state = createRun({
    seed: 0,
    heroes: [config.hero],
    invulnerable: true,
    startItems: config.items,
  });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  for (let i = 0; i < config.dummies; i += 1) {
    const { cos, sin } = turnCosSin(Math.floor((i * TURN) / config.dummies));
    const x = BENCH_RADIUS * cos;
    const y = BENCH_RADIUS * sin;
    state.enemies.push({
      id: state.nextId,
      kind: 'cube',
      x,
      y,
      px: x,
      py: y,
      health: BENCH_DUMMY_HEALTH,
    });
    state.nextId += 1;
  }
  return state;
}
