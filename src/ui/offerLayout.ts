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

/** Space between a card's edge and its content. */
export const CARD_PADDING = 14;
/** Side of a card's item icon: the 32 px art at one pixel per CSS pixel. */
export const CARD_ICON = 32;
/** Room the name and level start right of the icon's left edge (the icon and a gap of 8). */
const TEXT_LEFT = 40;
/** The level line's offset under the name's top. */
const LEVEL_TOP = 26;
/** The description's offset under the content's top: below the icon, name and level. */
const DESCRIPTION_TOP = 50;
const NAME_HEIGHT = 24;
const LEVEL_HEIGHT = 18;

/** Where a card's parts go: the icon box, the name and level boxes beside it, the description box under them. */
export interface CardParts {
  readonly icon: CardRect;
  readonly name: CardRect;
  readonly level: CardRect;
  readonly description: CardRect;
}

/**
 * The parts of the offer card `rect` (specs/013-pixel-art research.md R9): the 32 px icon at the
 * inner top-left corner, the name (20 px) and the level (14 px) right of it, the description under
 * them to the card's inner bottom edge. Card sizes do not change with the icon.
 */
export function offerCardParts(rect: CardRect): CardParts {
  const x = rect.x + CARD_PADDING;
  const y = rect.y + CARD_PADDING;
  const inner = rect.width - 2 * CARD_PADDING;
  return {
    icon: { x, y, width: CARD_ICON, height: CARD_ICON },
    name: { x: x + TEXT_LEFT, y, width: inner - TEXT_LEFT, height: NAME_HEIGHT },
    level: { x: x + TEXT_LEFT, y: y + LEVEL_TOP, width: inner - TEXT_LEFT, height: LEVEL_HEIGHT },
    description: {
      x,
      y: y + DESCRIPTION_TOP,
      width: inner,
      height: rect.y + rect.height - CARD_PADDING - (y + DESCRIPTION_TOP),
    },
  };
}
