import { baseWeapon, isSlotWeapon, WEAPON_TOP_LEVEL } from './items';
import { newWeaponSlot, startWeapon } from './offers';
import type { Holder } from './stats';
import type { Build, FusedKind, ItemKind, PassiveKind, WeaponKind } from './types';

/**
 * Weapon fusions (specs/018-fusions research.md R3, R5): every weapon has a partner passive; a
 * weapon at its top level with its partner in the build can fuse into its fused form.
 */

/** One fusion: a base weapon, its partner passive and the fused form they make. */
export interface Fusion {
  readonly weapon: WeaponKind;
  readonly partner: PassiveKind;
  readonly fused: FusedKind;
}

/** Each weapon's partner passive (spec "Fusion table"); Fast Learner is no partner. */
export const PARTNERS: Readonly<Record<WeaponKind, PassiveKind>> = Object.freeze({
  bolt: 'tightSpring',
  pulse: 'thickPlating',
  satellites: 'gemPull',
  hopwire: 'selfRepair',
  stamper: 'sturdyFrame',
  skimmer: 'wideGrid',
  swath: 'hardEdge',
  emberstep: 'quickStep',
  tagalong: 'spareParts',
});

/** The fusion partner of a weapon or fused form (through its base weapon); null for a passive. */
export function partnerOf(item: ItemKind): PassiveKind | null {
  return isSlotWeapon(item) ? PARTNERS[baseWeapon(item)] : null;
}

/**
 * The fusions a card may offer, in `WEAPON_KINDS` order. It grows as each fused form's behaviour is
 * built (research.md R3), so no card ever offers a fused form whose behaviour is missing.
 */
export const FUSIONS: readonly Fusion[] = Object.freeze([
  Object.freeze({ weapon: 'bolt', partner: 'tightSpring', fused: 'rivetstorm' }),
  Object.freeze({ weapon: 'pulse', partner: 'thickPlating', fused: 'plateshock' }),
  Object.freeze({ weapon: 'satellites', partner: 'gemPull', fused: 'lodestar' }),
  Object.freeze({ weapon: 'hopwire', partner: 'selfRepair', fused: 'forkwire' }),
  Object.freeze({ weapon: 'stamper', partner: 'sturdyFrame', fused: 'quakeblock' }),
  Object.freeze({ weapon: 'skimmer', partner: 'wideGrid', fused: 'scatterskim' }),
  Object.freeze({ weapon: 'swath', partner: 'hardEdge', fused: 'crosscut' }),
  Object.freeze({ weapon: 'emberstep', partner: 'quickStep', fused: 'cinderpath' }),
  Object.freeze({ weapon: 'tagalong', partner: 'spareParts', fused: 'entourage' }),
] satisfies Fusion[]);

/**
 * The fusions `build` is ready for, in weapon slot order: each weapon slot holding a base weapon at
 * `WEAPON_TOP_LEVEL` with a row in `FUSIONS` whose partner is in the build at any level. Pure: it
 * reads only the build, so any offer (a level-up, a later chest) can ask it per player.
 */
export function readyFusions(build: Build): Fusion[] {
  const ready: Fusion[] = [];
  for (const slot of build.weapons) {
    if (slot.level < WEAPON_TOP_LEVEL || baseWeapon(slot.item) !== slot.item) continue;
    const fusion = FUSIONS.find((row) => row.weapon === slot.item);
    if (fusion === undefined) continue;
    if (build.passives.some((passive) => passive.item === fusion.partner)) ready.push(fusion);
  }
  return ready;
}

/**
 * Puts `fused` into `holder`'s build in place of its base weapon, at the same slot index, at level 1
 * and started as a weapon just taken (research.md R5); every other slot stays. False when the base
 * weapon is not held.
 */
export function fuse(holder: Holder, fused: FusedKind): boolean {
  const base = baseWeapon(fused);
  const index = holder.build.weapons.findIndex((slot) => slot.item === base);
  if (index === -1) return false;
  const slot = newWeaponSlot(fused, 1);
  holder.build.weapons[index] = slot;
  startWeapon(holder, slot);
  return true;
}
