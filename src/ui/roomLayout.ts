import { HERO_KINDS } from '../core/heroes';
import type { HeroKind } from '../core/types';
import { THUMB } from './hudLayout';
import { MENU_BUTTON_HEIGHT, MENU_MARGIN, type ButtonRect } from './optionsLayout';
import { COOP_TEXT } from './text';

// Pure layout of the friend menu and the room screen (specs/021-online-coop research.md R10): every
// rectangle from the screen size, in CSS px with a top-left origin. Unit-tested at 1280×720,
// 390×844, 844×390 and 640×280 (inside the screen, nothing overlapping, buttons at least 44 × 44 px,
// text at least 12 px).

/** A rectangle in CSS px with a top-left origin. */
export type Rect = ButtonRect;

/**
 * The tags of a hero card: "P1" to "P4" for each present player who picked `kind`, in id order, with
 * "You" right after the local player's tag (specs/022-coop-revive-four FR-002).
 */
export function roomCardTags(
  players: readonly {
    readonly id: number;
    readonly tag: string;
    readonly hero: HeroKind | null;
    readonly present: boolean;
  }[],
  local: number,
  kind: HeroKind,
): string[] {
  return players
    .filter((p) => p.present && p.hero === kind)
    .flatMap((p) => (p.id === local ? [p.tag, COOP_TEXT.you] : [p.tag]));
}

/** A line of text: its box (the text is centred in it, or starts at its left when `left`) and size. */
export interface TextBox {
  readonly rect: Rect;
  readonly size: number;
}

/** Gap between rows and between buttons. */
const GAP = 16;
/** Gap on short screens. */
const TIGHT_GAP = 8;
/** Widest the friend menu's column gets. */
const MENU_COLUMN = 400;
/** Width of the Join room button. */
const JOIN_WIDTH = 140;
/** Width of the room screen's buttons (Copy link, Start, Leave) and of Back in the corner. */
const BUTTON_WIDTH = 140;
/** Line height of a 14 or 16 px text line. */
const LINE = 24;
/** Heights of the 28 px and 22 px headings. */
const HEADING = 40;
const SMALL_HEADING = 32;
/** Room cards: the tallest a stacked card and a side-by-side card get, and the least height. */
const STACKED_CARD_MAX = 96;
const SIDE_CARD_MAX = 140;
const CARD_MIN = 56;
const STACKED_CARD_WIDTH = 480;
const SIDE_CARD_WIDTH = 280;
/** Below this width the room screen's status line gets its own row above the buttons. */
const STATUS_ROW_WIDTH = 600;

/** The friend menu: heading, Create room, the code field with Join room, Back and a notice line. */
export interface MenuLayout {
  readonly heading: TextBox;
  readonly create: Rect;
  readonly field: Rect;
  readonly join: Rect;
  readonly back: Rect;
  readonly notice: TextBox;
  /** Font size of the code field's text. */
  readonly fieldSize: number;
}

/**
 * The friend menu on a `width` × `height` screen: a centred column (heading, Create room, the code
 * field beside Join room, Back, the notice line) when it fits; else Back moves to the top-right
 * corner beside the heading and the gaps tighten (a phone in landscape).
 */
export function menuLayout(width: number, height: number): MenuLayout {
  const column = Math.min(MENU_COLUMN, width - 2 * MENU_MARGIN);
  const left = Math.round((width - column) / 2);
  const fieldRow = (y: number) => ({
    field: { x: left, y, width: column - GAP - JOIN_WIDTH, height: MENU_BUTTON_HEIGHT },
    join: {
      x: left + column - JOIN_WIDTH,
      y,
      width: JOIN_WIDTH,
      height: MENU_BUTTON_HEIGHT,
    },
  });
  const regular = HEADING + GAP + 3 * MENU_BUTTON_HEIGHT + 2 * GAP + GAP + LINE;
  if (regular <= height - 2 * MENU_MARGIN) {
    const top = Math.round((height - regular) / 2);
    const createY = top + HEADING + GAP;
    const fieldY = createY + MENU_BUTTON_HEIGHT + GAP;
    const backY = fieldY + MENU_BUTTON_HEIGHT + GAP;
    return {
      heading: { rect: { x: left, y: top, width: column, height: HEADING }, size: 28 },
      create: { x: left, y: createY, width: column, height: MENU_BUTTON_HEIGHT },
      ...fieldRow(fieldY),
      back: { x: left, y: backY, width: column, height: MENU_BUTTON_HEIGHT },
      notice: {
        rect: { x: left, y: backY + MENU_BUTTON_HEIGHT + GAP, width: column, height: LINE },
        size: 16,
      },
      fieldSize: 24,
    };
  }
  // Short: Back in the top-right corner, the heading left of it, the rest under them.
  const back = {
    x: width - MENU_MARGIN - BUTTON_WIDTH,
    y: MENU_MARGIN,
    width: BUTTON_WIDTH,
    height: MENU_BUTTON_HEIGHT,
  };
  const headingLeft = MENU_MARGIN;
  const compact = 2 * MENU_BUTTON_HEIGHT + 2 * TIGHT_GAP + LINE;
  const below = back.y + back.height + TIGHT_GAP;
  const top = below + Math.max(0, Math.round((height - MENU_MARGIN - below - compact) / 2));
  const fieldY = top + MENU_BUTTON_HEIGHT + TIGHT_GAP;
  return {
    heading: {
      rect: {
        x: headingLeft,
        y: MENU_MARGIN + (MENU_BUTTON_HEIGHT - SMALL_HEADING) / 2,
        width: back.x - GAP - headingLeft,
        height: SMALL_HEADING,
      },
      size: 22,
    },
    create: { x: left, y: top, width: column, height: MENU_BUTTON_HEIGHT },
    ...fieldRow(fieldY),
    back,
    notice: {
      rect: { x: left, y: fieldY + MENU_BUTTON_HEIGHT + TIGHT_GAP, width: column, height: LINE },
      size: 14,
    },
    fieldSize: 22,
  };
}

