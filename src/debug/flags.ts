import { WEAPON_SLOTS, PASSIVE_SLOTS } from '../core/balance';
import {
  baseWeapon,
  FUSED_KINDS,
  isSlotWeapon,
  PASSIVE_KINDS,
  topLevel,
  WEAPON_KINDS,
} from '../core/items';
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
  /**
   * `?boss=anvil`, honoured only with `?debug=1`: the first boss of every run is due at this tick
   * (specs/019-bosses-anvil/contracts/debug-api.md); undefined without it or for another value.
   */
  readonly firstBossDue: number | undefined;
  /**
   * `?room=<code>`, honoured without `?debug=1` (specs/021-online-coop/contracts/debug-api.md): a room
   * code to join at once (data-model.md `Room.code`, letters in any case); undefined without it or
   * for an invalid code.
   */
  readonly room: string | undefined;
  /**
   * `?down=<ids>`, honoured only with `?debug=1` (specs/022-coop-revive-four/contracts/debug-api.md):
   * player ids 0 to 3 whose hero starts down in a room's runs started by this page; duplicates
   * dropped. Empty without it.
   */
  readonly down: readonly number[];
}

/** Tick the first boss is due at with `?boss=anvil`: 0:10, its alarm from 0:05. */
export const TEST_BOSS_DUE = 600;

const MAX_SEED = 0xffffffff;
/** A room code: 4 letters from A to Z without I and O (specs/021-online-coop data-model.md `Room.code`). */
const ROOM_CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;
const ITEMS: readonly ItemKind[] = [...WEAPON_KINDS, ...FUSED_KINDS, ...PASSIVE_KINDS];

/**
 * Parses `item:level,...`. An entry with an unknown item, a level that is not a whole number from 1
 * to the item's top level (1 for a fused form), an item already named, or beyond `WEAPON_SLOTS`
 * weapons or `PASSIVE_SLOTS` passives is dropped. A fused form and its base weapon named together
 * count as one weapon (specs/018-fusions contracts/debug-api.md): the fused form replaces its base
 * wherever that is held.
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
    const weapon = isSlotWeapon(item);
    const pairNamed =
      weapon &&
      items.some(
        (given) => isSlotWeapon(given.item) && baseWeapon(given.item) === baseWeapon(item),
      );
    if (!pairNamed && (weapon ? weapons >= WEAPON_SLOTS : passives >= PASSIVE_SLOTS)) continue;
    if (!weapon) passives++;
    else if (!pairNamed) weapons++;
    items.push({ item, level });
  }
  return items;
}

/** Player ids 0 to 3 from `1,2`; anything else is dropped, and so are duplicates. */
function parseDown(raw: string): number[] {
  const ids: number[] = [];
  for (const entry of raw.split(',')) {
    if (!/^[0-3]$/.test(entry.trim())) continue;
    const id = Number(entry.trim());
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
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
  const rawRoom = params.get('room')?.toUpperCase() ?? '';
  return {
    debug,
    seed,
    invulnerable: debug && params.get('invulnerable') === '1',
    build: debug && rawBuild !== null ? parseBuild(rawBuild) : [],
    firstBossDue: debug && params.get('boss') === 'anvil' ? TEST_BOSS_DUE : undefined,
    room: ROOM_CODE.test(rawRoom) ? rawRoom : undefined,
    down: debug ? parseDown(params.get('down') ?? '') : [],
  };
}
