import { describe, expect, it } from 'vitest';
import {
  BREATHER_CARD_MIN,
  breatherScreen,
  CARD_MIN_HEIGHT,
  CHECKBOX_LABEL_FONT,
  CHECKBOX_TARGET,
  HINT_LINE,
  cardAt,
  OFFER_MARGIN,
  offerCardParts,
  offerCards,
  waitingLeave,
  waitingPlace,
  type CardRect,
} from '../../src/ui/offerLayout';
import { hudLayout, slotsShown } from '../../src/ui/hudLayout';
import { FUSED_KINDS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import type { Card } from '../../src/core/types';
import { bossArrow, BOSS_ARROW_HALF, bossHudLayout } from '../../src/ui/bossHudLayout';
import { runChatButton } from '../../src/ui/chatLayout';
import { rectsOverlap } from '../../src/ui/pauseLayout';
import { cardText, COOP_TEXT } from '../../src/ui/text';

function expectInside(cards: readonly CardRect[], width: number, height: number): void {
  for (const c of cards) {
    expect(c.height).toBeGreaterThanOrEqual(CARD_MIN_HEIGHT);
    expect(c.x).toBeGreaterThanOrEqual(OFFER_MARGIN);
    expect(c.y).toBeGreaterThanOrEqual(OFFER_MARGIN);
    expect(c.x + c.width).toBeLessThanOrEqual(width - OFFER_MARGIN);
    expect(c.y + c.height).toBeLessThanOrEqual(height - OFFER_MARGIN);
  }
}

function expectNoOverlap(cards: readonly CardRect[]): void {
  for (let i = 1; i < cards.length; i++) {
    const a = cards[i - 1]!;
    const b = cards[i]!;
    expect(a.x + a.width < b.x || a.y + a.height < b.y).toBe(true);
  }
}

describe('offerCards', () => {
  it('puts three cards side by side on a 1280×720 desktop', () => {
    const cards = offerCards(1280, 720, 3);
    expect(cards).toHaveLength(3);
    expect(new Set(cards.map((c) => c.y)).size).toBe(1);
    expectInside(cards, 1280, 720);
    expectNoOverlap(cards);
  });

  it('stacks three cards on a 390×844 portrait phone', () => {
    const cards = offerCards(390, 844, 3);
    expect(cards).toHaveLength(3);
    expect(new Set(cards.map((c) => c.x)).size).toBe(1);
    expectInside(cards, 390, 844);
    expectNoOverlap(cards);
  });

  it('puts three cards side by side on an 844×390 landscape phone', () => {
    const cards = offerCards(844, 390, 3);
    expect(new Set(cards.map((c) => c.y)).size).toBe(1);
    expectInside(cards, 844, 390);
    expectNoOverlap(cards);
  });

  it('lays out only as many cards as offered', () => {
    expect(offerCards(1280, 720, 2)).toHaveLength(2);
    expect(offerCards(1280, 720, 0)).toHaveLength(0);
  });
});

describe('cardAt', () => {
  it('finds the card under a point, or -1 between and outside cards', () => {
    const cards = offerCards(390, 844, 3);
    const second = cards[1]!;
    expect(cardAt(cards, second.x + 10, second.y + 10)).toBe(1);
    expect(cardAt(cards, second.x + 10, second.y - 8)).toBe(-1);
    expect(cardAt(cards, 2, 2)).toBe(-1);
  });
});

/**
 * Lines a card description takes when wrapped at `width` pixels, with a generous estimate of the
 * 15 px font's glyph width (9 px), so a pass here leaves room for wider fonts.
 */
function wrappedLines(text: string, width: number): number {
  const perLine = Math.floor(width / 9);
  let lines = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    const needed = used === 0 ? word.length : used + 1 + word.length;
    if (needed <= perLine) used = needed;
    else {
      lines += 1;
      used = word.length;
    }
  }
  return lines;
}

