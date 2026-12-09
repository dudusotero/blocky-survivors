import { TICKS_PER_SECOND } from '../src/core/balance';
import { createRun, stepRun } from '../src/core/run';
import type { Enemy, HeroKind } from '../src/core/types';
import { createBot, type PickPolicy } from './bot';

/** Ticks of the first 5 minutes, over which kills and damage are measured (FR-004). */
export const FIVE_MINUTES = 5 * 60 * TICKS_PER_SECOND;

/** One run of one hero on one seed (specs/008-balance-lab/data-model.md, Lab). */
export interface RunRow {
  readonly hero: HeroKind;
  readonly seed: number;
  /** Ticks played: the cap or the tick of game over. */
  readonly ticks: number;
  readonly capped: boolean;
  readonly level: number;
  /** Kills and health removed up to tick 18000 (or the end, if earlier). */
  readonly kills5: number;
  readonly damage5: number;
  /** Ticks over which kills5 and damage5 were counted: min(ticks, 18000). */
  readonly ticks5: number;
}

/**
 * Health removed from the enemies of `before` by one step: for every enemy of `before`, its health
 * minus its health in `after`, or all of it if it is gone. Both lists are ordered by id; enemies new
 * in `after` are not counted.
 */
export function damageDealt(before: readonly EnemyHealth[], after: readonly EnemyHealth[]): number {
  let total = 0;
  let j = 0;
  for (const enemy of before) {
    while (j < after.length && after[j]!.id < enemy.id) j += 1;
    const now = after[j];
    total += now !== undefined && now.id === enemy.id ? enemy.health - now.health : enemy.health;
  }
  return total;
}

/** The part of an enemy `damageDealt` reads. */
export type EnemyHealth = Pick<Enemy, 'id' | 'health'>;

function healthOf(enemies: readonly Enemy[]): EnemyHealth[] {
  return enemies.map(({ id, health }) => ({ id, health }));
}

/** Plays `hero` on `seed` with the standard bot until game over or `capMinutes`. */
export function runOne(hero: HeroKind, seed: number, capMinutes: number, pick: PickPolicy): RunRow {
  const state = createRun({ seed, heroes: [hero], invulnerable: false });
  const bot = createBot(hero, seed, pick);
  const cap = capMinutes * 60 * TICKS_PER_SECOND;
  let damage = 0;
  let kills5: number | undefined;
  while (state.phase === 'running' && state.tick < cap) {
    const command = bot.next(state);
    if (state.tick < FIVE_MINUTES && command.choice === undefined) {
      const before = healthOf(state.enemies);
      stepRun(state, [command]);
      damage += damageDealt(before, state.enemies);
    } else {
      stepRun(state, [command]);
    }
    if (state.tick === FIVE_MINUTES && kills5 === undefined) kills5 = state.kills;
  }
  return {
    hero,
    seed,
    ticks: state.tick,
    capped: state.phase === 'running',
    level: state.players[0]!.level,
    kills5: kills5 ?? state.kills,
    damage5: damage,
    ticks5: Math.min(state.tick, FIVE_MINUTES),
  };
}
