import {
  CHIP_CONTACT_DAMAGE,
  CHIP_HALF,
  CHIP_HEALTH,
  CHIP_SPEED,
  CUBE_CONTACT_DAMAGE,
  CUBE_HALF,
  CUBE_HEALTH,
  CUBE_SPEED,
  SLAB_CONTACT_DAMAGE,
  SLAB_HALF,
  SLAB_HEALTH,
  SLAB_SPEED,
} from './balance';
import type { EnemyKind } from './types';

/** Enemy kinds in their fixed order (schedule weights, debug counts). */
export const ENEMY_KINDS: readonly EnemyKind[] = Object.freeze(['cube', 'chip', 'slab']);

export interface EnemyStats {
  /** Collision half size; equal to half the manifest size of `enemy.<kind>`. */
  readonly half: number;
  /** Walking speed in units per tick. */
  readonly speed: number;
  /** Health at spawn. */
  readonly health: number;
  /** Health a hero loses per tick per touching enemy of this kind (before Brick's armor). */
  readonly contactDamage: number;
}

/** Each kind's numbers (research.md R1); every enemy rule reads its kind's row. */
export const ENEMY_STATS: Readonly<Record<EnemyKind, EnemyStats>> = Object.freeze({
  cube: Object.freeze({
    half: CUBE_HALF,
    speed: CUBE_SPEED,
    health: CUBE_HEALTH,
    contactDamage: CUBE_CONTACT_DAMAGE,
  }),
  chip: Object.freeze({
    half: CHIP_HALF,
    speed: CHIP_SPEED,
    health: CHIP_HEALTH,
    contactDamage: CHIP_CONTACT_DAMAGE,
  }),
  slab: Object.freeze({
    half: SLAB_HALF,
    speed: SLAB_SPEED,
    health: SLAB_HEALTH,
    contactDamage: SLAB_CONTACT_DAMAGE,
  }),
});
