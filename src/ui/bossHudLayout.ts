import type { BossSide } from '../core/types';
import { HUD_MARGIN, type HudLayout, hudLayout, SLOTS_BOTTOM } from './hudLayout';
import { type ChatItemRect, runChatButton } from './chatLayout';
import type { ButtonRect } from './optionsLayout';
import { skillButton, skillIndicator, type SkillPart } from './skillLayout';

/**
 * Where the boss HUD sits on a `width` × `height` screen (specs/019-bosses-anvil research.md R13):
 * the boss health bar with its name, the alarm banner, the danger-red band along the warned edge
 * and the arrow toward a boss out of view. Pure, unit-tested at phone and desktop sizes.
 */

/** Height of the boss's name (12 px bold) and of its health bar under it. */
export const BOSS_NAME_HEIGHT = 14;
export const BOSS_BAR_HEIGHT = 10;
/** Widest the boss health bar gets. */
const BOSS_BAR_MAX_WIDTH = 360;
/** Narrowest free band at the top that takes the bar; narrower screens put it under the slots. */
const TOP_BAND_MIN = 200;
/** Right edge of the build slots (x 16 to 256 at every size, `buildSlots`). */
const SLOTS_RIGHT = 256;
/** Gap kept between the bar and the HUD around it. */
const GAP = 16;
/** Name and bar rows: at the top, or under the slots. */
const TOP_ROWS = { name: 20, bar: 36 } as const;
const UNDER_ROWS = {
  name: SLOTS_BOTTOM + 8,
  bar: SLOTS_BOTTOM + 8 + BOSS_NAME_HEIGHT + 2,
} as const;
/** Thickness of the danger-red band along the warned edge. */
export const EDGE_BAND = 12;
/** Inset of the arrow from the screen edge, and its half size kept clear of the HUD. */
export const ARROW_INSET = 24;
const ARROW_HALF = 14;
/** Step of the move inward along the line for a clear place. */
const ARROW_STEP = 4;

export interface BossHudLayout {
  /** The boss's name, centred over its bar. */
  readonly name: ButtonRect;
  /** The boss health bar's full rectangle; the fill takes `health / maxHealth` of its width. */
  readonly bar: ButtonRect;
  /** Centre of the alarm banner's text. */
  readonly banner: { readonly x: number; readonly y: number };
  /** The HUD parts the arrow stays clear of. */
  readonly avoid: readonly ButtonRect[];
}

/**
 * The boss bar and name, the banner's centre and the rectangles the arrow avoids; in a co-op run
 * (`coop`) the arrow also keeps clear of the chat button and of the open list's items, `chatItems`
 * (specs/027-coop-quick-chat research.md R7). `skill` is the hero skill's part the page uses, hidden
 * at the moment or not, so the bar does not jump on a pause: the arrow keeps clear of it, and where
 * the bar would come within `GAP` of the indicator, the free band at the top starts past it
 * (specs/029-hero-skills research.md R8).
 */
export function bossHudLayout(
  width: number,
  height: number,
  coop = false,
  chatItems: readonly ChatItemRect[] = [],
  skill: SkillPart | null = null,
): BossHudLayout {
  const hud = hudLayout(width, height);
  const bandRight = hud.pause.x - GAP;
  const indicator = skillIndicator();
  const indicatorRight = indicator.icon.x + indicator.icon.width;
  let top = topBar(SLOTS_RIGHT + GAP, bandRight);
  if (skill === 'indicator' && top !== null && top.x < indicatorRight + GAP) {
    top = topBar(indicatorRight + GAP, bandRight);
  }
  let barX: number;
  let barWidth: number;
  let rows: { readonly name: number; readonly bar: number };
  if (top !== null) {
    barWidth = top.width;
    barX = top.x;
    rows = TOP_ROWS;
  } else {
    const room = width - 2 * HUD_MARGIN;
    barWidth = Math.min(BOSS_BAR_MAX_WIDTH, room);
    barX = HUD_MARGIN + Math.floor((room - barWidth) / 2);
    rows = UNDER_ROWS;
  }
  const name = { x: barX, y: rows.name, width: barWidth, height: BOSS_NAME_HEIGHT };
  const bar = { x: barX, y: rows.bar, width: barWidth, height: BOSS_BAR_HEIGHT };
  return {
    name,
    bar,
    banner: { x: width / 2, y: Math.round(height * 0.3) },
    avoid: [
      ...hudParts(hud),
      name,
      bar,
      ...(coop ? [runChatButton(width, height)] : []),
      ...chatItems.map((item) => item.rect),
      ...(skill === 'indicator' ? [indicator.icon, indicator.hint] : []),
      ...(skill === 'button' ? [skillButton(width, height)] : []),
    ],
  };
}

