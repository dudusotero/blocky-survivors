import {
  BOLT_HALF,
  BRICK_DAMAGE_TAKEN,
  BRICK_REGEN,
  GEM_XP,
  MAX_BOLTS_PER_SHOT,
  MAX_SATELLITES,
  ORBIT_TIMER_PERCENT,
  ORBIT_XP_MULTIPLIER,
  PICKUP_RADIUS,
  PULSE_MIN_TICKS,
  SATELLITE_RING_PAST_BODY,
  XP_BASE,
  XP_STEP,
} from './balance';
import { HERO_STATS } from './heroes';
import { PASSIVE_STATS, WEAPON_LEVELS } from './items';
import type { Build, HeroKind, ItemKind, PassiveKind, WeaponKind, WeaponSlot } from './types';

/**
 * Every number derived from a player's hero and build (specs/009-build-slots data-model.md,
 * research.md R3): a passive's own levels add, different sources multiply, and weapon timers are
 * computed in integer maths and floored once.
 */

/** What the stats read of a player. */
export interface Holder {
  readonly hero: HeroKind;
  readonly build: Build;
}

/** Experience needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return XP_BASE + XP_STEP * (level - 1);
}

export function heroHalf(p: { readonly hero: HeroKind }): number {
  return HERO_STATS[p.hero].half;
}

/** Level of `item` in `p`'s build, 0 when it is not there. */
export function itemLevel(p: Holder, item: ItemKind): number {
  for (const slot of p.build.weapons) if (slot.item === item) return slot.level;
  for (const slot of p.build.passives) if (slot.item === item) return slot.level;
  return 0;
}

/** `p`'s slot of `weapon`, if it holds it. */
export function weaponSlot(p: Holder, weapon: WeaponKind): WeaponSlot | undefined {
  return p.build.weapons.find((slot) => slot.item === weapon);
}

function passiveTotal(p: Holder, passive: PassiveKind): number {
  return itemLevel(p, passive) * PASSIVE_STATS[passive].step;
}

/** The hero's weapon timers in percent: Orbit's passive shortens every weapon it holds. */
function heroTimerPercent(p: Holder): number {
  return p.hero === 'orbit' ? ORBIT_TIMER_PERCENT : 100;
}

/** A weapon timer of `base` ticks for `p`, every factor applied in integers and floored once. */
export function weaponTicks(p: Holder, base: number): number {
  return Math.floor((base * heroTimerPercent(p)) / 100);
}

function boltRow(slot: Pick<WeaponSlot, 'level'>) {
  return WEAPON_LEVELS.bolt[slot.level - 1]!;
}

function pulseRow(slot: Pick<WeaponSlot, 'level'>) {
  return WEAPON_LEVELS.pulse[slot.level - 1]!;
}

function satellitesRow(slot: Pick<WeaponSlot, 'level'>) {
  return WEAPON_LEVELS.satellites[slot.level - 1]!;
}

/** Damage per Bolt of `p`; 0 without Bolt in the build. */
export function boltDamage(p: Holder): number {
  const slot = weaponSlot(p, 'bolt');
  return slot === undefined ? 0 : boltRow(slot).damage;
}

export function boltTicks(p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return weaponTicks(p, boltRow(slot).ticks);
}

export function boltsPerShot(_p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return Math.min(MAX_BOLTS_PER_SHOT, boltRow(slot).count);
}

/** Half side of a Bolt's hit square. */
export function boltHalf(_p: Holder): number {
  return BOLT_HALF;
}

export function pulseHalf(_p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return pulseRow(slot).half;
}

export function pulseDamage(_p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return pulseRow(slot).damage;
}

/** Ticks between pulses, never below `PULSE_MIN_TICKS`. */
export function pulseTicks(p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return Math.max(PULSE_MIN_TICKS, weaponTicks(p, pulseRow(slot).ticks));
}

export function satelliteCount(_p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return Math.min(MAX_SATELLITES, satellitesRow(slot).count);
}

export function satelliteDamage(_p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return satellitesRow(slot).damage;
}

/** Turn units the satellites advance per tick. */
export function satelliteSpeed(_p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return satellitesRow(slot).speed;
}

/** Ticks before the Satellites may hit the same enemy again. */
export function rehitTicks(p: Holder, slot: Pick<WeaponSlot, 'level'>): number {
  return weaponTicks(p, satellitesRow(slot).rehit);
}

/** Distance of the satellites from the holder's centre: 45 past its body half. */
export function satelliteRing(p: Holder): number {
  return SATELLITE_RING_PAST_BODY + heroHalf(p);
}

export function heroSpeed(p: Holder): number {
  return HERO_STATS[p.hero].speed + passiveTotal(p, 'quickStep');
}

export function maxHealth(p: Holder): number {
  return HERO_STATS[p.hero].maxHealth + passiveTotal(p, 'sturdyFrame');
}

export function pickupRadius(p: Holder): number {
  return PICKUP_RADIUS + HERO_STATS[p.hero].pickupBonus + passiveTotal(p, 'gemPull');
}

/** Share of contact damage `p` takes: Brick's armor. */
export function contactFactor(p: Holder): number {
  return p.hero === 'brick' ? BRICK_DAMAGE_TAKEN : 1;
}

/** Health `p` regains per tick: Brick's passive. */
export function regenPerTick(p: Holder): number {
  return p.hero === 'brick' ? BRICK_REGEN : 0;
}

/** Experience `p` gains per gem: Orbit's passive multiplies it by 1.5 (exact in binary). */
export function xpPerGem(p: Holder): number {
  return p.hero === 'orbit' ? GEM_XP * ORBIT_XP_MULTIPLIER : GEM_XP;
}
