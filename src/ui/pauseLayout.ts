import { HUD_MARGIN, THUMB } from './hudLayout';
import { MENU_BUTTON_HEIGHT, pauseButtons, type ButtonRect } from './optionsLayout';

/** The Paused label (32 px bold) is drawn centred on its point; this is the room it takes. */
export const PAUSE_LABEL_SIZE = { width: 120, height: 40 } as const;
/** Gap from the label's centre to the top of the hint. */
const HINT_OFFSET = 28;
/** Gap between the buttons and the list, and between the list's two columns. */
const LIST_GAP = 16;
const BUTTON_GAP = 16;
/** Bottom of the run timer under the pause button (`hudLayout`). */
const TIMER_BOTTOM = HUD_MARGIN + THUMB + 8 + 24;
/** Bottom of the level label top left (`hudLayout`). */
const LEVEL_BOTTOM = 68;

/**
 * List text sizes, largest first: font size, row pitch and the column width that holds the longest
 * row, "Thick Plating  MAX", in the game's bold system font.
 */
const LIST_SIZES = [
  { fontSize: 16, rowHeight: 20, columnWidth: 170 },
  { fontSize: 14, rowHeight: 18, columnWidth: 144 },
] as const;

/** Which of research.md R12's arrangements the pause screen uses. */
export type PauseArrangement = 'oneColumn' | 'twoColumns' | 'sideBySide';

export interface PauseLayout {
  readonly arrangement: PauseArrangement;
  /** Centre of the Paused label. */
  readonly label: { readonly x: number; readonly y: number };
  /** Top centre of the hint and the width it wraps to. */
  readonly hint: { readonly x: number; readonly y: number; readonly wrapWidth: number };
  readonly buttons: { readonly options: ButtonRect; readonly mute: ButtonRect };
  readonly fontSize: number;
  /** One box per list row, weapons first then passives, in the order given; text starts top left. */
  readonly rows: readonly ButtonRect[];
}

/**
 * The paused screen (research.md R12): the Paused label, the hint, the Options and Mute buttons and
 * the build list ("Name  Lv n" or "Name  MAX"), in the first arrangement that fits: one column
 * under the buttons; two columns under them, weapons left and passives right; or side by side,
 * label, hint and buttons in the left half and the two columns in the right half under the run
 * timer (short landscape). `hintHeight(wrapWidth)` is the hint's height when wrapped to that width.
 */
export function pauseLayout(
  width: number,
  height: number,
  hintHeight: (wrapWidth: number) => number,
  weapons: number,
  passives: number,
): PauseLayout {
  const bottom = height - HUD_MARGIN;
  const labelY = Math.max(HUD_MARGIN + THUMB + 32, height * 0.25);
  const hintY = labelY + HINT_OFFSET;
  const wrapWidth = Math.max(1, width - 2 * HUD_MARGIN);
  const buttons = pauseButtons(width, height, hintY + hintHeight(wrapWidth));
  const listTop = buttons.mute.y + buttons.mute.height + LIST_GAP;
  const centred = {
    label: { x: width / 2, y: labelY },
    hint: { x: width / 2, y: hintY, wrapWidth },
    buttons,
  };

  for (const size of LIST_SIZES) {
    const oneColumn = (weapons + passives) * size.rowHeight;
    if (size.columnWidth <= wrapWidth && listTop + oneColumn <= bottom) {
      const x = Math.round((width - size.columnWidth) / 2);
      return {
        arrangement: 'oneColumn',
        ...centred,
        fontSize: size.fontSize,
        rows: column(x, listTop, size, weapons + passives),
      };
    }
    const twoColumns = Math.max(weapons, passives) * size.rowHeight;
    const pairWidth = 2 * size.columnWidth + LIST_GAP;
    if (pairWidth <= wrapWidth && listTop + twoColumns <= bottom) {
      const x = Math.round((width - pairWidth) / 2);
      return {
        arrangement: 'twoColumns',
        ...centred,
        fontSize: size.fontSize,
        rows: pair(x, listTop, size, weapons, passives),
      };
    }
  }

  // Side by side: the left half under the level label holds the label, the hint and the buttons
  // next to each other; the right half under the run timer holds the two list columns.
  const half = Math.floor(width / 2);
  const leftWidth = half - 2 * HUD_MARGIN;
  const sideLabelY = LEVEL_BOTTOM + 4 + PAUSE_LABEL_SIZE.height / 2;
  const sideHintY = sideLabelY + HINT_OFFSET;
  const buttonY = Math.min(
    sideHintY + hintHeight(leftWidth) + BUTTON_GAP,
    bottom - MENU_BUTTON_HEIGHT,
  );
  const buttonWidth = Math.floor((leftWidth - BUTTON_GAP) / 2);
  const rightWidth = width - half - HUD_MARGIN;
  const size =
    LIST_SIZES.find((candidate) => 2 * candidate.columnWidth + LIST_GAP <= rightWidth) ??
    LIST_SIZES[LIST_SIZES.length - 1]!;
  const listX = half + Math.max(0, Math.floor((rightWidth - 2 * size.columnWidth - LIST_GAP) / 2));
  return {
    arrangement: 'sideBySide',
    label: { x: half / 2, y: sideLabelY },
    hint: { x: half / 2, y: sideHintY, wrapWidth: leftWidth },
    buttons: {
      options: { x: HUD_MARGIN, y: buttonY, width: buttonWidth, height: MENU_BUTTON_HEIGHT },
      mute: {
        x: HUD_MARGIN + buttonWidth + BUTTON_GAP,
        y: buttonY,
        width: buttonWidth,
        height: MENU_BUTTON_HEIGHT,
      },
    },
    fontSize: size.fontSize,
    rows: pair(listX, TIMER_BOTTOM + 8, size, weapons, passives),
  };
}

type ListSize = (typeof LIST_SIZES)[number];

function column(x: number, top: number, size: ListSize, count: number): ButtonRect[] {
  return Array.from({ length: count }, (_, i) => ({
    x,
    y: top + i * size.rowHeight,
    width: size.columnWidth,
    height: size.rowHeight,
  }));
}

function pair(
  x: number,
  top: number,
  size: ListSize,
  weapons: number,
  passives: number,
): ButtonRect[] {
  return [
    ...column(x, top, size, weapons),
    ...column(x + size.columnWidth + LIST_GAP, top, size, passives),
  ];
}
