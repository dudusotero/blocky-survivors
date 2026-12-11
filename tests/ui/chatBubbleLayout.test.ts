import { describe, expect, it } from 'vitest';
import { hudParts } from '../../src/ui/bossHudLayout';
import { placeRunBubbles, type RunBubbleEntry } from '../../src/ui/chatBubbleLayout';
import { runChatButton } from '../../src/ui/chatLayout';
import { hudLayout } from '../../src/ui/hudLayout';
import type { ButtonRect } from '../../src/ui/optionsLayout';

function overlaps(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inside(box: ButtonRect, width: number, height: number): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
}

function entry(player: number, feetX: number, feetY: number): RunBubbleEntry {
  return { player, feetX, feetY, tagTop: feetY - 60, width: 110, height: 26 };
}

function avoidAt(width: number, height: number): ButtonRect[] {
  return [...hudParts(hudLayout(width, height)), runChatButton(width, height)];
}

describe('run bubbles over the heroes (specs/027-coop-quick-chat FR-005, research.md R8)', () => {
  it('puts one bubble bottom-centred 2 px above the tag', () => {
    const [placed] = placeRunBubbles([entry(1, 640, 400)], 1280, 720, avoidAt(1280, 720));
    expect(placed).toEqual({
      player: 1,
      place: 'hero',
      rect: { x: 585, y: 312, width: 110, height: 26 },
    });
  });

  for (const [width, height] of [
    [390, 844],
    [640, 280],
  ] as const) {
    it(`stacks four bubbles on one spot without overlap inside the screen at ${width}×${height}`, () => {
      const spot = [3, 1, 0, 2].map((p) => entry(p, width / 2, height / 2));
      const placed = placeRunBubbles(spot, width, height, avoidAt(width, height));
      expect(placed.map((b) => b.player)).toEqual([0, 1, 2, 3]);
      for (const bubble of placed) expect(inside(bubble.rect, width, height)).toBe(true);
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          expect(overlaps(placed[i]!.rect, placed[j]!.rect)).toBe(false);
        }
      }
    });
  }
});

describe('run bubbles at the edge (specs/027-coop-quick-chat US3 AS2, SC-004)', () => {
  it('switches from hero to edge when the feet point leaves the screen', () => {
    const avoid = avoidAt(1280, 720);
    expect(placeRunBubbles([entry(0, 640, 719)], 1280, 720, avoid)[0]!.place).toBe('hero');
    expect(placeRunBubbles([entry(0, 640, 721)], 1280, 720, avoid)[0]!.place).toBe('edge');
  });

  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ] as const) {
    it(`keeps edge bubbles inside the screen, toward the hero and clear of the HUD at ${width}×${height}`, () => {
      const hud = hudLayout(width, height);
      const clear = [hud.pause, hud.timer, runChatButton(width, height)];
      const feet = [
        [width / 2, -300],
        [width + 300, -300],
        [width + 300, height / 2],
        [width + 300, height + 300],
        [width / 2, height + 300],
        [-300, height + 300],
        [-300, height / 2],
        [-300, -300],
        [width - 40, -200],
      ] as const;
      for (const [fx, fy] of feet) {
        const [bubble] = placeRunBubbles([entry(1, fx, fy)], width, height, avoidAt(width, height));
        const label = `feet at ${fx}, ${fy}`;
        expect(bubble!.place, label).toBe('edge');
        expect(inside(bubble!.rect, width, height), label).toBe(true);
        for (const part of clear) expect(overlaps(bubble!.rect, part), label).toBe(false);
        const cx = bubble!.rect.x + bubble!.rect.width / 2;
        const cy = bubble!.rect.y + bubble!.rect.height / 2;
        if (fx < 0 || fx > width)
          expect(Math.sign(cx - width / 2), label).toBe(Math.sign(fx - width / 2));
        if (fy < 0 || fy > height)
          expect(Math.sign(cy - height / 2), label).toBe(Math.sign(fy - height / 2));
      }
    });
  }
});
