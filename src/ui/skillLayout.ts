import { SKILL_STATS } from '../core/skills';
import type { HeroKind, SkillUse } from '../core/types';
import type { ButtonRect } from './optionsLayout';

/**
 * Where the local hero's skill sits in the HUD and how full it is drawn (specs/029-hero-skills
 * research.md R8, data-model.md "HUD part"): an indicator right of the health and experience bars
 * until the page has seen a touch, then a round button at the bottom right. Pure, unit-tested at
 * phone and desktop sizes.
 */

/** The part a page uses: the button once it has seen a touch. */
export type SkillPart = 'indicator' | 'button';

/** Side of the indicator's icon and its place, the same at every screen size. */
const INDICATOR = { x: 264, y: 20, size: 36 } as const;
/** Text size of the indicator's hint, and the box it is centred in under the icon. */
export const SKILL_HINT_SIZE = 12;
const HINT_BOX = { width: 48, height: 14, gap: 2 } as const;
/** Diameter of the button and its distance from the right and bottom edges. */
const BUTTON_SIZE = 72;
const BUTTON_MARGIN = 24;

/** The indicator: its icon and, under it, the box of its "Space" hint. */
export interface SkillIndicator {
  readonly icon: ButtonRect;
  readonly hint: ButtonRect;
}

export function skillIndicator(): SkillIndicator {
  const { x, y, size } = INDICATOR;
  return {
    icon: { x, y, width: size, height: size },
    hint: {
      x: x + (size - HINT_BOX.width) / 2,
      y: y + size + HINT_BOX.gap,
      width: HINT_BOX.width,
      height: HINT_BOX.height,
    },
  };
}

/** The square around the round button on a `width` × `height` screen. */
export function skillButton(width: number, height: number): ButtonRect {
  return {
    x: width - BUTTON_MARGIN - BUTTON_SIZE,
    y: height - BUTTON_MARGIN - BUTTON_SIZE,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
  };
}

/** Whether (x, y) is on the round `button`: inside its circle, not only its square. */
export function skillButtonHit(button: ButtonRect, x: number, y: number): boolean {
  const radius = button.width / 2;
  const dx = x - (button.x + radius);
  const dy = y - (button.y + radius);
  return dx * dx + dy * dy <= radius * radius;
}

/** How full the icon is drawn, 0 to 1: empty at a use, full when the recharge is over. */
export function skillFill(player: { readonly hero: HeroKind; readonly skill?: SkillUse }): number {
  if (player.skill === undefined) return 1;
  return 1 - player.skill.recharge / SKILL_STATS[player.hero].rechargeTicks;
}
