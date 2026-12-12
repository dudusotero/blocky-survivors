import { describe, expect, it } from 'vitest';
import {
  BOSS_ARROW_HALF,
  BOSS_NAME_HEIGHT,
  bossArrow,
  bossHudLayout,
  edgeBand,
  hudParts,
} from '../../src/ui/bossHudLayout';
import { BOSS_HUD_STYLE } from '../../src/assets/manifest';
import { BOSS_KINDS } from '../../src/core/enemies';
import { chatList, runChatButton } from '../../src/ui/chatLayout';
import { hudLayout, SLOTS_BOTTOM } from '../../src/ui/hudLayout';
import { skillButton, skillIndicator } from '../../src/ui/skillLayout';
import { bossName } from '../../src/ui/text';
import type { ButtonRect } from '../../src/ui/optionsLayout';

const SIZES = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [640, 280],
] as const;

function overlaps(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inside(box: ButtonRect, width: number, height: number): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
}

describe('boss HUD layout (specs/019-bosses-anvil research.md R13, SC-005)', () => {
  for (const [width, height] of SIZES) {
    describe(`at ${width}×${height}`, () => {
      const layout = bossHudLayout(width, height);
      const hud = hudParts(hudLayout(width, height));

      it('keeps the bar and name inside the screen, clear of the whole HUD, the name 12 px or more', () => {
        for (const box of [layout.bar, layout.name]) {
          expect(inside(box, width, height)).toBe(true);
          for (const part of hud) expect(overlaps(box, part), JSON.stringify(part)).toBe(false);
        }
        expect(overlaps(layout.bar, layout.name)).toBe(false);
        expect(BOSS_NAME_HEIGHT).toBeGreaterThanOrEqual(12);
        expect(layout.bar.width).toBeGreaterThanOrEqual(200);
        expect(layout.bar.width).toBeLessThanOrEqual(360);
      });

      it('points an arrow from inside the screen, clear of the pause button and the HUD, at a boss out of view', () => {
        const pause = hudLayout(width, height).pause;
        // Bosses all around the screen, including straight past the pause button's corner.
        const targets = [
          [width + 400, -400],
          [width / 2, -300],
          [-300, -300],
          [-300, height / 2],
          [-300, height + 300],
          [width / 2, height + 300],
          [width + 300, height + 300],
          [width + 300, height / 2],
          [width - 40, -200],
          [100, -200],
          [-200, 100],
        ] as const;
        for (const [bx, by] of targets) {
          const arrow = bossArrow(bx, by, width, height, layout.avoid);
          expect(arrow, `${bx},${by}`).not.toBeNull();
          const box = {
            x: arrow!.x - BOSS_ARROW_HALF,
            y: arrow!.y - BOSS_ARROW_HALF,
            width: 2 * BOSS_ARROW_HALF,
            height: 2 * BOSS_ARROW_HALF,
          };
          expect(inside(box, width, height), `${bx},${by}`).toBe(true);
          expect(overlaps(box, pause), `${bx},${by}`).toBe(false);
          for (const part of layout.avoid) expect(overlaps(box, part), `${bx},${by}`).toBe(false);
          // It sits on the line from the screen centre toward the boss, and points at it.
          const cross = (arrow!.x - width / 2) * arrow!.dy - (arrow!.y - height / 2) * arrow!.dx;
          expect(Math.abs(cross), `${bx},${by}`).toBeLessThan(1e-6);
          expect(
            (arrow!.x - width / 2) * arrow!.dx + (arrow!.y - height / 2) * arrow!.dy,
          ).toBeGreaterThan(0);
          // It points toward the boss.
          expect((bx - arrow!.x) * arrow!.dx + (by - arrow!.y) * arrow!.dy).toBeGreaterThan(0);
        }
      });

      it('fits each boss name (ANVIL, STREAK, GLYPH) over the bar, inside the screen and clear of the timer and pause (024 SC-004)', () => {
        const { timer, pause } = hudLayout(width, height);
        for (const kind of BOSS_KINDS) {
          // A generous bound for 12 px bold capitals: 0.8 em per letter.
          const textWidth = bossName(kind).length * 0.8 * BOSS_HUD_STYLE.nameFontPx;
          const text = {
            x: layout.name.x + (layout.name.width - textWidth) / 2,
            y: layout.name.y,
            width: textWidth,
            height: layout.name.height,
          };
          expect(textWidth, kind).toBeLessThanOrEqual(layout.name.width);
          for (const box of [text, layout.bar]) {
            expect(inside(box, width, height), kind).toBe(true);
            expect(overlaps(box, timer), kind).toBe(false);
            expect(overlaps(box, pause), kind).toBe(false);
          }
        }
      });

      it('shows no arrow while the boss is in view', () => {
        expect(bossArrow(width / 2 + 50, height / 2, width, height, layout.avoid)).toBeNull();
      });

      it('lays the edge band along the warned side', () => {
        expect(edgeBand('top', width, height)).toEqual({ x: 0, y: 0, width, height: 12 });
        expect(edgeBand('right', width, height).x).toBe(width - 12);
        expect(inside(edgeBand('bottom', width, height), width, height)).toBe(true);
        expect(edgeBand('left', width, height).height).toBe(height);
      });
    });
  }

  it('puts the bar at the top on wide screens and under the slots at 390×844', () => {
    expect(bossHudLayout(1280, 720).bar.y).toBe(36);
    expect(bossHudLayout(390, 844).bar.y).toBeGreaterThan(SLOTS_BOTTOM);
  });
});

