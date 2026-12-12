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

/** The code field with Join room at its right, in a column `column` px wide. */
function fieldRow(left: number, y: number, column: number): Pick<MenuLayout, 'field' | 'join'> {
  return {
    field: { x: left, y, width: column - GAP - JOIN_WIDTH, height: MENU_BUTTON_HEIGHT },
    join: { x: left + column - JOIN_WIDTH, y, width: JOIN_WIDTH, height: MENU_BUTTON_HEIGHT },
  };
}

/** Back in the top-right corner of a short screen. */
function cornerBack(width: number): Rect {
  return {
    x: width - MENU_MARGIN - BUTTON_WIDTH,
    y: MENU_MARGIN,
    width: BUTTON_WIDTH,
    height: MENU_BUTTON_HEIGHT,
  };
}

/** The heading of a short screen, left of Back in the corner. */
function cornerHeading(back: Rect): Rect {
  return {
    x: MENU_MARGIN,
    y: MENU_MARGIN + (MENU_BUTTON_HEIGHT - SMALL_HEADING) / 2,
    width: back.x - GAP - MENU_MARGIN,
    height: SMALL_HEADING,
  };
}

/**
 * The friend menu on a `width` × `height` screen: a centred column (heading, Create room, the code
 * field beside Join room, Back, the notice line) when it fits; else Back moves to the top-right
 * corner beside the heading and the gaps tighten (a phone in landscape).
 */
export function menuLayout(width: number, height: number): MenuLayout {
  const column = Math.min(MENU_COLUMN, width - 2 * MENU_MARGIN);
  const left = Math.round((width - column) / 2);
  const regular = HEADING + GAP + 3 * MENU_BUTTON_HEIGHT + 2 * GAP + GAP + LINE;
  if (regular <= height - 2 * MENU_MARGIN) {
    const top = Math.round((height - regular) / 2);
    const createY = top + HEADING + GAP;
    const fieldY = createY + MENU_BUTTON_HEIGHT + GAP;
    const backY = fieldY + MENU_BUTTON_HEIGHT + GAP;
    return {
      heading: { rect: { x: left, y: top, width: column, height: HEADING }, size: 28 },
      create: { x: left, y: createY, width: column, height: MENU_BUTTON_HEIGHT },
      ...fieldRow(left, fieldY, column),
      back: { x: left, y: backY, width: column, height: MENU_BUTTON_HEIGHT },
      notice: {
        rect: { x: left, y: backY + MENU_BUTTON_HEIGHT + GAP, width: column, height: LINE },
        size: 16,
      },
      fieldSize: 24,
    };
  }
  // Short: Back in the top-right corner, the heading left of it, the rest under them.
  const back = cornerBack(width);
  const compact = 2 * MENU_BUTTON_HEIGHT + 2 * TIGHT_GAP + LINE;
  const below = back.y + back.height + TIGHT_GAP;
  const top = below + Math.max(0, Math.round((height - MENU_MARGIN - below - compact) / 2));
  const fieldY = top + MENU_BUTTON_HEIGHT + TIGHT_GAP;
  return {
    heading: { rect: cornerHeading(back), size: 22 },
    create: { x: left, y: top, width: column, height: MENU_BUTTON_HEIGHT },
    ...fieldRow(left, fieldY, column),
    back,
    notice: {
      rect: { x: left, y: fieldY + MENU_BUTTON_HEIGHT + TIGHT_GAP, width: column, height: LINE },
      size: 14,
    },
    fieldSize: 22,
  };
}

/** Height of a row of the list of open rooms and of the switch "Open to everyone". */
const ROW_HEIGHT = 44;
/** Rows of the list a screen should have room for; with fewer the menu takes its short form. */
const ROWS_WANTED = 3;
/** Narrowest landscape screen with the list beside the column; under it both would be too narrow. */
const BESIDE_WIDTH = 560;
/** Gap between the column and the list beside it, and the tighter one on a short screen. */
const BESIDE_GAP = 32;
/** Padding of a row and the width of its code, 20 px bold. */
const ROW_PADDING = 12;
const ROW_CODE_WIDTH = 80;
/** Widest the switch gets. */
const SWITCH_WIDTH = 320;

/** One row of the list of open rooms: its touch area and its two texts, both left-aligned. */
export interface OpenRoomRow {
  readonly rect: Rect;
  readonly code: TextBox;
  /** "1 of 4 players". */
  readonly players: TextBox;
}

/** The co-op menu with the list of open rooms (specs/033-open-rooms FR-001). */
export interface OpenMenuLayout extends MenuLayout {
  /** "Open rooms", centred in its box. */
  readonly listHeading: TextBox;
  /**
   * The list's area: every row lies in it. The text shown instead of rows wraps in it, centred and
   * from its top (like the notice), since the area can be much taller than the text.
   */
  readonly list: TextBox;
  /** As many rows as fit, from the top; the first rooms of the list go in them. */
  readonly rows: readonly OpenRoomRow[];
}

function openRoomRow(rect: Rect): OpenRoomRow {
  const codeX = rect.x + ROW_PADDING;
  const playersX = codeX + ROW_CODE_WIDTH + TIGHT_GAP;
  const line = { y: rect.y + (rect.height - LINE) / 2, height: LINE };
  return {
    rect,
    code: { rect: { x: codeX, width: ROW_CODE_WIDTH, ...line }, size: 20 },
    players: {
      rect: { x: playersX, width: rect.x + rect.width - ROW_PADDING - playersX, ...line },
      size: 16,
    },
  };
}

