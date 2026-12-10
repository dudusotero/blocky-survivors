import { HERO_KINDS } from '../src/core/heroes';
import { FUSED_KINDS, PASSIVE_KINDS, WEAPON_KINDS } from '../src/core/items';
import type { HeroKind, ItemKind } from '../src/core/types';
import { benchRows, fusedRows } from './bench';
import type { PickPolicy } from './bot';
import type { RunRow } from './play';
import { renderReport, type LabOptions } from './report';

export type { LabOptions };

/** One (hero, seed) run of the lab, in report order. */
export interface Job {
  readonly hero: HeroKind;
  readonly seed: number;
  readonly capMinutes: number;
  readonly pick: PickPolicy;
}

const MAX_SEED = 0xffffffff;
const MIN_CAP = 5;

/** Most worker threads by default. */
export const MAX_DEFAULT_THREADS = 8;

function wholeNumber(text: string): number | null {
  return /^\d+$/.test(text) ? Number(text) : null;
}

/**
 * Parses the options of `pnpm balance` (contracts/lab-cli.md); `cores` is the machine's CPU count
 * for the default thread count. Returns the options, or an error message for invalid ones.
 */
export function parseOptions(argv: readonly string[], cores: number): LabOptions | string {
  let from = 1;
  let to = 20;
  let capMinutes = 10;
  let heroes: HeroKind[] = [...HERO_KINDS];
  let pick: PickPolicy = 'random';
  let threads = Math.max(1, Math.min(cores, MAX_DEFAULT_THREADS));
  let bench = true;
  const args = [...argv];
  while (args.length > 0) {
    let arg = args.shift()!;
    if (arg === '--') continue;
    if (arg === '--no-bench') {
      bench = false;
      continue;
    }
    let value: string | undefined;
    const equals = arg.indexOf('=');
    if (arg.startsWith('--') && equals > 0) {
      value = arg.slice(equals + 1);
      arg = arg.slice(0, equals);
    } else {
      value = args.shift();
    }
    if (!['--seeds', '--cap', '--heroes', '--pick', '--threads'].includes(arg)) {
      return `Unknown option ${arg}. Options: --seeds <from>-<to>, --cap <minutes>, --heroes <list>, --pick <policy>, --threads <n>, --no-bench.`;
    }
    if (value === undefined || value === '') return `Option ${arg} needs a value.`;
    if (arg === '--seeds') {
      const match = /^(\d+)-(\d+)$/.exec(value);
      const a = match ? Number(match[1]) : NaN;
      const b = match ? Number(match[2]) : NaN;
      if (!match || a > MAX_SEED || b > MAX_SEED || a > b) {
        return `Invalid --seeds ${value}: expected <from>-<to>, unsigned 32-bit integers with from <= to.`;
      }
      from = a;
      to = b;
    } else if (arg === '--cap') {
      const minutes = wholeNumber(value);
      if (minutes === null || minutes < MIN_CAP) {
        return `Invalid --cap ${value}: expected whole minutes, at least ${MIN_CAP}.`;
      }
      capMinutes = minutes;
    } else if (arg === '--heroes') {
      const list = value.split(',');
      const valid = list.every((hero) => (HERO_KINDS as readonly string[]).includes(hero));
      if (!valid || new Set(list).size !== list.length) {
        return `Invalid --heroes ${value}: expected a comma-separated list of ${HERO_KINDS.join(', ')} without repeats.`;
      }
      heroes = list as HeroKind[];
    } else if (arg === '--pick') {
      const kinds: readonly string[] = [...WEAPON_KINDS, ...FUSED_KINDS, ...PASSIVE_KINDS];
      if (value !== 'random' && value !== 'first' && !kinds.includes(value)) {
        return `Invalid --pick ${value}: expected random, first or an item (${kinds.join(', ')}).`;
      }
      pick = value as 'random' | 'first' | ItemKind;
    } else {
      const n = wholeNumber(value);
      if (n === null || n < 1)
        return `Invalid --threads ${value}: expected a whole number, at least 1.`;
      threads = n;
    }
  }
  const seeds: number[] = [];
  for (let seed = from; seed <= to; seed += 1) seeds.push(seed);
  return { seeds, capMinutes, heroes, pick, threads, bench };
}

/** Every (hero, seed) job in report order: heroes in option order, seeds ascending. */
export function jobList(options: LabOptions): Job[] {
  return options.heroes.flatMap((hero) =>
    options.seeds.map((seed) => ({
      hero,
      seed,
      capMinutes: options.capMinutes,
      pick: options.pick,
    })),
  );
}

/** The report from the rows of `jobList(options)`, in job order, plus the bench if enabled. */
export function buildReport(options: LabOptions, rows: readonly RunRow[]): string {
  return renderReport(
    options,
    rows,
    options.bench ? benchRows() : null,
    options.bench ? fusedRows() : null,
  );
}