/** One hero card of the room screen and where its parts go. */
export interface RoomCard {
  readonly hero: HeroKind;
  readonly rect: Rect;
  /** Centre of the hero's art. */
  readonly heroX: number;
  readonly heroY: number;
  /** Side of the box the hero's art is drawn in. */
  readonly heroBox: number;
  /** The hero's name, left-aligned in its box. */
  readonly name: TextBox;
  /** The "P1 You P2 P3 P4" tags line, left-aligned in its box (12 px on a narrow card). */
  readonly tags: TextBox;
}

/** The room screen: the code and Copy link, the three hero cards, the status line, Start and Leave. */
export interface RoomLayout {
  /** "Room ABCD", left-aligned in its box. */
  readonly code: TextBox;
  readonly copy: Rect;
  /** The co-op chat button, between the code and Copy link (specs/027-coop-quick-chat R11). */
  readonly chat: Rect;
  readonly cards: readonly RoomCard[];
  /** "Waiting for a friend to join" and the like, centred in its box. */
  readonly status: TextBox;
  /** The keys hint, centred in its box; null when the screen has no room for it. */
  readonly hint: TextBox | null;
  readonly start: Rect;
  readonly leave: Rect;
}

/**
 * Below this width the code's text is 22 px, so "Room ABCD" fits beside the chat button; a code of
 * wide letters, or a phone under 390 px wide, wraps it onto two lines inside the top band.
 */
const NARROW_CODE = 180;

/** Card padding and the art box. */
const CARD_PADDING = 8;
const HERO_ART = 40;
/** Below this text width a card's tags line is 12 px, so four tags and You fit (a phone in landscape). */
const NARROW_TAGS = 140;

/** Gap between the room screen's bands and cards: tighter on a short screen. */
function roomGap(height: number): number {
  return height < 480 ? TIGHT_GAP : GAP;
}

function roomCard(hero: HeroKind, rect: Rect): RoomCard {
  const x = rect.x + CARD_PADDING;
  const heroY = rect.y + rect.height / 2;
  const textX = x + HERO_ART + CARD_PADDING;
  const textWidth = rect.x + rect.width - CARD_PADDING - textX;
  const nameTop = Math.round(heroY - LINE);
  return {
    hero,
    rect,
    heroX: x + HERO_ART / 2,
    heroY,
    heroBox: HERO_ART,
    name: { rect: { x: textX, y: nameTop, width: textWidth, height: LINE }, size: 18 },
    tags: {
      rect: { x: textX, y: nameTop + LINE, width: textWidth, height: LINE },
      size: textWidth < NARROW_TAGS ? 12 : 14,
    },
  };
}

/**
 * The room screen on a `width` × `height` screen: a top band with the code at the left and the chat
 * button and Copy link at the right; a bottom band with Start and Leave at the right and the status line at their
 * left (on a narrow screen the status line takes its own row above them); the three hero cards in
 * between, stacked on a portrait screen and side by side otherwise. The keys hint sits under the
 * cards when there is room for it, never on a narrow screen (a phone, which has no keys).
 */
