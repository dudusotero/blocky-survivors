import { describe, expect, it } from 'vitest';
import { hudLayout } from '../../src/ui/hudLayout';
import { pauseButtons, type ButtonRect } from '../../src/ui/optionsLayout';
import { PAUSE_LABEL_SIZE, pauseLayout } from '../../src/ui/pauseLayout';

const SIZES = [
  [1280, 720, 'oneColumn'],
  [390, 844, 'oneColumn'],
  [844, 390, 'twoColumns'],
  [640, 280, 'sideBySide'],
  [375, 548, 'oneColumn'],
  [600, 300, 'sideBySide'],
  [568, 320, 'sideBySide'],
] as const;

/** Small phones the side-by-side fallback used to push off screen (PR #61 review). */
const SMALL_SIZES = [
  [320, 460],
  [480, 320],
] as const;

/** The pause hint in 16 px is about 520 px long; each wrapped line is 20 px high. */
const hintHeight = (wrapWidth: number): number => Math.ceil(520 / wrapWidth) * 20;

function overlaps(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inside(box: ButtonRect, width: number, height: number): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
}

describe('pause layout with a full build of 6 weapons and 6 passives', () => {
  for (const [width, height, arrangement] of SIZES) {
    describe(`at ${width}×${height}`, () => {
      const layout = pauseLayout(width, height, hintHeight, 6, 6);
      const label: ButtonRect = {
        x: layout.label.x - PAUSE_LABEL_SIZE.width / 2,
        y: layout.label.y - PAUSE_LABEL_SIZE.height / 2,
        ...PAUSE_LABEL_SIZE,
      };
      const hint: ButtonRect = {
        x: layout.hint.x - layout.hint.wrapWidth / 2,
        y: layout.hint.y,
        width: layout.hint.wrapWidth,
        height: hintHeight(layout.hint.wrapWidth),
      };
      const hud = hudLayout(width, height);
      const fixed = [label, hint, layout.buttons.options, layout.buttons.mute];

      it(`uses the ${arrangement} arrangement`, () => {
        expect(layout.arrangement).toBe(arrangement);
        expect(layout.rows).toHaveLength(12);
        expect(layout.fontSize).toBeGreaterThanOrEqual(12);
        expect(layout.more).toEqual([]);
      });

      it('keeps every row on screen and clear of the label, hint, buttons, pause button and timer', () => {
        for (const row of layout.rows) {
          if (row === null) throw new Error('a full build fits at this size');
          expect(inside(row, width, height)).toBe(true);
          for (const other of [...fixed, hud.pause, hud.timer]) {
            expect(overlaps(row, other)).toBe(false);
          }
        }
      });

      it('keeps rows apart', () => {
        for (let i = 0; i < layout.rows.length; i++) {
          for (let j = i + 1; j < layout.rows.length; j++) {
            expect(overlaps(layout.rows[i]!, layout.rows[j]!)).toBe(false);
          }
        }
      });

      it('keeps the label, hint and buttons on screen, apart and clear of the HUD', () => {
        for (let i = 0; i < fixed.length; i++) {
          expect(inside(fixed[i]!, width, height)).toBe(true);
          for (const other of [hud.pause, hud.timer, hud.level, hud.health, hud.xp]) {
            expect(overlaps(fixed[i]!, other)).toBe(false);
          }
          for (let j = i + 1; j < fixed.length; j++) {
            expect(overlaps(fixed[i]!, fixed[j]!)).toBe(false);
          }
        }
      });
    });
  }
});

describe('pause layout on every checked size with a full build', () => {
  const sizes = [...SIZES.map(([width, height]) => [width, height] as const), ...SMALL_SIZES];
  for (const [width, height] of sizes) {
    describe(`at ${width}×${height}`, () => {
      const layout = pauseLayout(width, height, hintHeight, 6, 6);
      const shown = layout.rows.filter((row): row is ButtonRect => row !== null);
      const boxes = [...shown, ...layout.more.map((row) => row.rect)];
      const hud = hudLayout(width, height);
      const label: ButtonRect = {
        x: layout.label.x - PAUSE_LABEL_SIZE.width / 2,
        y: layout.label.y - PAUSE_LABEL_SIZE.height / 2,
        ...PAUSE_LABEL_SIZE,
      };
      const hint: ButtonRect = {
        x: layout.hint.x - layout.hint.wrapWidth / 2,
        y: layout.hint.y,
        width: layout.hint.wrapWidth,
        height: hintHeight(layout.hint.wrapWidth),
      };
      const fixed = [label, hint, layout.buttons.options, layout.buttons.mute];

      it('lists every item, as a row or counted in a "+n more" row', () => {
        expect(layout.rows).toHaveLength(12);
        expect(shown.length + layout.more.reduce((sum, row) => sum + row.count, 0)).toBe(12);
        expect(boxes.length).toBeGreaterThan(0);
        expect(layout.fontSize).toBeGreaterThanOrEqual(12);
      });

      it('keeps every row on screen, apart and clear of the label, hint, buttons and HUD', () => {
        for (let i = 0; i < boxes.length; i++) {
          expect(inside(boxes[i]!, width, height)).toBe(true);
          for (const other of [...fixed, hud.pause, hud.timer]) {
            expect(overlaps(boxes[i]!, other)).toBe(false);
          }
          for (let j = i + 1; j < boxes.length; j++) {
            expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
          }
        }
      });

      it('keeps the label, hint and buttons on screen and apart', () => {
        for (let i = 0; i < fixed.length; i++) {
          expect(inside(fixed[i]!, width, height)).toBe(true);
          for (let j = i + 1; j < fixed.length; j++) {
            expect(overlaps(fixed[i]!, fixed[j]!)).toBe(false);
          }
        }
      });

      it("keeps main's button placement, or side-by-side buttons wide enough for their labels", () => {
        if (layout.arrangement === 'sideBySide') {
          expect(width).toBeGreaterThan(height);
          expect(layout.buttons.options.width).toBeGreaterThanOrEqual(112);
          expect(layout.buttons.mute.width).toBeGreaterThanOrEqual(112);
        } else {
          const hintBottom = layout.hint.y + hintHeight(layout.hint.wrapWidth);
          expect(layout.buttons).toEqual(pauseButtons(width, height, hintBottom));
        }
      });
    });
  }
});
