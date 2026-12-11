import { describe, expect, it } from 'vitest';
import { HERO_KINDS } from '../../src/core/heroes';
import {
  menuLayout,
  roomCardTags,
  roomChatArea,
  roomLayout,
  type Rect,
  type TextBox,
} from '../../src/ui/roomLayout';
import { chatList } from '../../src/ui/chatLayout';
import type { HeroKind } from '../../src/core/types';
import { COOP_TEXT, HERO_TEXT, roomCodeLabel } from '../../src/ui/text';

// specs/021-online-coop T022: the friend menu and the room screen fit at the four sizes of spec 010
// FR-006: everything inside the screen, nothing overlapping, buttons at least 44 × 44 px, text at
// least 12 px and (with a slightly wide text model) inside its box.

const SIZES = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [640, 280],
] as const;

/** Width of `text` at `size` px with a wide bold font (0.62 em per character). */
function textWidth(text: string, size: number): number {
  return text.length * size * 0.62;
}

function inside(inner: Rect, width: number, height: number): boolean {
  return (
    inner.x >= 0 &&
    inner.y >= 0 &&
    inner.x + inner.width <= width &&
    inner.y + inner.height <= height
  );
}

function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

function apart(a: Rect, b: Rect): boolean {
  return (
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
  );
}

function checkParts(parts: readonly Rect[], width: number, height: number): void {
  for (const part of parts) expect(inside(part, width, height)).toBe(true);
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) expect(apart(parts[i]!, parts[j]!)).toBe(true);
  }
}

function checkButton(rect: Rect): void {
  expect(rect.width).toBeGreaterThanOrEqual(44);
  expect(rect.height).toBeGreaterThanOrEqual(44);
}

function checkText(box: TextBox, longest: string): void {
  expect(box.size).toBeGreaterThanOrEqual(12);
  expect(textWidth(longest, box.size)).toBeLessThanOrEqual(box.rect.width);
  expect(box.size * 1.2).toBeLessThanOrEqual(box.rect.height);
}

describe('friend menu layout', () => {
  it.each(SIZES)('fits at %i×%i', (width, height) => {
    const menu = menuLayout(width, height);
    checkParts(
      [menu.heading.rect, menu.create, menu.field, menu.join, menu.back, menu.notice.rect],
      width,
      height,
    );
    for (const button of [menu.create, menu.field, menu.join, menu.back]) checkButton(button);
    checkText(menu.heading, COOP_TEXT.playWithFriend);
    // The longest notice may wrap to two lines on a phone; the others fit one line.
    checkText(menu.notice, COOP_TEXT.roomNotFound);
    expect(menu.fieldSize).toBeGreaterThanOrEqual(16);
    expect(textWidth(COOP_TEXT.joinRoom, 20)).toBeLessThanOrEqual(menu.join.width);
  });
});

describe('room screen layout', () => {
  it.each(SIZES)('fits at %i×%i', (width, height) => {
    const room = roomLayout(width, height);
    const parts = [
      room.code.rect,
      room.copy,
      room.chat,
      ...room.cards.map((card) => card.rect),
      room.status.rect,
      room.start,
      room.leave,
      ...(room.hint === null ? [] : [room.hint.rect]),
    ];
    checkParts(parts, width, height);
    for (const button of [
      room.copy,
      room.chat,
      room.start,
      room.leave,
      ...room.cards.map((c) => c.rect),
    ]) {
      checkButton(button);
    }
    checkText(room.code, roomCodeLabel('WXYZ'));
    checkText(room.status, COOP_TEXT.waitingForHost);
    if (room.hint !== null) checkText(room.hint, COOP_TEXT.roomHint);
    expect(room.cards.map((card) => card.hero)).toEqual([...HERO_KINDS]);
    for (const card of room.cards) {
      expect(contains(card.rect, card.name.rect)).toBe(true);
      expect(contains(card.rect, card.tags.rect)).toBe(true);
      checkText(card.name, HERO_TEXT[card.hero].name);
      // Every player on one hero: four tags and You (specs/022-coop-revive-four FR-002).
      checkText(card.tags, `P1 ${COOP_TEXT.you} P2 P3 P4`);
      const art = {
        x: card.heroX - card.heroBox / 2,
        y: card.heroY - card.heroBox / 2,
        width: card.heroBox,
        height: card.heroBox,
      };
      expect(contains(card.rect, art)).toBe(true);
      expect(apart(art, card.name.rect) && apart(art, card.tags.rect)).toBe(true);
    }
  });

  it.each([...SIZES, [375, 548] as const])(
    'centres the chat list over the cards, clear of the top and bottom bands, at %i×%i (specs/027-coop-quick-chat FR-003, FR-006)',
    (width, height) => {
      const room = roomLayout(width, height);
      const area = roomChatArea(width, height, room);
      const items = chatList(width, height, area).map((item) => item.rect);
      checkParts(
        [...items, room.code.rect, room.chat, room.copy, room.status.rect, room.start, room.leave],
        width,
        height,
      );
      for (const item of items) {
        checkButton(item);
        expect(contains(area, item)).toBe(true);
      }
    },
  );

  it('stacks the cards on a portrait phone and sets them side by side otherwise', () => {
    const portrait = roomLayout(390, 844).cards.map((card) => card.rect);
    expect(portrait[0]!.x).toBe(portrait[1]!.x);
    const landscape = roomLayout(844, 390).cards.map((card) => card.rect);
    expect(landscape[0]!.y).toBe(landscape[1]!.y);
  });
});

describe('room card tags (specs/022-coop-revive-four T024)', () => {
  const seat = (id: number, hero: HeroKind | null, present = true) => ({
    id,
    tag: `P${id + 1}`,
    hero,
    present,
  });

  it('lists the tag of each present player who picked the hero, with You after the local one', () => {
    const players = [seat(0, 'dash'), seat(1, 'orbit'), seat(2, 'dash'), seat(3, 'dash', false)];
    expect(roomCardTags(players, 2, 'dash')).toEqual(['P1', 'P3', COOP_TEXT.you]);
    expect(roomCardTags(players, 2, 'orbit')).toEqual(['P2']);
    expect(roomCardTags(players, 2, 'brick')).toEqual([]);
  });
});