export function roomLayout(width: number, height: number): RoomLayout {
  const gap = roomGap(height);
  const top = MENU_MARGIN;
  const copy = {
    x: width - MENU_MARGIN - BUTTON_WIDTH,
    y: top,
    width: BUTTON_WIDTH,
    height: MENU_BUTTON_HEIGHT,
  };
  const chat = { x: copy.x - GAP - THUMB, y: top, width: THUMB, height: THUMB };
  const codeWidth = chat.x - GAP - MENU_MARGIN;
  const code: TextBox = {
    rect: {
      x: MENU_MARGIN,
      y: top + (MENU_BUTTON_HEIGHT - HEADING) / 2,
      width: codeWidth,
      height: HEADING,
    },
    size: codeWidth < NARROW_CODE ? 22 : 28,
  };
  const bottomY = height - MENU_MARGIN - MENU_BUTTON_HEIGHT;
  const leave = {
    x: width - MENU_MARGIN - BUTTON_WIDTH,
    y: bottomY,
    width: BUTTON_WIDTH,
    height: MENU_BUTTON_HEIGHT,
  };
  const start = { ...leave, x: leave.x - GAP - BUTTON_WIDTH };
  const ownRow = width < STATUS_ROW_WIDTH;
  const status: TextBox = ownRow
    ? {
        rect: {
          x: MENU_MARGIN,
          y: bottomY - gap - LINE,
          width: width - 2 * MENU_MARGIN,
          height: LINE,
        },
        size: 16,
      }
    : {
        rect: {
          x: MENU_MARGIN,
          y: bottomY + (MENU_BUTTON_HEIGHT - LINE) / 2,
          width: start.x - GAP - MENU_MARGIN,
          height: LINE,
        },
        size: 16,
      };
  const areaTop = top + MENU_BUTTON_HEIGHT + gap;
  const areaBottom = (ownRow ? status.rect.y : bottomY) - gap;
  // The hint takes a line under the cards when the cards keep their least height with it.
  const count = HERO_KINDS.length;
  const portrait = height > width;
  const cardsNeed = portrait ? count * CARD_MIN + (count - 1) * gap : CARD_MIN;
  const withHint = !ownRow && areaBottom - areaTop - LINE - gap >= cardsNeed;
  const cardsBottom = withHint ? areaBottom - LINE - gap : areaBottom;
  const free = cardsBottom - areaTop;
  const rects: Rect[] = [];
  if (portrait) {
    const cardWidth = Math.min(STACKED_CARD_WIDTH, width - 2 * MENU_MARGIN);
    const cardHeight = Math.max(
      CARD_MIN,
      Math.min(STACKED_CARD_MAX, Math.floor((free - (count - 1) * gap) / count)),
    );
    const x = Math.round((width - cardWidth) / 2);
    const y0 =
      areaTop + Math.max(0, Math.round((free - (count * cardHeight + (count - 1) * gap)) / 2));
    for (let i = 0; i < count; i++) {
      rects.push({ x, y: y0 + i * (cardHeight + gap), width: cardWidth, height: cardHeight });
    }
  } else {
    const cardWidth = Math.min(
      SIDE_CARD_WIDTH,
      Math.floor((width - 2 * MENU_MARGIN - (count - 1) * GAP) / count),
    );
    const cardHeight = Math.max(CARD_MIN, Math.min(SIDE_CARD_MAX, free));
    const x0 = Math.round((width - (count * cardWidth + (count - 1) * GAP)) / 2);
    const y = areaTop + Math.max(0, Math.round((free - cardHeight) / 2));
    for (let i = 0; i < count; i++) {
      rects.push({ x: x0 + i * (cardWidth + GAP), y, width: cardWidth, height: cardHeight });
    }
  }
  const lastCard = rects[rects.length - 1]!;
  const hint: TextBox | null = withHint
    ? {
        rect: {
          x: MENU_MARGIN,
          y: lastCard.y + lastCard.height + gap,
          width: width - 2 * MENU_MARGIN,
          height: LINE,
        },
        size: 14,
      }
    : null;
  return {
    code,
    copy,
    chat,
    cards: HERO_KINDS.map((hero, i) => roomCard(hero, rects[i]!)),
    status,
    hint,
    start,
    leave,
  };
}

/**
 * The band of the room screen the chat list is centred in (specs/027-coop-quick-chat R11): between
 * the top band and the bottom band, or the status line where it has its own row above the buttons.
 */
export function roomChatArea(width: number, height: number, room: RoomLayout): Rect {
  const gap = roomGap(height);
  const top = room.copy.y + room.copy.height + gap;
  const bottom = Math.min(room.start.y, room.status.rect.y) - gap;
  return { x: 0, y: top, width, height: bottom - top };
}

/** Index of the rectangle under (x, y), or -1. */
export function rectAt(rects: readonly Rect[], x: number, y: number): number {
  return rects.findIndex((r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height);
}
