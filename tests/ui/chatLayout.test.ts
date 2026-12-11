import { describe, expect, it } from 'vitest';
import { bossHudLayout } from '../../src/ui/bossHudLayout';
import {
  CHAT_ITEM_HEIGHT,
  CHAT_TEXT_SIZE,
  chatItemAt,
  chatList,
  chatTargetAt,
  runChatButton,
} from '../../src/ui/chatLayout';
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

describe('in-run chat layout (specs/027-coop-quick-chat FR-006, research.md R6)', () => {
  for (const [width, height] of SIZES) {
    describe(`at ${width}×${height}`, () => {
      const button = runChatButton(width, height);
      const items = chatList(width, height);
      const hud = hudLayout(width, height);
      const boss = bossHudLayout(width, height, true);
      const parts = [hud.health, hud.xp, hud.level, hud.timer, hud.pause, boss.name, boss.bar];

      it('puts the 56 px button right-aligned with the pause button, 8 px under the timer', () => {
        expect(button).toEqual({ x: width - 72, y: 112, width: 56, height: 56 });
        expect(button.y).toBe(hud.timer.y + hud.timer.height + 8);
      });

      it('keeps the button and the eight items inside the screen, thumb-sized, with 12 px text or more', () => {
        expect(items.map((item) => item.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        for (const box of [button, ...items.map((item) => item.rect)]) {
          expect(inside(box, width, height), JSON.stringify(box)).toBe(true);
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
        expect(CHAT_ITEM_HEIGHT).toBe(44);
        expect(CHAT_TEXT_SIZE).toBeGreaterThanOrEqual(12);
      });

      it('lays the list out four by two on a landscape screen, else two by four', () => {
        const columns = new Set(items.map((item) => item.rect.x)).size;
        const rows = new Set(items.map((item) => item.rect.y)).size;
        expect([columns, rows]).toEqual(width >= height ? [4, 2] : [2, 4]);
      });

      it('overlaps none of the bars, level, timer, pause button, boss name and bar, or each other', () => {
        const boxes = [button, ...items.map((item) => item.rect)];
        for (const box of boxes) {
          for (const part of parts) expect(overlaps(box, part), JSON.stringify(part)).toBe(false);
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
          }
        }
      });

      it('lists the messages row by row and finds each under its corners', () => {
        expect(items[1]!.rect.y).toBe(items[0]!.rect.y);
        expect(items[1]!.rect.x).toBeGreaterThan(items[0]!.rect.x);
        for (const { id, rect } of items) {
          expect(chatItemAt(items, rect.x + 1, rect.y + 1)).toBe(id);
          expect(chatItemAt(items, rect.x + rect.width - 1, rect.y + rect.height - 1)).toBe(id);
        }
        expect(chatItemAt(items, button.x + 1, button.y + 1)).toBeNull();
      });

      it('presses the button, and an item only while the list is open', () => {
        const { x, y } = items[6]!.rect;
        expect(chatTargetAt(button, items, button.x + 1, button.y + 1)).toBe('button');
        expect(chatTargetAt(button, items, x + 1, y + 1)).toBe(6);
        expect(chatTargetAt(button, [], x + 1, y + 1)).toBeNull();
      });
    });
  }

  it('presses the list where it covers the button on a very short screen (PR #198 review)', () => {
    const [width, height] = [640, 248];
    const button = runChatButton(width, height);
    const items = chatList(width, height);
    const fourth = items[3]!.rect;
    expect(overlaps(button, fourth)).toBe(true);
    expect(chatTargetAt(button, items, button.x + 10, fourth.y + 10)).toBe(3);
    expect(chatTargetAt(button, items, button.x + 10, button.y + 10)).toBe('button');
  });
});
