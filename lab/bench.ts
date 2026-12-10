import { BENCH_DUMMY_HEALTH, BENCH_RADIUS, TICKS_PER_SECOND } from '../src/core/balance';
import { createBench } from '../src/core/bench';
import { HERO_KINDS, HERO_STATS } from '../src/core/heroes';
import { stepRun } from '../src/core/run';
import { FUSIONS } from '../src/core/fusions';
import { baseWeapon, WEAPON_KINDS, WEAPON_TOP_LEVEL } from '../src/core/items';
import {
  EMPTY_COMMAND,
  type FusedKind,
  type HeroKind,
  type PassiveKind,
  type SlotWeapon,
  type StartItem,
  type WeaponKind,
} from '../src/core/types';
import type { BenchRow, FusedRow } from './report';

/** Ticks of one bench: 30 seconds. */
export const BENCH_TICKS = 1800;
export const DUMMY_COUNTS = [1, 5, 30] as const;
export type DummyCount = (typeof DUMMY_COUNTS)[number];

/** One passive measure of the spec's "Passive items" table (research.md R9, R10). */
export interface PassiveMeasure {
  readonly passive: PassiveKind;
  readonly weapon: WeaponKind;
  readonly level: number;
  readonly dummies: DummyCount;
  /** Highest passive level measured; level 0 is the weapon alone. */
  readonly top: number;
}

/** The passive measures the bench reports, in report order. */
export const PASSIVE_MEASURES: readonly PassiveMeasure[] = Object.freeze([
  { passive: 'hardEdge', weapon: 'bolt', level: 8, dummies: 1, top: 5 },
  { passive: 'tightSpring', weapon: 'bolt', level: 8, dummies: 1, top: 5 },
  { passive: 'wideGrid', weapon: 'pulse', level: 1, dummies: 30, top: 5 },
  { passive: 'spareParts', weapon: 'bolt', level: 8, dummies: 5, top: 2 },
]);

/**
 * Health removed per second from the dummies of one bench (specs/008-balance-lab research.md R4):
 * `weapon` at `level`, held by the hero that starts with it, or by Dash without his Bolt for a
 * weapon no hero starts with (specs/011-new-weapons-1 research.md R9), with `passive` at its level
 * or no passive item. A fused form (level 1) is held as its base weapon is, in place of the hero's
 * own weapon when that is its base (specs/018-fusions FR-007).
 */
export function benchDps(
  weapon: SlotWeapon,
  level: number,
  dummies: number,
  passive: StartItem | null = null,
): number {
  const base = baseWeapon(weapon);
  const owner = HERO_KINDS.find((kind) => HERO_STATS[kind].weapon === base);
  const items: StartItem[] = [{ item: weapon, level }];
  if (passive !== null && passive.level > 0) items.push(passive);
  const state = createBench({
    hero: owner ?? 'dash',
    items,
    dummies,
    heroWeapon: owner !== undefined,
  });
  for (let tick = 0; tick < BENCH_TICKS; tick += 1) stepRun(state, [EMPTY_COMMAND]);
  const removed = state.enemies.reduce((sum, e) => sum + (BENCH_DUMMY_HEALTH - e.health), 0);
  return removed / (BENCH_TICKS / TICKS_PER_SECOND);
}

/** The bench rows of one weapon (held as `benchDps` says) at levels 1 to 8, against 1, 5 and 30 dummies. */
export function weaponRows(weapon: WeaponKind): BenchRow[] {
  const rows: BenchRow[] = [];
  for (let level = 1; level <= WEAPON_TOP_LEVEL; level += 1) {
    for (const dummies of DUMMY_COUNTS) {
      rows.push({ weapon, level, passive: null, dummies, dps: benchDps(weapon, level, dummies) });
    }
  }
  return rows;
}

/** The rows of one passive measure, passive levels 0 (none) to its top. */
export function passiveRows(measure: PassiveMeasure): BenchRow[] {
  const rows: BenchRow[] = [];
  for (let level = 0; level <= measure.top; level += 1) {
    const passive = { item: measure.passive, level };
    const dps = benchDps(measure.weapon, measure.level, measure.dummies, passive);
    rows.push({
      weapon: measure.weapon,
      level: measure.level,
      passive,
      dummies: measure.dummies,
      dps,
    });
  }
  return rows;
}

/**
 * The bench rows of the fused forms in `FUSIONS` (the ones built so far), each against 1, 5 and 30
 * dummies, held as `benchDps` says (specs/018-fusions research.md R16).
 */
export function fusedRows(
  fused: readonly FusedKind[] = FUSIONS.map((fusion) => fusion.fused),
): FusedRow[] {
  return fused.flatMap((form) =>
    DUMMY_COUNTS.map((dummies) => ({
      fused: form,
      base: baseWeapon(form),
      dummies,
      dps: benchDps(form, 1, dummies),
    })),
  );
}

/** Every weapon row, then every passive measure. */
export function benchRows(): BenchRow[] {
  return [...WEAPON_KINDS.flatMap(weaponRows), ...PASSIVE_MEASURES.flatMap(passiveRows)];
}

/**
 * Health removed per second by `hero` holding `build` (slot order, its own weapon among it) from one
 * static dummy of Anvil's size (specs/019-bosses-anvil research.md R15): a bench with no Cubes and
 * one Anvil body of `BENCH_DUMMY_HEALTH` at `BENCH_RADIUS`, without a boss record, so it never walks
 * or attacks; weapons hit it as they hit a boss. A tuning aid for the Bosses table only.
 */
export function bossBenchDps(hero: HeroKind, build: readonly StartItem[]): number {
  const state = createBench({ hero, items: build, dummies: 0, heroWeapon: false });
  state.enemies.push({
    id: state.nextId,
    kind: 'anvil',
    x: BENCH_RADIUS,
    y: 0,
    px: BENCH_RADIUS,
    py: 0,
    health: BENCH_DUMMY_HEALTH,
  });
  state.nextId += 1;
  for (let tick = 0; tick < BENCH_TICKS; tick += 1) stepRun(state, [EMPTY_COMMAND]);
  const removed = state.enemies.reduce((sum, e) => sum + (BENCH_DUMMY_HEALTH - e.health), 0);
  return removed / (BENCH_TICKS / TICKS_PER_SECOND);
}