/** The bar centred in the free band from `left` to `right`, or null when the band is too narrow. */
function topBar(left: number, right: number): { x: number; width: number } | null {
  const band = right - left;
  if (band < TOP_BAND_MIN) return null;
  const width = Math.min(BOSS_BAR_MAX_WIDTH, band);
  return { x: left + Math.floor((band - width) / 2), width };
}

/** The HUD of spec 009 FR-006: health, experience, level, the 12 slots, timer and pause button. */
export function hudParts(hud: HudLayout): ButtonRect[] {
  return [
    hud.health,
    hud.xp,
    hud.level,
    hud.timer,
    hud.pause,
    ...hud.slots.flatMap((slot) => [slot.icon, slot.label]),
  ];
}

/** The danger-red band along the `side` edge of the screen during the alarm. */
export function edgeBand(side: BossSide, width: number, height: number): ButtonRect {
  switch (side) {
    case 'top':
      return { x: 0, y: 0, width, height: EDGE_BAND };
    case 'bottom':
      return { x: 0, y: height - EDGE_BAND, width, height: EDGE_BAND };
    case 'left':
      return { x: 0, y: 0, width: EDGE_BAND, height };
    case 'right':
      return { x: width - EDGE_BAND, y: 0, width: EDGE_BAND, height };
  }
}

/** The arrow toward a boss out of view: its centre and the unit direction it points along. */
export interface BossArrow {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
}

function contains(r: ButtonRect, x: number, y: number, pad: number): boolean {
  return x > r.x - pad && x < r.x + r.width + pad && y > r.y - pad && y < r.y + r.height + pad;
}

/**
 * The arrow toward a boss whose centre is at (`bx`, `by`) in screen pixels, or null while that
 * centre is inside the screen: on the line from the screen centre to the boss, `ARROW_INSET` inside
 * the edge, or moved in along that line until clear of every rectangle of `avoid` (so never over
 * the pause button or the HUD), pointing along it.
 */
export function bossArrow(
  bx: number,
  by: number,
  width: number,
  height: number,
  avoid: readonly ButtonRect[],
): BossArrow | null {
  if (bx >= 0 && bx <= width && by >= 0 && by <= height) return null;
  const cx = width / 2;
  const cy = height / 2;
  const vx = bx - cx;
  const vy = by - cy;
  const length = Math.hypot(vx, vy);
  const dx = vx / length;
  const dy = vy / length;
  const halfW = cx - ARROW_INSET;
  const halfH = cy - ARROW_INSET;
  const scale = Math.min(
    dx === 0 ? Infinity : halfW / Math.abs(dx),
    dy === 0 ? Infinity : halfH / Math.abs(dy),
  );
  let x = cx + dx * scale;
  let y = cy + dy * scale;
  const blocked = (px: number, py: number) => avoid.some((r) => contains(r, px, py, ARROW_HALF));
  // Blocked by the HUD: moved in along the same line, toward the screen centre, until clear.
  for (let back = scale; back > 0 && blocked(x, y); back -= ARROW_STEP) {
    x = cx + dx * back;
    y = cy + dy * back;
  }
  return { x, y, dx, dy };
}

/** The arrow's half size, kept clear of the HUD. */
export const BOSS_ARROW_HALF = ARROW_HALF;
