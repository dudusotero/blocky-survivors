import { describe, expect, it } from 'vitest';
import {
  RESULT_ROWS,
  RESULTS_HEADING_HEIGHT,
  RESULTS_MARGIN,
  RESULTS_ROW_HEIGHT,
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
function boxes(width: number, height: number): { boxes: Box[]; buttons: readonly Box[] } {
  const layout = resultsLayout(width, height, BUTTON_WIDTH);
  const rowWidth = (layout.rows[0]?.valueX ?? 0) - (layout.rows[0]?.labelX ?? 0);
  const heading: Box = {
    x: layout.heading.x - rowWidth / 2,
    y: layout.heading.y - RESULTS_HEADING_HEIGHT / 2,
    width: rowWidth,
    height: RESULTS_HEADING_HEIGHT,
  };
  const rows: Box[] = layout.rows.map((r) => ({
    x: r.labelX,
    y: r.y - RESULTS_ROW_HEIGHT / 2,
    width: r.valueX - r.labelX,
    height: RESULTS_ROW_HEIGHT,
  }));
  return { boxes: [heading, ...rows, ...layout.buttons], buttons: layout.buttons };
}

describe('resultsLayout', () => {
  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
  ])('fits the heading, five rows and both buttons inside a %i×%i screen', (width, height) => {
    const { boxes: all, buttons } = boxes(width, height);
    expect(all).toHaveLength(1 + RESULT_ROWS + 2);
    for (const b of all) {
      expect(b.x).toBeGreaterThanOrEqual(RESULTS_MARGIN);
      expect(b.y).toBeGreaterThanOrEqual(RESULTS_MARGIN);
      expect(b.x + b.width).toBeLessThanOrEqual(width - RESULTS_MARGIN);
      expect(b.y + b.height).toBeLessThanOrEqual(height - RESULTS_MARGIN);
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
      expect(button.height).toBeGreaterThanOrEqual(56);
    }
  });
});
