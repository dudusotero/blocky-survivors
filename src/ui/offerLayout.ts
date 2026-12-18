import { MENU_BUTTON_HEIGHT } from './optionsLayout';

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

/** Touch target of the auto-pick checkbox row: its height, at least a thumb (spec 007's floor). */
export const CHECKBOX_TARGET = 44;
/** Side of the drawn checkbox square. */
export const CHECKBOX_BOX = 24;
/** Side of the key chip ("B") at the row's right end. */
export const CHECKBOX_KEY = 28;
/** Font size of the checkbox label and key, in CSS px (at least spec 007's 12). */
export const CHECKBOX_LABEL_FONT = 16;
/** Least height of the Breather card: padding, icon, name and level, one description line, padding. */
export const BREATHER_CARD_MIN = 96;
/** Gap between title, card, checkbox row and hint on the Breather screen. */
export const BREATHER_GAP = 8;
/** Room reserved for the 32 px title. */
const TITLE_HEIGHT = 38;
/** Room reserved for one line of the 16 px hint. */
export const HINT_LINE = 20;
/** Below this screen width the hint wraps to two lines. */
const HINT_ONE_LINE_WIDTH = 640;
/** Room between the row's left edge and the box, and between the box and the label. */
const BOX_INSET = 10;
const LABEL_GAP = 12;

/** The Breather-alone offer screen (specs/014-auto-pick-breather research.md R5), CSS px. */
export interface BreatherScreen {
  /** y of the title's bottom edge. */
  readonly titleBottom: number;
  readonly card: CardRect;
  /** Touch rectangle of the checkbox row: the card's x and width, `CHECKBOX_TARGET` tall. */
  readonly checkbox: CardRect;
  /** The drawn box, vertically centred at the row's left. */
  readonly box: CardRect;
  /** The label's box, right of the box. */
  readonly label: CardRect;
  /** The key chip at the row's right end. */
  readonly key: CardRect;
  /** y of the hint's top edge. */
  readonly hintTop: number;
  /** Lines reserved for the hint. */
  readonly hintLines: number;
}

/**
 * Places the Breather-alone offer screen on a `width` × `height` screen: title, card, checkbox row
 * and hint stacked and centred as one block, `BREATHER_GAP` apart; the card as wide as a stacked
 * card and between `BREATHER_CARD_MIN` and a stacked card's top height, so it fits down to 640×280.
 */
export function breatherScreen(width: number, height: number): BreatherScreen {
  const hintLines = width < HINT_ONE_LINE_WIDTH ? 2 : 1;
  const hintHeight = hintLines * HINT_LINE;
  const fixed = TITLE_HEIGHT + 3 * BREATHER_GAP + CHECKBOX_TARGET + hintHeight;
  const free = height - 2 * OFFER_MARGIN - fixed;
  const cardHeight = Math.max(BREATHER_CARD_MIN, Math.min(STACKED_MAX_HEIGHT, free));
  const cardWidth = Math.min(STACKED_MAX_WIDTH, width - 2 * OFFER_MARGIN);
  const x = Math.round((width - cardWidth) / 2);
  const top = Math.max(OFFER_MARGIN, Math.round((height - (fixed + cardHeight)) / 2));
  const titleBottom = top + TITLE_HEIGHT;
  const card = { x, y: titleBottom + BREATHER_GAP, width: cardWidth, height: cardHeight };
  const checkbox = {
    x,
    y: card.y + cardHeight + BREATHER_GAP,
    width: cardWidth,
    height: CHECKBOX_TARGET,
  };
  const box = {
    x: x + BOX_INSET,
    y: checkbox.y + (CHECKBOX_TARGET - CHECKBOX_BOX) / 2,
    width: CHECKBOX_BOX,
    height: CHECKBOX_BOX,
  };
  const key = {
    x: x + cardWidth - BOX_INSET - CHECKBOX_KEY,
    y: checkbox.y + (CHECKBOX_TARGET - CHECKBOX_KEY) / 2,
    width: CHECKBOX_KEY,
    height: CHECKBOX_KEY,
  };
  const labelX = box.x + CHECKBOX_BOX + LABEL_GAP;
  const label = {
    x: labelX,
    y: checkbox.y,
    width: key.x - LABEL_GAP - labelX,
    height: CHECKBOX_TARGET,
  };
  return {
    titleBottom,
    card,
    checkbox,
    box,
    label,
    key,
    hintTop: checkbox.y + CHECKBOX_TARGET + BREATHER_GAP,
    hintLines,
  };
}