describe('card text fits a stacked card at 390×844 (specs/011-new-weapons-1 T011)', () => {
  // OfferPanel: 14 px padding, the description starts 50 px below it, 20 px per 15 px line.
  const PADDING = 14;
  const DESCRIPTION_TOP = 50;
  const LINE_HEIGHT = 20;

  it('fits Hopwire’s and Skimmer’s NEW and level cards and Spare Parts’ cards', () => {
    const card = offerCards(390, 844, 3)[0]!;
    const room = Math.floor((card.height - PADDING - DESCRIPTION_TOP) / LINE_HEIGHT);
    const cards: Card[] = [
      { item: 'hopwire', card: 'new', level: 1 },
      { item: 'skimmer', card: 'new', level: 1 },
      { item: 'spareParts', card: 'new', level: 1 },
      { item: 'spareParts', card: 'level', level: 2 },
    ];
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      cards.push({ item: 'hopwire', card: 'level', level });
      cards.push({ item: 'skimmer', card: 'level', level });
    }
    for (const c of cards) {
      const { description } = cardText(c);
      expect(description.length, `${c.item} ${c.level}`).toBeGreaterThan(0);
      expect(
        wrappedLines(description, card.width - 2 * PADDING),
        `${c.item} ${c.level}: ${description}`,
      ).toBeLessThanOrEqual(room);
    }
  });
  it('fits Swath’s NEW and level cards and the Wide Grid and Spare Parts cards (specs/012-new-weapons-2 T009)', () => {
    const card = offerCards(390, 844, 3)[0]!;
    const room = Math.floor((card.height - PADDING - DESCRIPTION_TOP) / LINE_HEIGHT);
    const cards: Card[] = [
      { item: 'swath', card: 'new', level: 1 },
      { item: 'wideGrid', card: 'new', level: 1 },
      { item: 'wideGrid', card: 'level', level: 2 },
      { item: 'spareParts', card: 'new', level: 1 },
      { item: 'spareParts', card: 'level', level: 2 },
    ];
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      cards.push({ item: 'swath', card: 'level', level });
    }
    for (const c of cards) {
      const { description } = cardText(c);
      expect(description.length, `${c.item} ${c.level}`).toBeGreaterThan(0);
      expect(
        wrappedLines(description, card.width - 2 * PADDING),
        `${c.item} ${c.level}: ${description}`,
      ).toBeLessThanOrEqual(room);
    }
  });

  it('fits Emberstep’s NEW and level cards and the Spare Parts cards (specs/012-new-weapons-2 T019)', () => {
    const card = offerCards(390, 844, 3)[0]!;
    const room = Math.floor((card.height - PADDING - DESCRIPTION_TOP) / LINE_HEIGHT);
    const cards: Card[] = [
      { item: 'emberstep', card: 'new', level: 1 },
      { item: 'spareParts', card: 'new', level: 1 },
      { item: 'spareParts', card: 'level', level: 2 },
    ];
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      cards.push({ item: 'emberstep', card: 'level', level });
    }
    for (const c of cards) {
      const { description } = cardText(c);
      expect(description.length, `${c.item} ${c.level}`).toBeGreaterThan(0);
      expect(
        wrappedLines(description, card.width - 2 * PADDING),
        `${c.item} ${c.level}: ${description}`,
      ).toBeLessThanOrEqual(room);
    }
  });

  it('fits Tagalong’s NEW and level cards and the Spare Parts cards (specs/012-new-weapons-2 T028)', () => {
    const card = offerCards(390, 844, 3)[0]!;
    const room = Math.floor((card.height - PADDING - DESCRIPTION_TOP) / LINE_HEIGHT);
    const cards: Card[] = [
      { item: 'tagalong', card: 'new', level: 1 },
      { item: 'spareParts', card: 'new', level: 1 },
      { item: 'spareParts', card: 'level', level: 2 },
    ];
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      cards.push({ item: 'tagalong', card: 'level', level });
    }
    for (const c of cards) {
      const { description } = cardText(c);
      expect(description.length, `${c.item} ${c.level}`).toBeGreaterThan(0);
      expect(
        wrappedLines(description, card.width - 2 * PADDING),
        `${c.item} ${c.level}: ${description}`,
      ).toBeLessThanOrEqual(room);
    }
  });
});

