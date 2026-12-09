import { BENCH_DUMMY_HEALTH, TICKS_PER_SECOND } from '../src/core/balance';
import { createBench } from '../src/core/bench';
import { HERO_KINDS, HERO_STATS } from '../src/core/heroes';
import { stepRun } from '../src/core/run';
import { EMPTY_COMMAND, type UpgradeLevels, type WeaponKind } from '../src/core/types';
import { BENCH_UPGRADES, type BenchRow } from './report';

/** Ticks of one bench: 30 seconds. */
export const BENCH_TICKS = 1800;
const DUMMY_COUNTS = [1, 5, 30] as const;
const WEAPONS: readonly WeaponKind[] = ['bolt', 'pulse', 'satellites'];

/** Health removed per second from the dummies of one bench (research.md R4). */
export function benchDps(weapon: WeaponKind, upgraded: boolean, dummies: number): number {
  const hero = HERO_KINDS.find((kind) => HERO_STATS[kind].weapon === weapon)!;
  const levels: Partial<UpgradeLevels> = {};
  if (upgraded) for (const kind of BENCH_UPGRADES[weapon]) levels[kind] = 5;
  const state = createBench({ hero, levels, dummies });
  for (let tick = 0; tick < BENCH_TICKS; tick += 1) stepRun(state, [EMPTY_COMMAND]);
  const removed = state.enemies.reduce((sum, e) => sum + (BENCH_DUMMY_HEALTH - e.health), 0);
  return removed / (BENCH_TICKS / TICKS_PER_SECOND);
}

/** Every weapon held by its own hero, bare and with its own upgrades at 5, against 1, 5 and 30 dummies. */
export function benchRows(): BenchRow[] {
  const rows: BenchRow[] = [];
  for (const weapon of WEAPONS) {
    for (const upgraded of [false, true]) {
      for (const dummies of DUMMY_COUNTS) {
        rows.push({ weapon, upgraded, dummies, dps: benchDps(weapon, upgraded, dummies) });
      }
    }
  }
  return rows;
}
