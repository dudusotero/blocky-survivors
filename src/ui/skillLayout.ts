import { SKILL_STATS } from '../core/skills';
import type { HeroKind, SkillUse } from '../core/types';
import type { ButtonRect } from './optionsLayout';
import { TEXT } from './text';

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

/** What the part the page uses covers on a `width` × `height` screen, for what keeps clear of it. */
export function skillRects(part: SkillPart, width: number, height: number): ButtonRect[] {
  if (part === 'button') return [skillButton(width, height)];
  const { icon, hint } = skillIndicator();
  return [icon, hint];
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

/** The part on screen as the test mode reports it (contracts/debug-api.md `skillHud`). */
export interface SkillHud {
  readonly kind: SkillPart;
  /** The indicator's icon or the square around the whole button, in CSS px. */
  readonly rect: ButtonRect;
  /** 0 to 1 as drawn; 1 when the skill is ready. */
  readonly fill: number;
  /** The indicator's hint; null for the button. */
  readonly hint: typeof TEXT.skillKey | null;
}

export function skillHud(
  kind: SkillPart,
  player: { readonly hero: HeroKind; readonly skill?: SkillUse },
  width: number,
  height: number,
): SkillHud {
  const button = kind === 'button';
  return {
    kind,
    rect: button ? skillButton(width, height) : skillIndicator().icon,
    fill: skillFill(player),
    hint: button ? null : TEXT.skillKey,
  };
}

type Point = readonly [number, number];

/**
 * The part of an icon's `polygons` (y down) that is filled at `fill`, 0 to 1 of the icon's own height
 * from its lowest point up: each polygon cut along that line, and those wholly above it left out.
 */
export function filledPolygons(polygons: readonly (readonly Point[])[], fill: number): Point[][] {
  const ys = polygons.flatMap((polygon) => polygon.map(([, y]) => y));
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  if (fill <= 0) return [];
  const line = fill >= 1 ? top : bottom - fill * (bottom - top);
  const cut = polygons.map((polygon) => {
    const kept: Point[] = [];
    polygon.forEach((to, i) => {
      const from = polygon[(i + polygon.length - 1) % polygon.length]!;
      if (from[1] >= line !== to[1] >= line) {
        const share = (line - from[1]) / (to[1] - from[1]);
        kept.push([from[0] + (to[0] - from[0]) * share, line]);
      }
      if (to[1] >= line) kept.push(to);
    });
    return kept;
  });
  return cut.filter((polygon) => polygon.length >= 3);
}