describe('fusion cards fit (specs/018-fusions FR-002, research.md R15)', () => {
  // OfferPanel: the 15 px description wraps at 20 px per line; the 14 px pair line, one line.
  const LINE_HEIGHT = 20;
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
  ] as const) {
    it(`fits the pair line and the description of every fusion card at ${width}×${height}`, () => {
      for (const rect of offerCards(width, height, 3)) {
        const parts = offerCardParts(rect, true);
        const pair = parts.pair!;
        expect(pair.y).toBeGreaterThanOrEqual(parts.level.y + parts.level.height);
        expect(pair.y + pair.height).toBeLessThanOrEqual(parts.description.y);
        expect(parts.description.y + parts.description.height).toBe(rect.y + rect.height - 14);
        const room = Math.floor(parts.description.height / LINE_HEIGHT);
        expect(room).toBeGreaterThanOrEqual(1);
        for (const fused of FUSED_KINDS) {
          const text = cardText({ item: fused, card: 'fusion', level: 1 });
          expect(wrappedLines(text.pair, pair.width), `${fused} pair`).toBe(1);
          expect(
            wrappedLines(text.description, parts.description.width),
            `${fused}: ${text.description}`,
          ).toBeLessThanOrEqual(room);
        }
      }
    });
  }

  it('keeps the other cards as they were', () => {
    const rect = offerCards(390, 844, 3)[0]!;
    const plain = offerCardParts(rect);
    expect(plain.pair).toBeNull();
    expect(offerCardParts(rect, true).description.y).toBe(plain.description.y + 20);
  });
});

function overlaps(a: CardRect, b: CardRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe('offerCardParts (specs/013-pixel-art research.md R9)', () => {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
  ] as const) {
    it(`puts a 32 px icon, name, level and description inside each card, apart, at ${width}×${height}`, () => {
      for (const card of offerCards(width, height, 3)) {
        const parts = offerCardParts(card);
        expect(parts.icon.width).toBe(32);
        expect(parts.icon.height).toBe(32);
        const boxes = [parts.icon, parts.name, parts.level, parts.description];
        for (const box of boxes) {
          expect(box.width).toBeGreaterThan(0);
          expect(box.height).toBeGreaterThan(0);
          expect(box.x).toBeGreaterThanOrEqual(card.x);
          expect(box.y).toBeGreaterThanOrEqual(card.y);
          expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
          expect(box.y + box.height).toBeLessThanOrEqual(card.y + card.height);
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            expect(overlaps(boxes[i]!, boxes[j]!), `parts ${i} and ${j}`).toBe(false);
          }
        }
      }
    });
  }

  it('hides the HUD slots under an offer, which crosses them at 844×390', () => {
    const slots = hudLayout(844, 390).slots.map((slot) => slot.icon);
    const cards = offerCards(844, 390, 3);
    expect(slots.some((slot) => cards.some((card) => overlaps(slot, card)))).toBe(true);
    const play = { over: false, pauseScreen: false, confirm: false, offer: false, chatOpen: false };
    expect(slotsShown(play)).toBe(true);
    expect(slotsShown({ ...play, offer: true })).toBe(false);
    expect(slotsShown({ ...play, pauseScreen: true })).toBe(false);
    expect(slotsShown({ ...play, confirm: true })).toBe(false);
    expect(slotsShown({ ...play, over: true })).toBe(false);
  });
});

