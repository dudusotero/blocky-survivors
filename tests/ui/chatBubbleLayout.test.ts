import { describe, expect, it } from 'vitest';
import { hudParts } from '../../src/ui/bossHudLayout';
import {
  placeRoomBubbles,
  placeRunBubbles,
  type RunBubbleEntry,
} from '../../src/ui/chatBubbleLayout';
import { runChatButton } from '../../src/ui/chatLayout';
import { hudLayout } from '../../src/ui/hudLayout';
import type { ButtonRect } from '../../src/ui/optionsLayout';
import { roomLayout } from '../../src/ui/roomLayout';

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

describe('room screen bubbles (specs/027-coop-quick-chat US4 AS1, research.md R11)', () => {
  const size = { width: 110, height: 31 };

  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ] as const) {
    const room = roomLayout(width, height);

    it(`stacks the bubbles of one card down from its top edge, in player id order, at ${width}×${height}`, () => {
      const card = room.cards[1]!;
      const placed = placeRoomBubbles(
        [
          { player: 2, hero: card.hero, ...size },
          { player: 0, hero: card.hero, ...size },
        ],
        room.cards,
        room.status.rect,
      );
      const x = card.rect.x + (card.rect.width - size.width) / 2;
      expect(placed).toEqual([
        { player: 0, place: 'card', rect: { x, y: card.rect.y, ...size } },
        { player: 2, place: 'card', rect: { x, y: card.rect.y + size.height + 2, ...size } },
      ]);
    });

    it(`puts a sender without a pick just above the status line at ${width}×${height}`, () => {
      const status = room.status.rect;
      const placed = placeRoomBubbles(
        [
          { player: 0, hero: null, ...size },
          { player: 1, hero: null, ...size },
          { player: 3, hero: room.cards[2]!.hero, ...size },
        ],
        room.cards,
        status,
      );
      expect(placed.map((b) => b.place)).toEqual(['status', 'status', 'card']);
      expect(placed[0]!.rect.y + size.height).toBe(status.y - 2);
      expect(placed[0]!.rect.x + size.width / 2).toBe(status.x + status.width / 2);
      for (const { rect } of placed) expect(inside(rect, width, height)).toBe(true);
      expect(overlaps(placed[0]!.rect, placed[1]!.rect)).toBe(false);
    });
  }
});
