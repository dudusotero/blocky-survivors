import { BENCH_DUMMY_HEALTH, TICKS_PER_SECOND } from '../src/core/balance';
import { createBench } from '../src/core/bench';
import { HERO_KINDS, HERO_STATS } from '../src/core/heroes';
import { stepRun } from '../src/core/run';
import { WEAPON_KINDS } from '../src/core/items';
import { EMPTY_COMMAND, type StartItem, type WeaponKind } from '../src/core/types';
import type { BenchRow } from './report';

/** Ticks of one bench: 30 seconds. */
export const BENCH_TICKS = 1800;
const DUMMY_COUNTS = [1, 5, 30] as const;
/** Weapon levels the bench reports (specs/009-build-slots slice 1; levels 1 to 8 come with slice 4). */
const BENCH_LEVELS = [1, 8] as const;

/**
 * Health removed per second from the dummies of one bench (specs/008-balance-lab research.md R4):
 * `weapon` at `level`, held by its own hero with no passive items.
 */
export function benchDps(weapon: WeaponKind, level: number, dummies: number): number {
  const hero = HERO_KINDS.find((kind) => HERO_STATS[kind].weapon === weapon)!;
  const items: StartItem[] = [{ item: weapon, level }];
  const state = createBench({ hero, items, dummies });
  for (let tick = 0; tick < BENCH_TICKS; tick += 1) stepRun(state, [EMPTY_COMMAND]);
  const removed = state.enemies.reduce((sum, e) => sum + (BENCH_DUMMY_HEALTH - e.health), 0);
  return removed / (BENCH_TICKS / TICKS_PER_SECOND);
}

/** Every weapon held by its own hero at each bench level, against 1, 5 and 30 dummies. */
export function benchRows(): BenchRow[] {
  const rows: BenchRow[] = [];
  for (const weapon of WEAPON_KINDS) {
    for (const level of BENCH_LEVELS) {
      for (const dummies of DUMMY_COUNTS) {
        const dps = benchDps(weapon, level, dummies);
        rows.push({ weapon, level, passive: null, dummies, dps });
      }
    }
  }
  return rows;
}
