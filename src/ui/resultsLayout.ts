import type { CardRect } from './offerLayout';

/** Rows of the results screen: hero, time survived, level reached, enemies defeated, best time. */
export const RESULT_ROWS = 5;
/** Space kept free around the results screen, in CSS pixels. */
export const RESULTS_MARGIN = 16;
/** Height of the heading line (a 40 px bold text). */
export const RESULTS_HEADING_HEIGHT = 48;
/** Distance between two rows; each row's text fits in it. */
export const RESULTS_ROW_HEIGHT = 30;
/** Height of the Restart and Change hero buttons: large enough for a thumb. */
export const RESULTS_BUTTON_HEIGHT = 56;
/** Widest the block of rows gets. */
const ROWS_MAX_WIDTH = 360;
const HEADING_GAP = 16;
const BUTTONS_GAP = 24;
const BUTTON_GAP = 16;

/** Where each part of the results screen goes, in CSS pixels. */
export interface ResultsLayout {
  /** Centre of the heading. */
  readonly heading: { readonly x: number; readonly y: number };
  /** Each row: the label's left edge, the value's right edge and the row's vertical centre. */
  readonly rows: readonly {
    readonly labelX: number;
    readonly valueX: number;
    readonly y: number;
  }[];
  /** Restart, then Change hero. */
  readonly buttons: readonly [CardRect, CardRect];
}

/**
 * Lays out the results screen on a `width` × `height` screen: the heading, `RESULT_ROWS` rows of label
 * (left) and value (right) in a centred block `min(360, width − 2 × margin)` wide, and the two
 * buttons `buttonWidth` wide, stacked when the height allows and side by side otherwise (a phone in
 * landscape); everything centred vertically.
 */
export function resultsLayout(width: number, height: number, buttonWidth: number): ResultsLayout {
  const blockWidth = Math.min(ROWS_MAX_WIDTH, width - 2 * RESULTS_MARGIN);
  const left = Math.round((width - blockWidth) / 2);
  const rowsHeight = RESULT_ROWS * RESULTS_ROW_HEIGHT;
  const head = RESULTS_HEADING_HEIGHT + HEADING_GAP + rowsHeight + BUTTONS_GAP;
  const stackedHeight = head + 2 * RESULTS_BUTTON_HEIGHT + BUTTON_GAP;
  const stacked = stackedHeight <= height - 2 * RESULTS_MARGIN;
  const total = stacked ? stackedHeight : head + RESULTS_BUTTON_HEIGHT;
  const top = Math.max(RESULTS_MARGIN, Math.round((height - total) / 2));
  const cx = Math.round(width / 2);

  const heading = { x: cx, y: top + RESULTS_HEADING_HEIGHT / 2 };
  const rowsTop = top + RESULTS_HEADING_HEIGHT + HEADING_GAP;
  const rows = Array.from({ length: RESULT_ROWS }, (_, i) => ({
    labelX: left,
    valueX: left + blockWidth,
    y: rowsTop + i * RESULTS_ROW_HEIGHT + RESULTS_ROW_HEIGHT / 2,
  }));

  const buttonsTop = rowsTop + rowsHeight + BUTTONS_GAP;
  let buttons: [CardRect, CardRect];
  if (stacked) {
    const w = Math.min(buttonWidth, width - 2 * RESULTS_MARGIN);
    const x = Math.round((width - w) / 2);
    buttons = [
      { x, y: buttonsTop, width: w, height: RESULTS_BUTTON_HEIGHT },
      {
        x,
        y: buttonsTop + RESULTS_BUTTON_HEIGHT + BUTTON_GAP,
        width: w,
        height: RESULTS_BUTTON_HEIGHT,
      },
    ];
  } else {
    const w = Math.min(buttonWidth, Math.floor((width - 2 * RESULTS_MARGIN - BUTTON_GAP) / 2));
    const x = Math.round((width - (2 * w + BUTTON_GAP)) / 2);
    buttons = [
      { x, y: buttonsTop, width: w, height: RESULTS_BUTTON_HEIGHT },
      { x: x + w + BUTTON_GAP, y: buttonsTop, width: w, height: RESULTS_BUTTON_HEIGHT },
    ];
  }
  return { heading, rows, buttons };
}
