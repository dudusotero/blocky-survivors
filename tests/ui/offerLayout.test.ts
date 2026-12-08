import { describe, expect, it } from 'vitest';
import {
  CARD_MIN_HEIGHT,
  cardAt,
  OFFER_MARGIN,
  offerCards,
  type CardRect,
} from '../../src/ui/offerLayout';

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
