import type { ButtonRect } from './optionsLayout';

/** Distance of the HUD from the screen edges. */
export const HUD_MARGIN = 16;
/** Side of the pause button: thumb-sized. */
export const THUMB = 56;
export const HEALTH_BAR_HEIGHT = 12;
const HEALTH_BAR_MAX_WIDTH = 240;
export const XP_BAR_HEIGHT = 8;
const BAR_GAP = 4;
/** Room the level label ("Lv 12", 16 px bold) and the run timer ("12:34", 20 px bold) take. */
const LEVEL_LABEL_SIZE = { width: 60, height: 20 } as const;
const TIMER_SIZE = { width: 64, height: 24 } as const;
/** Gap between the pause button and the run timer under it. */
const TIMER_GAP = 8;

/** Build slots (research.md R11): 24 px icons, the level in 12 px under each, 32 px across (two "MAX" side by side stay apart), 42 px down. */
export const SLOT_ICON = 24;
export const SLOT_LABEL_SIZE = 12;
const SLOT_PITCH_X = 32;
const SLOT_PITCH_Y = 42;
const SLOT_LABEL_GAP = 2;
const SLOT_LABEL_HEIGHT = 14;
const SLOTS_GAP = 4;
/** Slots per row: weapon slots on the first row, passive slots on the second. */
export const SLOTS_PER_ROW = 6;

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
 * right, out of the joystick's half, with the run timer under it (research.md R4, R11).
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
 * screen size, x 16 to 200, far left of the timer.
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
