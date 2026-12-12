import {
  BULWARK_RECHARGE_TICKS,
  BULWARK_TICKS,
  OVERCLOCK_RECHARGE_TICKS,
  OVERCLOCK_TICKS,
  ZIP_RECHARGE_TICKS,
} from './balance';
import type { HeroKind, SkillKind, SkillUse } from './types';

/**
 * The heroes' skills as constants and what the other rules ask about them (specs/029-hero-skills
 * research.md R1); a leaf module, so any core module can read it. `skillStep.ts` changes the state.
 */

export interface SkillStats {
  readonly name: SkillKind;
  /** Ticks the effect runs, the one of the use included; 0 for an effect of that tick only. */
  readonly effectTicks: number;
  /** Ticks from a use to the next one. */
  readonly rechargeTicks: number;
}

export const SKILL_STATS: Readonly<Record<HeroKind, SkillStats>> = Object.freeze({
  dash: { name: 'zip', effectTicks: 0, rechargeTicks: ZIP_RECHARGE_TICKS },
  brick: { name: 'bulwark', effectTicks: BULWARK_TICKS, rechargeTicks: BULWARK_RECHARGE_TICKS },
  orbit: {
    name: 'overclock',
    effectTicks: OVERCLOCK_TICKS,
    rechargeTicks: OVERCLOCK_RECHARGE_TICKS,
  },
});

/** What the predicates read of a player. */
interface SkillHolder {
  readonly hero: HeroKind;
  readonly skill?: SkillUse;
}

function effectOn(p: SkillHolder, name: SkillKind): boolean {
  return p.skill !== undefined && p.skill.effect > 0 && SKILL_STATS[p.hero].name === name;
}

/** Whether `p` is a Brick under Bulwark: it loses no health and pushes what touches it. */
export function bulwarkOn(p: SkillHolder): boolean {
  return effectOn(p, 'bulwark');
}

/** Whether `p` is an Orbit under Overclock: its weapons' intervals are halved. */
export function overclockOn(p: SkillHolder): boolean {
  return effectOn(p, 'overclock');
}
