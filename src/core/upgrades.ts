import {
  BOLT_COOLDOWN,
  BOLT_DAMAGE,
  COOLDOWN_STEP,
  DAMAGE_STEP,
  MULTISHOT_STEP,
  PICKUP_RADIUS,
  PULSE_DAMAGE,
  PULSE_DAMAGE_STEP,
  PULSE_HALF,
  PULSE_INTERVAL,
  PULSE_PUSH,
  PULSE_SIZE_STEP,
  REACH_STEP,
  SATELLITE_COUNT,
  SATELLITE_COUNT_STEP,
  SATELLITE_REHIT,
  SATELLITE_RING,
  SATELLITE_SPEED,
  SATELLITE_SPEED_STEP,
  SPEED_STEP,
  UPGRADE_MAX_LEVEL,
  VITALITY_STEP,
  XP_BASE,
  XP_STEP,
} from './balance';
import { HERO_STATS, weaponTicks } from './heroes';
import { satelliteGap, satellitePositions } from './weapons';
import type { Player, UpgradeKind, UpgradeLevels, WeaponKind } from './types';

export { UPGRADE_MAX_LEVEL };

/** Every upgrade kind in its fixed order: the order of the offer pool and of `Player.upgrades`. */
export const UPGRADE_KINDS: readonly UpgradeKind[] = Object.freeze([
  'damage',
  'cooldown',
  'multishot',
  'speed',
  'vitality',
  'reach',
  'pulseSize',
  'pulseDamage',
  'satelliteCount',
  'satelliteSpeed',
]);

/** The weapon each upgrade improves, or null for a general upgrade any hero can take. */
export const UPGRADE_WEAPON: Readonly<Record<UpgradeKind, WeaponKind | null>> = Object.freeze({
  damage: 'bolt',
  cooldown: 'bolt',
  multishot: 'bolt',
  speed: null,
  vitality: null,
  reach: null,
  pulseSize: 'pulse',
  pulseDamage: 'pulse',
  satelliteCount: 'satellites',
  satelliteSpeed: 'satellites',
});

/** All upgrades at level 0, keys in `UPGRADE_KINDS` order so the state hash is stable. */
export function noUpgrades(): UpgradeLevels {
  return {
    damage: 0,
    cooldown: 0,
    multishot: 0,
    speed: 0,
    vitality: 0,
    reach: 0,
    pulseSize: 0,
    pulseDamage: 0,
    satelliteCount: 0,
    satelliteSpeed: 0,
  };
}

/** Experience needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return XP_BASE + XP_STEP * (level - 1);
}

type Upgraded = Pick<Player, 'hero' | 'upgrades'>;

/**
 * The kinds `p` can be offered: below max level, and general or for the hero's own weapon, in
 * `UPGRADE_KINDS` order (for Dash the same six kinds in the same order as before the split).
 */
export function upgradePool(p: Upgraded): UpgradeKind[] {
  const weapon = HERO_STATS[p.hero].weapon;
  return UPGRADE_KINDS.filter((kind) => {
    const owner = UPGRADE_WEAPON[kind];
    return p.upgrades[kind] < UPGRADE_MAX_LEVEL && (owner === null || owner === weapon);
  });
}

export function heroHalf(p: Pick<Player, 'hero'>): number {
  return HERO_STATS[p.hero].half;
}

export function heroSpeed(p: Upgraded): number {
  return HERO_STATS[p.hero].speed + SPEED_STEP * p.upgrades.speed;
}

export function maxHealth(p: Upgraded): number {
  return HERO_STATS[p.hero].maxHealth + VITALITY_STEP * p.upgrades.vitality;
}

export function pickupRadius(p: Upgraded): number {
  return PICKUP_RADIUS + HERO_STATS[p.hero].pickupBonus + REACH_STEP * p.upgrades.reach;
}

export function boltDamage(p: Upgraded): number {
  return BOLT_DAMAGE + DAMAGE_STEP * p.upgrades.damage;
}

export function boltCooldown(p: Upgraded): number {
  return weaponTicks(p, BOLT_COOLDOWN - COOLDOWN_STEP * p.upgrades.cooldown);
}

export function boltsPerShot(p: Upgraded): number {
  return 1 + MULTISHOT_STEP * p.upgrades.multishot;
}

export function pulseHalf(p: Upgraded): number {
  return PULSE_HALF + PULSE_SIZE_STEP * p.upgrades.pulseSize;
}

export function pulseDamage(p: Upgraded): number {
  return PULSE_DAMAGE + PULSE_DAMAGE_STEP * p.upgrades.pulseDamage;
}

export function satelliteCount(p: Upgraded): number {
  return SATELLITE_COUNT + SATELLITE_COUNT_STEP * p.upgrades.satelliteCount;
}

/** Turn units the satellites advance per tick. */
export function satelliteSpeed(p: Upgraded): number {
  return SATELLITE_SPEED + SATELLITE_SPEED_STEP * p.upgrades.satelliteSpeed;
}

/** Ticks before the Satellites may hit the same enemy again (Orbit: 24). */
export function rehitInterval(p: Upgraded): number {
  return weaponTicks(p, SATELLITE_REHIT);
}

/**
 * A summary of `p`'s weapon for the debug snapshot (specs/008-balance-lab/contracts/debug-api.md),
 * computed here so the view never derives these numbers itself.
 */
export type WeaponSummary =
  | { readonly kind: 'bolt'; readonly cooldown: number }
  | {
      readonly kind: 'pulse';
      readonly half: number;
      readonly interval: number;
      readonly damage: number;
      readonly push: number;
      readonly nextPulse: number;
    }
  | {
      readonly kind: 'satellites';
      readonly count: number;
      readonly ring: number;
      readonly gap: number;
      readonly satellites: readonly { readonly x: number; readonly y: number }[];
    };

export function weaponSummary(p: Player): WeaponSummary {
  const weapon = HERO_STATS[p.hero].weapon;
  if (weapon === 'bolt') return { kind: 'bolt', cooldown: p.cooldown };
  if (weapon === 'pulse') {
    return {
      kind: 'pulse',
      half: pulseHalf(p),
      interval: PULSE_INTERVAL,
      damage: pulseDamage(p),
      push: PULSE_PUSH,
      nextPulse: p.cooldown,
    };
  }
  return {
    kind: 'satellites',
    count: satelliteCount(p),
    ring: SATELLITE_RING,
    gap: satelliteGap(p),
    satellites: Object.freeze(satellitePositions(p).map((s) => Object.freeze(s))),
  };
}
