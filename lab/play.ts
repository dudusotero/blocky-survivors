import { ATTACK_DAMAGE, TICKS_PER_SECOND } from '../src/core/balance';
import { isBoss } from '../src/core/enemies';
import { createRun, stepRun } from '../src/core/run';
import { contactFactor } from '../src/core/stats';
import type { Enemy, HeroKind, ItemKind } from '../src/core/types';
import { bossBenchDps } from './bench';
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
  /** Bosses that arrived while the hero lived (specs/019-bosses-anvil research.md R15). */
  readonly bossesMet: number;
  /** Bosses defeated in the run. */
  readonly bossesDefeated: number;
  /**
   * Ticks from the 3:00 boss's arrival to its defeat; null if it was not defeated before the run
   * ended; undefined if the hero did not live at its arrival.
   */
  readonly bossTime: number | null | undefined;
  /** Health lost to boss attack hits: `ATTACK_DAMAGE` × the contact factor per `attackHit`. */
  readonly attackDamage: number;
  /** The build held at the 3:00 boss's arrival, in slot order (weapons, then passives); null if not met. */
  readonly buildAtBoss: readonly { readonly item: ItemKind; readonly level: number }[] | null;
  /** `bossBenchDps` of `buildAtBoss`; null if not met. */
  readonly bossDps: number | null;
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

/** Health of the regular enemies only: the kill measure keeps measuring the waves (R15). */
function healthOf(enemies: readonly Enemy[]): EnemyHealth[] {
  return enemies.filter((enemy) => !isBoss(enemy)).map(({ id, health }) => ({ id, health }));
}

/** Plays `hero` on `seed` with the standard bot until game over or `capMinutes`. */
export function runOne(hero: HeroKind, seed: number, capMinutes: number, pick: PickPolicy): RunRow {
  const state = createRun({ seed, heroes: [hero], invulnerable: false });
  const bot = createBot(hero, seed, pick);
  const cap = capMinutes * 60 * TICKS_PER_SECOND;
  let damage = 0;
  let kills5: number | undefined;
  const player = state.players[0]!;
  const seen = new Set<number>();
  let bossesMet = 0;
  let bossesDefeated = 0;
  let attackDamage = 0;
  let firstId: number | undefined;
  let firstArrive = 0;
  let bossTime: number | null | undefined;
  let buildAtBoss: RunRow['buildAtBoss'] = null;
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
    for (const event of state.events) {
      if (event.kind === 'bossDefeat') bossesDefeated += 1;
      if (event.kind === 'attackHit' && event.player === player.id) {
        attackDamage += ATTACK_DAMAGE * contactFactor(player);
      }
    }
    for (const boss of state.bosses) {
      if (seen.has(boss.id)) continue;
      seen.add(boss.id);
      if (player.health <= 0) continue;
      bossesMet += 1;
      if (boss.cycle === 1) {
        firstId = boss.id;
        firstArrive = state.tick;
        bossTime = null;
        buildAtBoss = [...player.build.weapons, ...player.build.passives].map((slot) => ({
          item: slot.item,
          level: slot.level,
        }));
      }
    }
    if (firstId !== undefined && bossTime === null && !state.bosses.some((b) => b.id === firstId)) {
      bossTime = state.tick - firstArrive;
    }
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
    bossesMet,
    bossesDefeated,
    bossTime,
    attackDamage,
    buildAtBoss,
    bossDps: buildAtBoss === null ? null : bossBenchDps(hero, buildAtBoss),
  };
}
