import {
  BOLT_COOLDOWN,
  BOLT_DAMAGE,
  COOLDOWN_STEP,
  DAMAGE_STEP,
  HERO_MAX_HEALTH,
  HERO_SPEED,
  MULTISHOT_STEP,
  PICKUP_RADIUS,
  REACH_STEP,
  SPEED_STEP,
  UPGRADE_MAX_LEVEL,
  VITALITY_STEP,
  XP_BASE,
  XP_STEP,
} from './balance';
import type { Player, UpgradeKind, UpgradeLevels } from './types';

export { UPGRADE_MAX_LEVEL };

/** Every upgrade kind in its fixed order: the order of the offer pool and of `Player.upgrades`. */
export const UPGRADE_KINDS: readonly UpgradeKind[] = Object.freeze([
  'damage',
  'cooldown',
  'multishot',
  'speed',
  'vitality',
  'reach',
]);

/** All upgrades at level 0, keys in `UPGRADE_KINDS` order so the state hash is stable. */
export function noUpgrades(): UpgradeLevels {
  return { damage: 0, cooldown: 0, multishot: 0, speed: 0, vitality: 0, reach: 0 };
}

/** Experience needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return XP_BASE + XP_STEP * (level - 1);
}

type Upgraded = Pick<Player, 'upgrades'>;

export function boltDamage(p: Upgraded): number {
  return BOLT_DAMAGE + DAMAGE_STEP * p.upgrades.damage;
}

export function boltCooldown(p: Upgraded): number {
  return BOLT_COOLDOWN - COOLDOWN_STEP * p.upgrades.cooldown;
}

export function boltsPerShot(p: Upgraded): number {
  return 1 + MULTISHOT_STEP * p.upgrades.multishot;
}

export function heroSpeed(p: Upgraded): number {
  return HERO_SPEED + SPEED_STEP * p.upgrades.speed;
}

export function maxHealth(p: Upgraded): number {
  return HERO_MAX_HEALTH + VITALITY_STEP * p.upgrades.vitality;
}

export function pickupRadius(p: Upgraded): number {
  return PICKUP_RADIUS + REACH_STEP * p.upgrades.reach;
}
