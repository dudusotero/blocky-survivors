import { describe, expect, it } from 'vitest';
import {
  COOP_RESULT_ROWS,
  OUT_OF_SYNC_ROWS,
  RESULT_ROWS,
  RESULTS_HEADING_HEIGHT,
  RESULTS_BUTTON_HEIGHT,
  RESULTS_COMPACT_MARGIN,
  RESULTS_COMPACT_ROW_HEIGHT,
  RESULTS_MARGIN,
  resultsLayout,
} from '../../src/ui/resultsLayout';

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The game's widest button: "Change hero" at 24 px bold plus padding (GameScene). */
const BUTTON_WIDTH = 210;

/** Every element of the results screen as a box: heading, rows, buttons. */
function boxes(
  width: number,
  height: number,
  rowCount: number = RESULT_ROWS,
  buttonWidth: number = BUTTON_WIDTH,
): { boxes: Box[]; buttons: readonly Box[]; margin: number } {
  const layout = resultsLayout(width, height, buttonWidth, rowCount);
  const rowWidth = (layout.rows[0]?.valueX ?? 0) - (layout.rows[0]?.labelX ?? 0);
  const heading: Box = {
    x: layout.heading.x - rowWidth / 2,
    y: layout.heading.y - RESULTS_HEADING_HEIGHT / 2,
    width: rowWidth,
    height: RESULTS_HEADING_HEIGHT,
  };
  const rows: Box[] = layout.rows.map((r) => ({
    x: r.labelX,
    y: r.y - layout.rowHeight / 2,
    width: r.valueX - r.labelX,
    height: layout.rowHeight,
  }));
  // A short screen tightens the rows and keeps `RESULTS_COMPACT_MARGIN` above and below (spec 010).
  const margin =
    layout.rowHeight === RESULTS_COMPACT_ROW_HEIGHT ? RESULTS_COMPACT_MARGIN : RESULTS_MARGIN;
  return { boxes: [heading, ...rows, ...layout.buttons], buttons: layout.buttons, margin };
}

describe('resultsLayout', () => {
  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
    // A 360 dp Android phone in landscape, with Chrome's bars shown.
    [780, 290],
    [640, 280],
  ])('fits the heading, six rows and both buttons inside a %i×%i screen', (width, height) => {
    const { boxes: all, buttons, margin } = boxes(width, height);
    expect(RESULT_ROWS).toBe(6);
    expect(all).toHaveLength(1 + RESULT_ROWS + 2);
    for (const b of all) {
      expect(b.x).toBeGreaterThanOrEqual(RESULTS_MARGIN);
      expect(b.y).toBeGreaterThanOrEqual(margin);
      expect(b.x + b.width).toBeLessThanOrEqual(width - RESULTS_MARGIN);
      expect(b.y + b.height).toBeLessThanOrEqual(height - margin);
    }
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i]!;
        const b = all[j]!;
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    }
    for (const button of buttons) {
      expect(button.height).toBeGreaterThanOrEqual(RESULTS_BUTTON_HEIGHT);
    }
  });

  it('keeps the rows at least 24 px apart so a 20 px text line fits', () => {
    for (const [width, height] of [
      [1280, 720],
      [844, 390],
      [640, 280],
    ] as const) {
      expect(resultsLayout(width, height, BUTTON_WIDTH).rowHeight).toBeGreaterThanOrEqual(24);
    }
  });

  it('keeps both buttons fully on a 260 px tall screen', () => {
    const { buttons } = resultsLayout(640, 260, BUTTON_WIDTH);
    for (const b of buttons) {
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height).toBeLessThanOrEqual(260);
      expect(b.height).toBe(RESULTS_BUTTON_HEIGHT);
    }
  });

  it('centres the compact block between 260 and 275 px, so the buttons never sit on the bottom edge', () => {
    for (const height of [262, 268, 274]) {
      const layout = resultsLayout(640, height, BUTTON_WIDTH);
      const top = layout.heading.y - RESULTS_HEADING_HEIGHT / 2;
      const bottom = height - (layout.buttons[0].y + layout.buttons[0].height);
      expect(bottom).toBeGreaterThan(0);
      expect(Math.abs(top - bottom)).toBeLessThanOrEqual(1);
    }
  });

  // specs/021-online-coop FR-006, FR-007: the co-op results (Back to room, Leave room) and the Out
  // of sync screen, at the four sizes of spec 010 FR-006.
  it.each([
    ['co-op results of four players (specs/022-coop-revive-four FR-002)', COOP_RESULT_ROWS],
    ['co-op results of three players', COOP_RESULT_ROWS - 1],
    ['co-op results of two players', COOP_RESULT_ROWS - 2],
    ['Out of sync', OUT_OF_SYNC_ROWS],
  ] as const)('fits the %s inside each required screen, nothing overlapping', (_name, rows) => {
    // "Back to room" at 24 px bold plus padding is the widest co-op button.
    const buttonWidth = 230;
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [844, 390],
      [640, 280],
    ] as const) {
      const { boxes: all, buttons, margin } = boxes(width, height, rows, buttonWidth);
      expect(all).toHaveLength(1 + rows + 2);
      for (const b of all) {
        expect(b.x).toBeGreaterThanOrEqual(RESULTS_MARGIN);
        expect(b.y).toBeGreaterThanOrEqual(margin);
        expect(b.x + b.width).toBeLessThanOrEqual(width - RESULTS_MARGIN);
        expect(b.y + b.height).toBeLessThanOrEqual(height - margin);
      }
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          const a = all[i]!;
          const b = all[j]!;
          expect(
            a.x + a.width <= b.x ||
              b.x + b.width <= a.x ||
              a.y + a.height <= b.y ||
              b.y + b.height <= a.y,
          ).toBe(true);
        }
      }
      for (const button of buttons) {
        expect(button.height).toBeGreaterThanOrEqual(44);
        expect(button.width).toBeGreaterThanOrEqual(44);
      }
    }
  });

  it('keeps the six rows of a run alone in one column on a short landscape screen (PR #155 review)', () => {
    for (const [width, height] of [
      [640, 270],
      [568, 260],
      [844, 275],
      [740, 260],
    ] as const) {
      const { rows } = resultsLayout(width, height, BUTTON_WIDTH, RESULT_ROWS);
      expect(new Set(rows.slice(0, RESULT_ROWS).map((row) => row.labelX)).size).toBe(1);
    }
  });
});
