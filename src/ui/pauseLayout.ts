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
  { fontSize: 12, rowHeight: 15, columnWidth: 124 },
] as const;
/** Narrowest Options or Mute button that still holds "Sound: Off" in 20 px bold (side by side). */
const SIDE_BUTTON_MIN_WIDTH = 112;

/** Which of research.md R12's arrangements the pause screen uses. */
export type PauseArrangement = 'oneColumn' | 'twoColumns' | 'sideBySide';

/** A final "+n more" row standing in for the `count` items of a column that do not fit. */
export interface PauseMoreRow {
  readonly rect: ButtonRect;
  readonly count: number;
}

export interface PauseLayout {
  readonly arrangement: PauseArrangement;
  /** Centre of the Paused label. */
  readonly label: { readonly x: number; readonly y: number };
  /** Top centre of the hint and the width it wraps to. */
  readonly hint: { readonly x: number; readonly y: number; readonly wrapWidth: number };
  readonly buttons: { readonly options: ButtonRect; readonly mute: ButtonRect };
  readonly fontSize: number;
  /**
   * One entry per build item, weapons first then passives, in the order given: the row's box (text
   * starts top left), or null when the item does not fit and a "+n more" row counts it instead.
   */
  readonly rows: readonly (ButtonRect | null)[];
  /** At most one "+n more" row per column, empty when the whole build fits. */
  readonly more: readonly PauseMoreRow[];
}

/**
 * The paused screen (research.md R12): the Paused label, the hint, the Options and Mute buttons and
 * the build list ("Name  Lv n" or "Name  MAX"). For each list size, largest first, it takes the
 * first arrangement that fits the whole build: one column under the buttons; two columns under
 * them, weapons left and passives right; or, on a landscape screen, side by side, label, hint and
 * buttons in the left half and the two columns in the right half under the run timer. When none
 * fits, the buttons stay where `pauseButtons` puts them and the list, in the smallest size, keeps
 * the rows that fit under them and ends each overflowing column with a "+n more" row. Every box it
 * returns is on screen. `hintHeight(wrapWidth)` is the hint's height when wrapped to that width.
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
  const side = sideBySide(width, height, hintHeight);

  for (const size of LIST_SIZES) {
    const oneColumn = (weapons + passives) * size.rowHeight;
    if (size.columnWidth <= wrapWidth && listTop + oneColumn <= bottom) {
      const x = Math.round((width - size.columnWidth) / 2);
      return {
        arrangement: 'oneColumn',
        ...centred,
        fontSize: size.fontSize,
        rows: column(x, listTop, size, weapons + passives),
        more: [],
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
        more: [],
      };
    }
    if (side !== null && pairWidth <= side.rightWidth && side.listTop + twoColumns <= bottom) {
      const listX = side.half + Math.floor((side.rightWidth - pairWidth) / 2);
      return {
        arrangement: 'sideBySide',
        label: side.label,
        hint: side.hint,
        buttons: side.buttons,
        fontSize: size.fontSize,
        rows: pair(listX, side.listTop, size, weapons, passives),
        more: [],
      };
    }
  }

  // Nothing holds the whole build: keep the buttons where they are and cut the list to the rows
  // that fit, in the smallest size, two columns when they fit across.
  const size = LIST_SIZES[LIST_SIZES.length - 1]!;
  const fit = Math.max(0, Math.floor((bottom - listTop) / size.rowHeight));
  const pairWidth = 2 * size.columnWidth + LIST_GAP;
  if (pairWidth <= wrapWidth) {
    const x = Math.round((width - pairWidth) / 2);
    const left = cut(x, listTop, size, weapons, fit);
    const right = cut(x + size.columnWidth + LIST_GAP, listTop, size, passives, fit);
    return {
      arrangement: 'twoColumns',
      ...centred,
      fontSize: size.fontSize,
      rows: [...left.rows, ...right.rows],
      more: [...left.more, ...right.more],
    };
  }
  const columnWidth = Math.min(size.columnWidth, wrapWidth);
  const all = cut(Math.round((width - columnWidth) / 2), listTop, size, weapons + passives, fit);
  return {
    arrangement: 'oneColumn',
    ...centred,
    fontSize: size.fontSize,
    rows: all.rows.map((rect) => (rect === null ? null : { ...rect, width: columnWidth })),
    more: all.more.map((row) => ({ ...row, rect: { ...row.rect, width: columnWidth } })),
  };
}

type ListSize = (typeof LIST_SIZES)[number];

/**
 * The side-by-side frame on a landscape screen: label, hint and the two buttons next to each other
 * in the left half under the level label, the list's room in the right half under the run timer.
 * Null when the screen is portrait, the buttons would be narrower than their labels or the hint
 * and buttons do not fit the left half's height.
 */
function sideBySide(
  width: number,
  height: number,
  hintHeight: (wrapWidth: number) => number,
): {
  half: number;
  rightWidth: number;
  listTop: number;
  label: PauseLayout['label'];
  hint: PauseLayout['hint'];
  buttons: PauseLayout['buttons'];
} | null {
  if (width <= height) return null;
  const half = Math.floor(width / 2);
  const leftWidth = half - 2 * HUD_MARGIN;
  const buttonWidth = Math.floor((leftWidth - BUTTON_GAP) / 2);
  if (buttonWidth < SIDE_BUTTON_MIN_WIDTH) return null;
  const sideLabelY = LEVEL_BOTTOM + 4 + PAUSE_LABEL_SIZE.height / 2;
  const sideHintY = sideLabelY + HINT_OFFSET;
  const buttonY = sideHintY + hintHeight(leftWidth) + BUTTON_GAP;
  if (buttonY + MENU_BUTTON_HEIGHT > height - HUD_MARGIN) return null;
  return {
    half,
    rightWidth: width - half - HUD_MARGIN,
    listTop: TIMER_BOTTOM + 8,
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
  };
}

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

/** A column of `count` items in `fit` row slots: the last slot becomes "+n more" when they overflow. */
function cut(
  x: number,
  top: number,
  size: ListSize,
  count: number,
  fit: number,
): { rows: (ButtonRect | null)[]; more: PauseMoreRow[] } {
  const slots = column(x, top, size, Math.min(count, fit));
  if (count <= fit) return { rows: slots, more: [] };
  const shown = Math.max(0, fit - 1);
  const rows = Array.from({ length: count }, (_, i) => (i < shown ? slots[i]! : null));
  const last = slots[fit - 1];
  return { rows, more: last === undefined ? [] : [{ rect: last, count: count - shown }] };
}
