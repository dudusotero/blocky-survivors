import { describe, expect, it } from 'vitest';
import { HERO_KINDS } from '../../src/core/heroes';
import {
  menuLayout,
  openMenuLayout,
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

/** Checks that `text` fits its box when wrapped (a slightly wide text model). */
function checkWrapped(box: TextBox, text: string): void {
  expect(box.size).toBeGreaterThanOrEqual(12);
  const lines = Math.ceil(textWidth(text, box.size) / box.rect.width);
  expect(lines * box.size * 1.2).toBeLessThanOrEqual(box.rect.height);
}

// specs/033-open-rooms FR-008: the four sizes, then small phones with and without the browser's
// bars, a small phone in landscape and a tablet, each with its least number of rows.
const OPEN_SIZES = [
  [1280, 720, 3],
  [390, 844, 3],
  [844, 390, 3],
  [640, 280, 1],
  [375, 548, 3],
  [320, 568, 3],
  [320, 460, 3],
  [667, 375, 3],
  [568, 320, 3],
  [768, 1024, 3],
] as const;

describe('co-op menu with open rooms (specs/033-open-rooms T025)', () => {
  it.each(OPEN_SIZES)('fits at %i×%i with %i rows or more', (width, height, least) => {
    const menu = openMenuLayout(width, height);
    const rows = menu.rows.map((row) => row.rect);
    checkParts(
      [
        menu.heading.rect,
        menu.create,
        menu.field,
        menu.join,
        menu.back,
        menu.notice.rect,
        menu.listHeading.rect,
        ...rows,
      ],
      width,
      height,
    );
    for (const button of [menu.create, menu.field, menu.join, menu.back, ...rows]) {
      checkButton(button);
    }
    expect(rows.length).toBeGreaterThanOrEqual(least);
    checkText(menu.heading, 'Play together');
    checkText(menu.listHeading, 'Open rooms');
    checkText(menu.notice, COOP_TEXT.roomNotFound);
    checkWrapped(menu.list, 'No open rooms right now. Create a room and open it to everyone.');
    expect(inside(menu.list.rect, width, height)).toBe(true);
    for (const row of menu.rows) {
      expect(contains(menu.list.rect, row.rect)).toBe(true);
      expect(contains(row.rect, row.code.rect) && contains(row.rect, row.players.rect)).toBe(true);
      expect(apart(row.code.rect, row.players.rect)).toBe(true);
      checkText(row.code, 'WXYZ');
      checkText(row.players, '3 of 4 players');
    }
  });

  it('keeps the longest notice clear of a list below it', () => {
    for (const [width, height] of OPEN_SIZES.filter(([w, h]) => h > w)) {
      checkWrapped(openMenuLayout(width, height).notice, COOP_TEXT.versionMismatch);
    }
  });

  it('has the list beside the column on a landscape screen and below it on a portrait one', () => {
    const landscape = openMenuLayout(844, 390);
    expect(landscape.list.rect.x).toBeGreaterThan(landscape.create.x + landscape.create.width);
    const portrait = openMenuLayout(390, 844);
    expect(portrait.list.rect.x).toBe(portrait.create.x);
    expect(portrait.list.rect.y).toBeGreaterThan(portrait.back.y + portrait.back.height);
  });
});

describe('room screen with the switch (specs/033-open-rooms T025)', () => {
  it.each(OPEN_SIZES)('fits at %i×%i', (width, height) => {
    const room = roomLayout(width, height, true);
    const openSwitch = room.openSwitch!;
    checkParts(
      [
        room.code.rect,
        room.copy,
        room.chat,
        openSwitch,
        ...room.cards.map((card) => card.rect),
        room.status.rect,
        room.start,
        room.leave,
        ...(room.hint === null ? [] : [room.hint.rect]),
      ],
      width,
      height,
    );
    checkButton(openSwitch);
    expect(textWidth('Open to everyone: Off', 20)).toBeLessThanOrEqual(openSwitch.width);
    for (const card of room.cards) {
      checkButton(card.rect);
      expect(contains(card.rect, card.name.rect) && contains(card.rect, card.tags.rect)).toBe(true);
    }
    if (room.hint !== null) {
      checkText(room.hint, 'Arrows to pick · O to open or close · Enter to start · Esc to leave');
    }
  });

  // The first card and the hint's top before open rooms: only the host's switch moves them.
  it.each([
    [1280, 720, { x: 204, y: 270, width: 280, height: 140 }, 426],
    [390, 844, { x: 16, y: 242, width: 358, height: 96 }, null],
    [844, 390, { x: 16, y: 109, width: 260, height: 140 }, 257],
    [640, 280, { x: 16, y: 80, width: 192, height: 88 }, 176],
  ] as const)(
    'is as before open rooms without the switch at %i×%i',
    (width, height, card, hint) => {
      const room = roomLayout(width, height);
      expect(room.openSwitch).toBeNull();
      expect(room.cards[0]!.rect).toEqual(card);
      expect(room.hint?.rect.y ?? null).toBe(hint);
    },
  );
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
