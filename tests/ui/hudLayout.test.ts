import { describe, expect, it } from 'vitest';
import { hudLayout } from '../../src/ui/hudLayout';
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