/** Whether (x, y) lies inside `rect`. */
export function inside(rect: CardRect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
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
/** Room of a fusion card's pair line (14 px text), which pushes the description down one line. */
export const PAIR_HEIGHT = 20;

/**
 * Where a card's parts go: the icon box, the name and level boxes beside it, the description box
 * under them, and a fusion card's pair line between them and the description.
 */
export interface CardParts {
  readonly icon: CardRect;
  readonly name: CardRect;
  readonly level: CardRect;
  /** A fusion card's "<weapon> + <passive>" line; null on other cards. */
  readonly pair: CardRect | null;
  readonly description: CardRect;
}

/**
 * The parts of the offer card `rect` (specs/013-pixel-art research.md R9): the 32 px icon at the
 * inner top-left corner, the name (20 px) and the level (14 px) right of it, the description under
 * them to the card's inner bottom edge. A fusion card (specs/018-fusions research.md R15) puts its
 * pair line under them and the description one line lower, so it wraps one line less. Card sizes do
 * not change with the icon or the pair line.
 */
export function offerCardParts(rect: CardRect, fusion = false): CardParts {
  const x = rect.x + CARD_PADDING;
  const y = rect.y + CARD_PADDING;
  const inner = rect.width - 2 * CARD_PADDING;
  const top = y + DESCRIPTION_TOP + (fusion ? PAIR_HEIGHT : 0);
  return {
    icon: { x, y, width: CARD_ICON, height: CARD_ICON },
    name: { x: x + TEXT_LEFT, y, width: inner - TEXT_LEFT, height: NAME_HEIGHT },
    level: { x: x + TEXT_LEFT, y: y + LEVEL_TOP, width: inner - TEXT_LEFT, height: LEVEL_HEIGHT },
    pair: fusion ? { x, y: y + DESCRIPTION_TOP, width: inner, height: PAIR_HEIGHT } : null,
    description: {
      x,
      y: top,
      width: inner,
      height: rect.y + rect.height - CARD_PADDING - top,
    },
  };
}

/** Font size of "Waiting for your friend to choose…" (specs/021-online-coop FR-005). */
export const WAITING_SIZE = 24;
/** Room for one line of it. */
const WAITING_LINE = 32;

/** Where the offer screen's waiting line goes: centred on the screen, wrapped inside the margin. */
export interface WaitingPlace {
  /** Centre of the text. */
  readonly x: number;
  readonly y: number;
  /** Wrap width. */
  readonly wrap: number;
  readonly size: number;
  /** The box the text may fill: `lines` lines of `WAITING_LINE` centred on (x, y). */
  readonly rect: CardRect;
}

/**
 * The waiting line of a held run in a room on a `width` × `height` screen: centred, wrapped to the
 * width inside `OFFER_MARGIN`, with room for two lines.
 */
export function waitingPlace(width: number, height: number): WaitingPlace {
  const wrap = Math.max(1, width - 2 * OFFER_MARGIN);
  const boxHeight = 2 * WAITING_LINE;
  return {
    x: width / 2,
    y: height / 2,
    wrap,
    size: WAITING_SIZE,
    rect: { x: OFFER_MARGIN, y: height / 2 - boxHeight / 2, width: wrap, height: boxHeight },
  };
}

/** Leave on the waiting screen: its size, and the gaps above it and above its hint. */
const LEAVE_WIDTH = 160;
const LEAVE_GAP = 16;
const LEAVE_HINT_GAP = 12;

/**
 * Leave under the waiting line, for a player whose own 30 s are used up while another still chooses
 * (specs/034-open-room-cases FR-005): the button under the room for the line's two lines, and the top
 * centre of its hint.
 */
export function waitingLeave(
  width: number,
  height: number,
): { readonly button: CardRect; readonly hint: { readonly x: number; readonly y: number } } {
  const { rect } = waitingPlace(width, height);
  const button = {
    x: Math.round((width - LEAVE_WIDTH) / 2),
    y: Math.round(rect.y + rect.height + LEAVE_GAP),
    width: LEAVE_WIDTH,
    height: MENU_BUTTON_HEIGHT,
  };
  return { button, hint: { x: width / 2, y: button.y + button.height + LEAVE_HINT_GAP } };
}
