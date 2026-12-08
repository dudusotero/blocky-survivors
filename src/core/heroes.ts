import {
  BRICK_HALF,
  BRICK_MAX_HEALTH,
  BRICK_SPEED,
  DASH_HALF,
  DASH_MAX_HEALTH,
  DASH_PICKUP_BONUS,
  DASH_SPEED_BONUS,
  HERO_SPEED,
  ORBIT_COOLDOWN_FACTOR,
  ORBIT_HALF,
  ORBIT_MAX_HEALTH,
} from './balance';
import type { HeroKind, Player, WeaponKind } from './types';

/** Every hero kind in the order of the character select cards. */
export const HERO_KINDS: readonly HeroKind[] = Object.freeze(['dash', 'brick', 'orbit']);

export interface HeroStats {
  /** Collision half size of the hero's body. */
  readonly half: number;
  /** Speed in units per tick before Quick Step. */
  readonly speed: number;
  /** Health before Sturdy Frame. */
  readonly maxHealth: number;
  /** Extra pickup radius on top of `PICKUP_RADIUS`. */
  readonly pickupBonus: number;
  /** The one weapon the hero starts with. */
  readonly weapon: WeaponKind;
}

/** Constant stats of each hero (research.md R1): Brick is slowest, Dash fastest. */
export const HERO_STATS: Readonly<Record<HeroKind, HeroStats>> = Object.freeze({
  dash: {
    half: DASH_HALF,
    speed: HERO_SPEED + DASH_SPEED_BONUS,
    maxHealth: DASH_MAX_HEALTH,
    pickupBonus: DASH_PICKUP_BONUS,
    weapon: 'bolt',
  },
  brick: {
    half: BRICK_HALF,
    speed: BRICK_SPEED,
    maxHealth: BRICK_MAX_HEALTH,
    pickupBonus: 0,
    weapon: 'pulse',
  },
  orbit: {
    half: ORBIT_HALF,
    speed: HERO_SPEED,
    maxHealth: ORBIT_MAX_HEALTH,
    pickupBonus: 0,
    weapon: 'satellites',
  },
});

/** A weapon timer of `base` ticks for `p`'s hero: Orbit's passive shortens every timer. */
export function weaponTicks(p: Pick<Player, 'hero'>, base: number): number {
  return p.hero === 'orbit' ? Math.floor(base * ORBIT_COOLDOWN_FACTOR) : base;
}