describe('room for the hero skill (specs/029-hero-skills FR-004, research.md R8)', () => {
  it('starts the bar at x 316 at 640×280 with the indicator and leaves it alone elsewhere', () => {
    const { bar, name } = bossHudLayout(640, 280, false, [], 'indicator');
    expect([bar.x, bar.width, bar.y]).toEqual([316, 236, 36]);
    expect([name.x, name.width]).toEqual([316, 236]);
    for (const [width, height] of SIZES) {
      const today = bossHudLayout(width, height);
      expect(bossHudLayout(width, height, false, [], 'button').bar).toEqual(today.bar);
      if (width === 640) continue;
      const layout = bossHudLayout(width, height, false, [], 'indicator');
      expect([layout.bar, layout.name]).toEqual([today.bar, today.name]);
    }
  });

  it('keeps the bar, the name and the arrow clear of the part on screen', () => {
    for (const [width, height] of SIZES) {
      for (const part of ['indicator', 'button'] as const) {
        const { icon, hint } = skillIndicator();
        const rects = part === 'indicator' ? [icon, hint] : [skillButton(width, height)];
        const layout = bossHudLayout(width, height, true, [], part);
        for (const [bx, by] of [
          [width + 300, height + 300],
          [width + 300, height / 2],
          [width * 0.45, -300],
          [0, -300],
        ] as const) {
          const arrow = bossArrow(bx, by, width, height, layout.avoid)!;
          const size = 2 * BOSS_ARROW_HALF;
          const box = { x: arrow.x - size / 2, y: arrow.y - size / 2, width: size, height: size };
          for (const rect of rects) {
            for (const other of [layout.bar, layout.name, box]) {
              expect(overlaps(other, rect), `${part} ${width}×${height}`).toBe(false);
            }
          }
        }
      }
    }
  });
});

describe('boss arrow in a co-op run (specs/027-coop-quick-chat research.md R7)', () => {
  it('keeps an arrow toward the top right clear of the chat button at 390×844', () => {
    const [width, height] = [390, 844];
    const chat = runChatButton(width, height);
    const solo = bossHudLayout(width, height).avoid;
    const coop = bossHudLayout(width, height, true).avoid;
    expect(solo).not.toContainEqual(chat);
    expect(coop).toContainEqual(chat);
    // Past the chat button's right edge, where an arrow alone would land on it.
    for (const by of [-200, 0, 140, 300]) {
      const arrow = bossArrow(width + 300, by, width, height, coop)!;
      const box = {
        x: arrow.x - BOSS_ARROW_HALF,
        y: arrow.y - BOSS_ARROW_HALF,
        width: 2 * BOSS_ARROW_HALF,
        height: 2 * BOSS_ARROW_HALF,
      };
      expect(overlaps(box, chat), `boss at y ${by}`).toBe(false);
    }
  });

  for (const [width, height] of [...SIZES, [375, 548]] as const) {
    it(`keeps an arrow toward a boss below clear of the open chat list at ${width}×${height}`, () => {
      const items = chatList(width, height);
      const { avoid } = bossHudLayout(width, height, true, items);
      for (const bx of [-300, width / 2, width + 300]) {
        const arrow = bossArrow(bx, height + 300, width, height, avoid)!;
        const box = {
          x: arrow.x - BOSS_ARROW_HALF,
          y: arrow.y - BOSS_ARROW_HALF,
          width: 2 * BOSS_ARROW_HALF,
          height: 2 * BOSS_ARROW_HALF,
        };
        for (const { rect } of items) expect(overlaps(box, rect), `boss at x ${bx}`).toBe(false);
      }
    });
  }
});
