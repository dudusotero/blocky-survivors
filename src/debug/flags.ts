import { WEAPON_SLOTS, PASSIVE_SLOTS } from '../core/balance';
import { isWeapon, PASSIVE_KINDS, topLevel, WEAPON_KINDS } from '../core/items';
import type { ItemKind, StartItem } from '../core/types';

/** Options read from the page URL. */
export interface UrlFlags {
  /** `?debug=1` turns on the debug and test mode (see `installDebugApi`). */
  readonly debug: boolean;
  /** `?seed=<n>` fixes the random seed of the game rules (an unsigned 32-bit integer). */
  readonly seed: number | undefined;
  /** `?invulnerable=1`, honoured only with `?debug=1`: heroes take no contact damage and collect no gems. */
  readonly invulnerable: boolean;
  /**
   * `?build=<item:level,...>`, honoured only with `?debug=1`: items every player of every run gets
   * after the hero's own weapon (specs/009-build-slots/contracts/debug-api.md). Empty without it.
   */
  readonly build: readonly StartItem[];
}

const MAX_SEED = 0xffffffff;
const ITEMS: readonly ItemKind[] = [...WEAPON_KINDS, ...PASSIVE_KINDS];

/**
 * Parses `item:level,...`. An entry with an unknown item, a level that is not a whole number from 1
 * to the item's top level, an item already named, or beyond `WEAPON_SLOTS` weapons or
 * `PASSIVE_SLOTS` passives is dropped.
 */
export function parseBuild(raw: string): StartItem[] {
  const items: StartItem[] = [];
  let weapons = 0;
  let passives = 0;
  for (const entry of raw.split(',')) {
    const match = /^([A-Za-z]+):(\d{1,2})$/.exec(entry.trim());
    if (match === null) continue;
    const item = ITEMS.find((kind) => kind === match[1]);
    const level = Number(match[2]);
    if (item === undefined || level < 1 || level > topLevel(item)) continue;
    if (items.some((given) => given.item === item)) continue;
    if (isWeapon(item) ? weapons >= WEAPON_SLOTS : passives >= PASSIVE_SLOTS) continue;
    if (isWeapon(item)) weapons++;
    else passives++;
    items.push({ item, level });
  }
  return items;
}

export function readUrlFlags(search: string): UrlFlags {
  const params = new URLSearchParams(search);
  const rawSeed = params.get('seed');
  const seed =
    rawSeed !== null && /^\d{1,10}$/.test(rawSeed) && Number(rawSeed) <= MAX_SEED
      ? Number(rawSeed)
      : undefined;
  const debug = params.get('debug') === '1';
  const rawBuild = params.get('build');
  return {
    debug,
    seed,
    invulnerable: debug && params.get('invulnerable') === '1',
    build: debug && rawBuild !== null ? parseBuild(rawBuild) : [],
  };
}
