import { describe, expect, it } from 'vitest';
import {
  COOP_LINE_PADDING,
  coopLineWrapWidth,
  HEALTH_TEXT_SIZE,
  hudLayout,
  LEVEL_BOTTOM,
  SLOTS_BOTTOM,
  slotsShown,
  XP_TEXT_SIZE,
} from '../../src/ui/hudLayout';
import type { ButtonRect } from '../../src/ui/optionsLayout';

const SIZES = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [640, 280],
  [375, 548],
] as const;

function overlaps(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inside(box: ButtonRect, width: number, height: number): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
}

describe('hud layout', () => {
  for (const [width, height] of SIZES) {
    describe(`at ${width}×${height}`, () => {
      const hud = hudLayout(width, height);
      const others = [hud.health, hud.xp, hud.level, hud.timer, hud.pause];

      it('draws a 16 px health bar and a 14 px experience bar, each 2 px taller than its number', () => {
        expect(hud.health).toEqual({ x: 16, y: 20, width: 240, height: 16 });
        expect(hud.xp).toEqual({ x: 16, y: 40, width: 240, height: 14 });
        expect(hud.health.height).toBeGreaterThanOrEqual(HEALTH_TEXT_SIZE + 2);
        expect(hud.xp.height).toBeGreaterThanOrEqual(XP_TEXT_SIZE + 2);
      });

      it('puts the level label at y 58 and the slots from y 82 to 182, 10 px lower than before', () => {
        expect(hud.level.y).toBe(58);
        expect(LEVEL_BOTTOM).toBe(hud.level.y + hud.level.height);
        expect(LEVEL_BOTTOM).toBe(78);
        expect(hud.slots[0]!.icon.y).toBe(82);
        const last = hud.slots[11]!.label;
        expect(last.y + last.height).toBe(182);
        expect(SLOTS_BOTTOM).toBe(182);
      });

      it('keeps the timer and pause button where they were', () => {
        expect(hud.timer).toEqual({ x: width - 80, y: 80, width: 64, height: 24 });
        expect(hud.pause).toEqual({ x: width - 72, y: 16, width: 56, height: 56 });
      });

      it('has two rows of six 32 px build slots, 40 px across and 52 px down', () => {
        expect(hud.slots).toHaveLength(12);
        const rows = new Set(hud.slots.map((slot) => slot.icon.y));
        expect(rows.size).toBe(2);
        for (const slot of hud.slots) expect([slot.icon.width, slot.icon.height]).toEqual([32, 32]);
        expect(hud.slots[1]!.icon.x - hud.slots[0]!.icon.x).toBe(40);
        expect(hud.slots[6]!.icon.y - hud.slots[0]!.icon.y).toBe(52);
      });

      it('keeps every slot, icon and level, on screen and clear of the rest of the HUD', () => {
        for (const slot of hud.slots) {
          for (const box of [slot.icon, slot.label]) {
            expect(inside(box, width, height)).toBe(true);
            for (const other of others) expect(overlaps(box, other)).toBe(false);
          }
        }
      });

      it('keeps slots from overlapping one another', () => {
        const boxes = hud.slots.flatMap((slot) => [slot.icon, slot.label]);
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
          }
        }
      });

      it('keeps the bars, level, timer and pause button apart', () => {
        for (let i = 0; i < others.length; i++) {
          expect(inside(others[i]!, width, height)).toBe(true);
          for (let j = i + 1; j < others.length; j++) {
            expect(overlaps(others[i]!, others[j]!)).toBe(false);
          }
        }
      });
    });
  }
});

describe('slots while the chat list is open (specs/027-coop-quick-chat FR-006)', () => {
  it('hides the build slots while the in-run chat list is open', () => {
    const play = { over: false, pauseScreen: false, confirm: false, offer: false, chatOpen: false };
    expect(slotsShown(play)).toBe(true);
    expect(slotsShown({ ...play, chatOpen: true })).toBe(false);
  });
});

describe('the wrap of the co-op line', () => {
  it('keeps the line between the build slots and the timer at 844×390', () => {
    const hud = hudLayout(844, 390);
    const half = coopLineWrapWidth(844, 390) / 2 + COOP_LINE_PADDING;
    const slotsRight = Math.max(...hud.slots.map(({ label }) => label.x + label.width));
    expect(422 - half).toBeGreaterThan(slotsRight);
    expect(422 + half).toBeLessThan(hud.timer.x);
  });

  it("is the screen's width where the line is under the slots, or no room is beside them", () => {
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [640, 280],
    ] as const) {
      expect(coopLineWrapWidth(width, height)).toBe(width - 32);
    }
  });
});
