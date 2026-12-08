/** A card of the offer screen, in CSS pixels with a top-left origin. */
export interface CardRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Space kept free around the cards, in CSS pixels. */
export const OFFER_MARGIN = 16;
/** Least card height: large enough for a thumb. */
export const CARD_MIN_HEIGHT = 56;
const GAP = 16;
/** Room above the cards for the title and below them for the hint. */
const RESERVED = 64;
const STACKED_MAX_WIDTH = 480;
const STACKED_MAX_HEIGHT = 120;
const SIDE_MAX_WIDTH = 280;
const SIDE_MAX_HEIGHT = 140;

/**
 * Rectangles of `count` offer cards on a `width` × `height` screen: stacked vertically when the
 * screen is taller than wide, side by side otherwise; centred, inside the margin, at least
 * `CARD_MIN_HEIGHT` tall.
 */
export function offerCards(width: number, height: number, count: number): CardRect[] {
  if (count <= 0) return [];
  const freeWidth = width - 2 * OFFER_MARGIN;
  const freeHeight = height - 2 * OFFER_MARGIN - 2 * RESERVED;
  const gaps = (count - 1) * GAP;
  const cards: CardRect[] = [];
  if (height > width) {
    const cardWidth = Math.min(STACKED_MAX_WIDTH, freeWidth);
    const cardHeight = Math.max(
      CARD_MIN_HEIGHT,
      Math.min(STACKED_MAX_HEIGHT, Math.floor((freeHeight - gaps) / count)),
    );
    const x = Math.round((width - cardWidth) / 2);
    const top = Math.round((height - (count * cardHeight + gaps)) / 2);
    for (let i = 0; i < count; i++) {
      cards.push({ x, y: top + i * (cardHeight + GAP), width: cardWidth, height: cardHeight });
    }
  } else {
    const cardWidth = Math.min(SIDE_MAX_WIDTH, Math.floor((freeWidth - gaps) / count));
    const cardHeight = Math.max(CARD_MIN_HEIGHT, Math.min(SIDE_MAX_HEIGHT, freeHeight));
    const left = Math.round((width - (count * cardWidth + gaps)) / 2);
    const y = Math.round((height - cardHeight) / 2);
    for (let i = 0; i < count; i++) {
      cards.push({ x: left + i * (cardWidth + GAP), y, width: cardWidth, height: cardHeight });
    }
  }
  return cards;
}

/** Index of the card under (x, y), or -1. */
export function cardAt(cards: readonly CardRect[], x: number, y: number): number {
  return cards.findIndex((c) => x >= c.x && x <= c.x + c.width && y >= c.y && y <= c.y + c.height);
}
