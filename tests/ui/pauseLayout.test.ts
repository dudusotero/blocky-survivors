import { describe, expect, it } from 'vitest';
import { hudLayout } from '../../src/ui/hudLayout';
import type { ButtonRect } from '../../src/ui/optionsLayout';
import { PAUSE_LABEL_SIZE, pauseLayout } from '../../src/ui/pauseLayout';

const SIZES = [
  [1280, 720, 'oneColumn'],
  [390, 844, 'oneColumn'],
  [844, 390, 'twoColumns'],
  [640, 280, 'sideBySide'],
  [375, 548, 'oneColumn'],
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
        expect(layout.fontSize).toBeGreaterThanOrEqual(14);
      });

      it('keeps every row on screen and clear of the label, hint, buttons, pause button and timer', () => {
        for (const row of layout.rows) {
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