/** The co-op menu in its regular form or in its short one (Back in the corner, tighter gaps). */
function openMenuForm(width: number, height: number, short: boolean): OpenMenuLayout {
  const beside = width > height && width >= BESIDE_WIDTH;
  const gap = short ? TIGHT_GAP : GAP;
  const columnGap = short ? GAP : BESIDE_GAP;
  const free = width - 2 * MENU_MARGIN;
  const column = Math.min(MENU_COLUMN, beside ? Math.floor((free - columnGap) / 2) : free);
  const left = Math.round((width - (beside ? 2 * column + columnGap : column)) / 2);
  // The longest notice takes two lines, and below the column the list follows it.
  const noticeSize = short || column < 330 ? 14 : 16;
  const noticeHeight = short ? 36 : 40;
  const regularHeight = HEADING + 3 * MENU_BUTTON_HEIGHT + 4 * GAP + noticeHeight;
  const corner = cornerBack(width);
  // The heading's top in the regular form; in the short form the heading is beside Back.
  const top = beside
    ? Math.max(MENU_MARGIN, Math.round((height - regularHeight) / 2))
    : MENU_MARGIN;
  const createY = short ? corner.y + corner.height + gap : top + HEADING + gap;
  const fieldY = createY + MENU_BUTTON_HEIGHT + gap;
  const underField = fieldY + MENU_BUTTON_HEIGHT + gap;
  const noticeY = short ? underField : underField + MENU_BUTTON_HEIGHT + gap;
  const cornerBox = cornerHeading(corner);
  const row = fieldRow(left, fieldY, column);

  const listX = beside ? left + column + columnGap : left;
  // Beside the column, the list's heading is level with the menu's, or with Create room when short.
  const listHeadingY = beside ? (short ? createY : top) : noticeY + noticeHeight + gap;
  const listHeadingHeight = short ? LINE : beside ? HEADING : SMALL_HEADING;
  const listY = listHeadingY + listHeadingHeight + (beside ? gap : TIGHT_GAP);
  const listHeight = Math.max(0, height - MENU_MARGIN - listY);
  const count = Math.floor((listHeight + TIGHT_GAP) / (ROW_HEIGHT + TIGHT_GAP));
  return {
    heading: short
      ? { rect: cornerBox, size: cornerBox.width < 180 ? 16 : 22 }
      : { rect: { x: left, y: top, width: column, height: HEADING }, size: 28 },
    create: { x: left, y: createY, width: column, height: MENU_BUTTON_HEIGHT },
    ...row,
    back: short ? corner : { x: left, y: underField, width: column, height: MENU_BUTTON_HEIGHT },
    notice: {
      rect: { x: left, y: noticeY, width: column, height: noticeHeight },
      size: noticeSize,
    },
    // Four wide letters fit the field of the narrowest landscape phones too.
    fieldSize: row.field.width < 120 ? 18 : short ? 22 : 24,
    listHeading: {
      rect: { x: listX, y: listHeadingY, width: column, height: listHeadingHeight },
      size: short ? 16 : 20,
    },
    list: {
      rect: { x: listX, y: listY, width: column, height: listHeight },
      size: short ? 14 : 16,
    },
    rows: Array.from({ length: count }, (_, i) =>
      openRoomRow({
        x: listX,
        y: listY + i * (ROW_HEIGHT + TIGHT_GAP),
        width: column,
        height: ROW_HEIGHT,
      }),
    ),
  };
}

/**
 * The co-op menu with the list of open rooms (specs/033-open-rooms data-model.md "Screens"): the
 * parts of `menuLayout`, with the list beside the column on a landscape screen and below it on a
 * portrait one. When the regular form does not fit, or leaves fewer than three rows, Back moves to
 * the top-right corner and the gaps tighten. `menuLayout` stays for a relay without open rooms.
 */
export function openMenuLayout(width: number, height: number): OpenMenuLayout {
  const regular = openMenuForm(width, height, false);
  const { rect } = regular.notice;
  const fits = rect.y + rect.height <= height - MENU_MARGIN;
  return fits && regular.rows.length >= ROWS_WANTED ? regular : openMenuForm(width, height, true);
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
  /** The host's switch "Open to everyone", right above the cards; null without it. */
  readonly openSwitch: Rect | null;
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
 * cards when there is room for it, never on a narrow screen (a phone, which has no keys). With
 * `withSwitch` (the host, with a relay that knows open rooms, specs/033-open-rooms FR-002) the
 * switch takes a row above the cards; without it nothing moves.
 */
export function roomLayout(width: number, height: number, withSwitch = false): RoomLayout {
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
  const areaTop = top + MENU_BUTTON_HEIGHT + gap + (withSwitch ? ROW_HEIGHT + gap : 0);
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
  const switchWidth = Math.min(SWITCH_WIDTH, width - 2 * MENU_MARGIN);
  const openSwitch: Rect | null = withSwitch
    ? {
        x: Math.round((width - switchWidth) / 2),
        y: rects[0]!.y - gap - ROW_HEIGHT,
        width: switchWidth,
        height: ROW_HEIGHT,
      }
    : null;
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
    openSwitch,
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