describe('breatherScreen (specs/014-auto-pick-breather FR-008)', () => {
  const SIZES: [number, number][] = [
    [1280, 720],
    [390, 844],
    [844, 390],
    [640, 280],
  ];
  for (const [width, height] of SIZES) {
    it(`fits title, card, checkbox and hint at ${width}×${height}`, () => {
      const screen = breatherScreen(width, height);
      const { card, checkbox, box, label, key } = screen;
      // Title above the card, inside the top margin (the title is 38 px of reserved room).
      expect(screen.titleBottom - 38).toBeGreaterThanOrEqual(OFFER_MARGIN);
      expect(screen.titleBottom).toBeLessThan(card.y);
      expectInside([card], width, height);
      expect(checkbox.y + checkbox.height).toBeLessThanOrEqual(height - OFFER_MARGIN);
      expect(card.y + card.height).toBeLessThan(checkbox.y);
      expect(checkbox.y + checkbox.height).toBeLessThan(screen.hintTop);
      expect(screen.hintLines).toBe(width < 640 ? 2 : 1);
      expect(screen.hintTop + screen.hintLines * HINT_LINE).toBeLessThanOrEqual(
        height - OFFER_MARGIN,
      );
      expect(checkbox.width).toBeGreaterThanOrEqual(CHECKBOX_TARGET);
      expect(checkbox.height).toBeGreaterThanOrEqual(CHECKBOX_TARGET);
      expect(card.height).toBeGreaterThanOrEqual(BREATHER_CARD_MIN);
      expect(offerCardParts(card).description.height).toBeGreaterThanOrEqual(18);
      // Box, label and key inside the row, left to right, without overlap.
      for (const part of [box, label, key]) {
        expect(part.x).toBeGreaterThanOrEqual(checkbox.x);
        expect(part.y).toBeGreaterThanOrEqual(checkbox.y);
        expect(part.x + part.width).toBeLessThanOrEqual(checkbox.x + checkbox.width);
        expect(part.y + part.height).toBeLessThanOrEqual(checkbox.y + checkbox.height);
      }
      expect(box.x + box.width).toBeLessThan(label.x);
      expect(label.x + label.width).toBeLessThan(key.x);
      expect(label.width).toBeGreaterThanOrEqual(200);
      expect(CHECKBOX_LABEL_FONT).toBeGreaterThanOrEqual(12);
    });
  }
});

describe('waitingPlace (specs/021-online-coop T030)', () => {
  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
    [640, 280],
  ] as const)(
    'fits "Waiting for your friend to choose…" in two lines at %i×%i',
    (width, height) => {
      const place = waitingPlace(width, height);
      const { rect } = place;
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height);
      expect(place.size).toBeGreaterThanOrEqual(12);
      // A wide bold font: 0.62 em per character, at most two lines.
      const lineWidth = COOP_TEXT.waitingForChoice.length * place.size * 0.62;
      expect(Math.ceil(lineWidth / place.wrap)).toBeLessThanOrEqual(2);
      expect(place.x).toBe(rect.x + rect.width / 2);
    },
  );
});

describe('waitingLeave (specs/034-open-room-cases FR-006)', () => {
  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
  ] as const)('is a thumb-sized button clear of everything on the screen at %i×%i', (w, h) => {
    const { button, hint } = waitingLeave(w, h);
    expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44);
    expect(button.x).toBeGreaterThanOrEqual(0);
    expect(button.x + button.width).toBeLessThanOrEqual(w);
    // One line of 16 px under the button.
    expect(hint.y).toBeGreaterThanOrEqual(button.y + button.height);
    expect(hint.y + 24).toBeLessThanOrEqual(h);
    // "Your 30 s are used up." is centred at 0.3 of the height, at most two lines of 20 px.
    const usedUp = { x: 0, y: h * 0.3 - 36, width: w, height: 72 };
    for (const skill of ['indicator', 'button'] as const) {
      const hud = bossHudLayout(w, h, true, [], skill);
      for (const part of [...hud.avoid, runChatButton(w, h), usedUp, waitingPlace(w, h).rect]) {
        expect(rectsOverlap(button, part)).toBe(false);
      }
      for (let degrees = 0; degrees < 360; degrees += 1) {
        const angle = (degrees * Math.PI) / 180;
        const far = [w / 2 + 2000 * Math.cos(angle), h / 2 + 2000 * Math.sin(angle)] as const;
        const { x, y } = bossArrow(...far, w, h, hud.avoid)!;
        const side = 2 * BOSS_ARROW_HALF;
        const arrow = { x: x - side / 2, y: y - side / 2, width: side, height: side };
        expect(rectsOverlap(button, arrow), `${degrees}°`).toBe(false);
      }
    }
  });
});
