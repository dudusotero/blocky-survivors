import type { ButtonRect } from './optionsLayout';

/** Distance of the HUD from the screen edges. */
export const HUD_MARGIN = 16;
/** Side of the pause button: thumb-sized. */
export const THUMB = 56;
export const HEALTH_BAR_HEIGHT = 16;
const HEALTH_BAR_MAX_WIDTH = 240;
export const XP_BAR_HEIGHT = 14;
/** Font sizes of the numbers drawn over the health and experience bars (specs/026-hud-bar-numbers). */
export const HEALTH_TEXT_SIZE = 14;
export const XP_TEXT_SIZE = 12;
const BAR_GAP = 4;
/** Room the level label ("Lv 12", 16 px bold) and the run timer ("12:34", 20 px bold) take. */
const LEVEL_LABEL_SIZE = { width: 60, height: 20 } as const;
const TIMER_SIZE = { width: 64, height: 24 } as const;
/** Gap between the pause button and the run timer under it. */
const TIMER_GAP = 8;

/**
 * Build slots (specs/009-build-slots research.md R11, specs/013-pixel-art research.md R9): 32 px
 * pixel-art icons, the level in 12 px under each, 40 px across (a gap of 8 between icons), 52 px
 * down.
 */
export const SLOT_ICON = 32;
export const SLOT_LABEL_SIZE = 12;
const SLOT_PITCH_X = 40;
const SLOT_PITCH_Y = 52;
const SLOT_LABEL_GAP = 2;
const SLOT_LABEL_HEIGHT = 14;
const SLOTS_GAP = 4;
/** Slots per row: weapon slots on the first row, passive slots on the second. */
export const SLOTS_PER_ROW = 6;

/** Bottom of the level label (y 78 at every size): the pause screen's side-by-side label sits under it. */
export const LEVEL_BOTTOM =
  HUD_MARGIN +
  BAR_GAP +
  HEALTH_BAR_HEIGHT +
  BAR_GAP +
  XP_BAR_HEIGHT +
  BAR_GAP +
  LEVEL_LABEL_SIZE.height;
/** Bottom of the build slots' second row (y 182 at every size): the boss name and bar sit under it. */
export const SLOTS_BOTTOM =
  LEVEL_BOTTOM + SLOTS_GAP + SLOT_PITCH_Y + SLOT_ICON + SLOT_LABEL_GAP + SLOT_LABEL_HEIGHT;

/** One build slot: the icon square and, under it, the box its level ("3" or "MAX") is centred in. */
export interface SlotRect {
  readonly icon: ButtonRect;
  readonly label: ButtonRect;
}

/** Where the HUD's parts sit on a `width` × `height` screen (the run timer is right-aligned at its right edge). */
export interface HudLayout {
  readonly health: ButtonRect;
  readonly xp: ButtonRect;
  readonly level: ButtonRect;
  readonly timer: ButtonRect;
  readonly pause: ButtonRect;
  /** 12 slots: weapon slots 1–6, then passive slots 1–6. */
  readonly slots: readonly SlotRect[];
}

/**
 * Health bar, experience bar and level top left with the build slots under them; pause button top
 * right, the only touch control of a running screen (a touch anywhere else steers), with the run
 * timer under it (research.md R4, R11).
 */
export function hudLayout(width: number, height: number): HudLayout {
  const barWidth = Math.min(HEALTH_BAR_MAX_WIDTH, width - 3 * HUD_MARGIN - THUMB);
  const barY = HUD_MARGIN + BAR_GAP;
  const xpY = barY + HEALTH_BAR_HEIGHT + BAR_GAP;
  const levelY = xpY + XP_BAR_HEIGHT + BAR_GAP;
  return {
    health: { x: HUD_MARGIN, y: barY, width: barWidth, height: HEALTH_BAR_HEIGHT },
    xp: { x: HUD_MARGIN, y: xpY, width: barWidth, height: XP_BAR_HEIGHT },
    level: { x: HUD_MARGIN, y: levelY, ...LEVEL_LABEL_SIZE },
    timer: {
      x: width - HUD_MARGIN - TIMER_SIZE.width,
      y: HUD_MARGIN + THUMB + TIMER_GAP,
      ...TIMER_SIZE,
    },
    pause: { x: width - HUD_MARGIN - THUMB, y: HUD_MARGIN, width: THUMB, height: THUMB },
    slots: buildSlots(width, height, levelY + LEVEL_LABEL_SIZE.height),
  };
}

/**
 * The 12 build slots, two rows of six starting `SLOTS_GAP` under `top` (the bottom of the level
 * label): weapons on the first row, passives on the second. They take the same place at every
 * screen size, x 16 to 256 and y 82 to 182, left of the timer.
 */
export function buildSlots(_width: number, _height: number, top: number): SlotRect[] {
  const slots: SlotRect[] = [];
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < SLOTS_PER_ROW; column++) {
      const x = HUD_MARGIN + column * SLOT_PITCH_X;
      const y = top + SLOTS_GAP + row * SLOT_PITCH_Y;
      slots.push({
        icon: { x, y, width: SLOT_ICON, height: SLOT_ICON },
        label: {
          x: x + SLOT_ICON / 2 - SLOT_PITCH_X / 2,
          y: y + SLOT_ICON + SLOT_LABEL_GAP,
          width: SLOT_PITCH_X,
          height: SLOT_LABEL_HEIGHT,
        },
      });
    }
  }
  return slots;
}

/** Room the co-op line's background takes on each side of its text. */
export const COOP_LINE_PADDING = 12;
/** Narrowest wrap that still breaks the longest co-op line (20 px bold) into two lines only. */
const COOP_LINE_MIN_WRAP = 240;

/**
 * Wrap width of the co-op line, which is centred at 0.3 of the height. On a short landscape screen
 * that is beside the build slots, so the line wraps to stay right of them, and as far from the
 * right edge, clear of the timer (specs/033-open-rooms T035). Where that leaves too little width
 * (640×280) the line takes the screen's width, as everywhere else.
 */
export function coopLineWrapWidth(width: number, height: number): number {
  const full = Math.max(1, width - 2 * HUD_MARGIN);
  if (height * 0.3 > SLOTS_BOTTOM + HUD_MARGIN) return full;
  const slotsRight = HUD_MARGIN + SLOTS_PER_ROW * SLOT_PITCH_X;
  const beside = width - 2 * (slotsRight + HUD_MARGIN / 2 + COOP_LINE_PADDING);
  return beside >= COOP_LINE_MIN_WRAP ? Math.min(full, beside) : full;
}

/** What is on screen over the field, as far as the build slots care. */
export interface SlotsContext {
  /** The run is over: the results screen shows. */
  readonly over: boolean;
  /** The pause screen shows (it lists the build itself). */
  readonly pauseScreen: boolean;
  /** The give-up confirmation shows (it may use the left half). */
  readonly confirm: boolean;
  /** A level-up offer shows (its cards name each item's level). */
  readonly offer: boolean;
  /** The co-op chat list is open in a run (specs/027-coop-quick-chat FR-006). */
  readonly chatOpen: boolean;
}

/**
 * Whether the HUD build slots show: only during play, never under the results, the pause screen,
 * the confirmation or an offer, whose cards would cross them on a short landscape screen
 * (specs/013-pixel-art research.md R9), nor while the co-op chat list is open (spec 027).
 */
export function slotsShown(context: SlotsContext): boolean {
  return (
    !context.over && !context.pauseScreen && !context.confirm && !context.offer && !context.chatOpen
  );
}
