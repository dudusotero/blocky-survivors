import type { CardRect } from './offerLayout';

/**
 * Rows of the results screen: hero, time survived, level reached, enemies defeated, bosses defeated
 * (specs/019-bosses-anvil FR-005), best time.
 */
export const RESULT_ROWS = 6;
/** Rows of a co-op run's results before the players' rows: time survived, enemies and bosses defeated. */
export const COOP_SUMMARY_ROWS = 3;
/**
 * Most rows of a co-op run's results (specs/021-online-coop FR-006, specs/022-coop-revive-four
 * FR-002): the summary rows, then each player's tag, hero and level, up to four; no best time.
 */
export const COOP_RESULT_ROWS = COOP_SUMMARY_ROWS + 4;
/** Rows the Out of sync screen keeps for its line, which may wrap to two lines on a phone (FR-007). */
export const OUT_OF_SYNC_ROWS = 2;
/** Space kept free around the results screen, in CSS pixels. */
export const RESULTS_MARGIN = 16;
/** Height of the heading line (a 40 px bold text). */
export const RESULTS_HEADING_HEIGHT = 48;
/** Distance between two rows; each row's text fits in it. */
export const RESULTS_ROW_HEIGHT = 30;
/** Distance between two rows on a short screen; a 20 px text line still fits in it. */
export const RESULTS_COMPACT_ROW_HEIGHT = 24;
/** Height of the Restart and Change hero buttons: large enough for a thumb. */
export const RESULTS_BUTTON_HEIGHT = 56;
/** Widest the block of rows gets. */
const ROWS_MAX_WIDTH = 360;
const HEADING_GAP = 16;
const BUTTONS_GAP = 24;
const BUTTON_GAP = 16;
/** Gaps on a short screen (a phone in landscape with the browser's bars shown). */
const COMPACT_HEADING_GAP = 0;
const COMPACT_BUTTONS_GAP = 12;
/** Gap between the two columns of rows when one column is too tall (a phone in landscape). */
const COLUMN_GAP = 24;
/** Narrowest column of rows: a label and a "Orbit · Level 12" value at 20 px. */
const COLUMN_MIN_WIDTH = 240;
/** Least space kept above and below the results screen when the screen is shorter still. */
export const RESULTS_COMPACT_MARGIN = 8;

/** Where each part of the results screen goes, in CSS pixels. */
export interface ResultsLayout {
  /** Centre of the heading. */
  readonly heading: { readonly x: number; readonly y: number };
  /** Distance between two rows: `RESULTS_ROW_HEIGHT`, or `RESULTS_COMPACT_ROW_HEIGHT` on a short screen. */
  readonly rowHeight: number;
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
 * Lays out the results screen on a `width` × `height` screen: the heading, `rowCount` rows of label
 * (left) and value (right) in a centred block `min(360, width − 2 × margin)` wide, and the two
 * buttons `buttonWidth` wide, stacked when the height allows and side by side otherwise (a phone in
 * landscape); everything centred vertically. When even the side-by-side layout is taller than the
 * screen, the rows and gaps tighten (rows `RESULTS_COMPACT_ROW_HEIGHT` apart, no gap under the
 * heading, and the margin shrinks from 16 to `RESULTS_COMPACT_MARGIN` (8 px), less only when even that
 * does not fit, the block staying centred so the spare space is shared above and below) so the
 * buttons keep their full height on screen down to about 260 px. When even the compact rows are too
 * tall (the seven rows of a four-player co-op run on a phone in landscape) and the screen is wide
 * enough, the rows split into two columns side by side, the first ⌈rowCount / 2⌉ on the left.
 */
export function resultsLayout(
  width: number,
  height: number,
  buttonWidth: number,
  rowCount: number = RESULT_ROWS,
): ResultsLayout {
  const blockWidth = Math.min(ROWS_MAX_WIDTH, width - 2 * RESULTS_MARGIN);
  const left = Math.round((width - blockWidth) / 2);
  const free = height - 2 * RESULTS_MARGIN;
  const headOf = (rowHeight: number, headingGap: number, buttonsGap: number): number =>
    RESULTS_HEADING_HEIGHT + headingGap + rowCount * rowHeight + buttonsGap;
  const head = headOf(RESULTS_ROW_HEIGHT, HEADING_GAP, BUTTONS_GAP);
  const stackedHeight = head + 2 * RESULTS_BUTTON_HEIGHT + BUTTON_GAP;
  const stacked = stackedHeight <= free;
  const compact = !stacked && head + RESULTS_BUTTON_HEIGHT > free;
  const rowHeight = compact ? RESULTS_COMPACT_ROW_HEIGHT : RESULTS_ROW_HEIGHT;
  const headingGap = compact ? COMPACT_HEADING_GAP : HEADING_GAP;
  const buttonsGap = compact ? COMPACT_BUTTONS_GAP : BUTTONS_GAP;
  const compactFree = height - 2 * RESULTS_COMPACT_MARGIN;
  // A run alone keeps one column (PR #155 review): only a co-op run's extra rows split.
  const twoColumns =
    rowCount > RESULT_ROWS &&
    compact &&
    headOf(rowHeight, headingGap, buttonsGap) + RESULTS_BUTTON_HEIGHT > compactFree &&
    width - 2 * RESULTS_MARGIN >= 2 * COLUMN_MIN_WIDTH + COLUMN_GAP;
  const perColumn = twoColumns ? Math.ceil(rowCount / 2) : rowCount;
  const rowsHeight = perColumn * rowHeight;
  const total = stacked
    ? stackedHeight
    : RESULTS_HEADING_HEIGHT + headingGap + rowsHeight + buttonsGap + RESULTS_BUTTON_HEIGHT;
  // Compact, the block is centred and may touch the edges, so the buttons stay on screen.
  const top = Math.max(compact ? 0 : RESULTS_MARGIN, Math.round((height - total) / 2));
  const cx = Math.round(width / 2);

  const heading = { x: cx, y: top + RESULTS_HEADING_HEIGHT / 2 };
  const rowsTop = top + RESULTS_HEADING_HEIGHT + headingGap;
  const columnWidth = twoColumns
    ? Math.min(ROWS_MAX_WIDTH, Math.floor((width - 2 * RESULTS_MARGIN - COLUMN_GAP) / 2))
    : blockWidth;
  const columnsLeft = twoColumns ? Math.round((width - (2 * columnWidth + COLUMN_GAP)) / 2) : left;
  const rows = Array.from({ length: rowCount }, (_, i) => {
    const column = Math.floor(i / perColumn);
    const labelX = columnsLeft + column * (columnWidth + COLUMN_GAP);
    return {
      labelX,
      valueX: labelX + columnWidth,
      y: rowsTop + (i % perColumn) * rowHeight + rowHeight / 2,
    };
  });

  const buttonsTop = rowsTop + rowsHeight + buttonsGap;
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
  return { heading, rowHeight, rows, buttons };
}
