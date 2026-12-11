import { createRun } from '../../src/core/run';
import type { Boss, BossKind, BossMove, Enemy, HeroKind, RunState } from '../../src/core/types';

/**
 * A run with one hand-placed boss and no regular spawns (specs/019-bosses-anvil tests): the boss's
 * body is a boss of `kind` (Anvil by default) at (x, y) with `health`, its record in `walk` ready to
 * attack at once with `attack` after `attacks` moves.
 */
export function runWithBoss(
  options: {
    heroes?: HeroKind[];
    x?: number;
    y?: number;
    health?: number;
    kind?: BossKind;
    attack?: BossMove;
    attacks?: number;
    cycle?: number;
    round?: number;
    tick?: number;
    invulnerable?: boolean;
  } = {},
): { state: RunState; boss: Boss; body: Enemy } {
  const state = createRun({
    seed: 1,
    heroes: options.heroes ?? ['brick'],
    invulnerable: options.invulnerable ?? false,
  });
  state.tick = options.tick ?? 1000;
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  const id = state.nextId;
  state.nextId += 1;
  const x = options.x ?? 0;
  const y = options.y ?? 0;
  const health = options.health ?? 1e9;
  const kind = options.kind ?? 'anvil';
  const body: Enemy = { id, kind, x, y, px: x, py: y, health };
  const boss: Boss = {
    id,
    kind,
    cycle: options.cycle ?? 1,
    round: options.round ?? 1,
    maxHealth: health,
    target: 0,
    attack: options.attack ?? (kind === 'streak' ? 'path' : kind === 'glyph' ? 'runes' : 'charge'),
    attacks: options.attacks ?? 0,
    phase: 'walk',
    phaseEnd: state.tick,
    rushTo: null,
    dash: null,
  };
  state.enemies.push(body);
  state.bosses.push(boss);
  // Keep the next boss out of these runs.
  state.bossNext = { ...state.bossNext, due: Number.MAX_SAFE_INTEGER };
  return { state, boss, body };
}
