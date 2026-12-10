import type { EnemyKind, GameEventKind, RunState } from './types';

/** Starts a step's data: clears the game events and the gem merges together. */
export function resetStepData(state: RunState): void {
  state.events = [];
  state.merges = [];
}

/**
 * Records `count` occurrences of a game event in the current step: adds to the entry with the same
 * kind, player and enemy kind, or appends a new one (entries stay in order of first occurrence).
 */
export function recordEvent(
  state: RunState,
  kind: GameEventKind,
  player: number,
  enemy: EnemyKind | null = null,
  count = 1,
): void {
  const entry = state.events.find(
    (event) => event.kind === kind && event.player === player && event.enemy === enemy,
  );
  if (entry !== undefined) entry.count += count;
  else state.events.push({ kind, player, enemy, count });
}
