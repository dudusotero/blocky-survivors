import { HERO_KINDS } from '../core/heroes';
import type { HeroKind } from '../core/types';
import { offerCards, OFFER_MARGIN } from './offerLayout';
import {
  MENU_BUTTON_HEIGHT,
  MENU_MARGIN,
  selectOptionsButton,
  selectTitleSpan,
  type ButtonRect,
} from './optionsLayout';
import { COOP_TEXT, HERO_TEXT, TEXT } from './text';

/** A rectangle in CSS pixels with a top-left origin. */
export type Rect = ButtonRect;

/**
 * The drawn size of `text` at `size` px (bold or not), wrapped to `wrapWidth` when given. The
 * select backs it with a Phaser text object; tests use a fixed-width text model.
 */
export type Measure = (
  text: string,
  size: number,
  bold: boolean,
  wrapWidth?: number,
) => { readonly width: number; readonly height: number };

/**
 * Room for the hero at the top left of a card in the regular layout: the side of the largest hero
 * square spec 007 laid the select out with (Brick's 40), kept so the layout does not move.
 */
export const HERO_BOX = 40;
/**
 * Side of the box the hero is drawn in, centred on it: spec 007's sweep of the spinning 40 px square
 * (ceil(40 × √2)), kept as a literal now that the heroes are art; every hero frame fits in it
 * (specs/013-pixel-art research.md R8).
 */
export const HERO_SWEEP = 57;
/** Smallest the title gets when it must make room for the Options button in the corner. */
export const TITLE_MIN_SIZE = 16;
/** Size of the Options label (bold). */
export const OPTIONS_LABEL_SIZE = 20;

/** A text as the select draws it: its font size, weight, wrap width and drawn rectangle. */
export interface SelectText {
  readonly size: number;
  readonly bold: boolean;
  /** Wrap width, or null when the text is not wrapped. */
  readonly wrap: number | null;
  readonly rect: Rect;
}

export interface SelectCardLayout {
  readonly hero: HeroKind;
  /** The card (its touch area). */
  readonly rect: Rect;
  /** Centre of the hero square. */
  readonly heroX: number;
  readonly heroY: number;
  /** Box the hero square covers at any angle, centred on it. */
  readonly sweep: Rect;
  readonly name: SelectText;
  /** Beside the hero, under the name (specs/029-hero-skills FR-005). */
  readonly skill: SelectText;
  readonly weapon: SelectText;
  readonly passive: SelectText;
  /** Smallest rectangle holding the sweep box and the four texts. */
  readonly content: Rect;
}

/** Where each part of the character select goes (data-model.md `SelectLayout`). */
export interface SelectLayout {
  readonly mode: 'regular' | 'compact';
  /** The title, drawn with its bottom centre at (x, bottom). */
  readonly title: SelectText & { readonly x: number; readonly bottom: number };
  /** The hint, drawn with its top centre at (x, y). */
  readonly hint: SelectText & { readonly x: number; readonly y: number };
  readonly options: { readonly rect: Rect; readonly labelSize: number };
  /**
   * The Play with a friend button (specs/021-online-coop FR-001), shown only when a relay address
   * is known; null otherwise.
   */
  readonly friend: { readonly rect: Rect; readonly labelSize: number } | null;
  /** Dash, Brick, Orbit. */
  readonly cards: readonly SelectCardLayout[];
}

/** Least room between a card's top and the name, when a wrapped skill line pushes the name up. */
const CARD_TOP_GAP = 2;
/** Gap between the weapon and passive lines (specs/029-hero-skills research.md R9). */
const PASSIVE_GAP = 1;

const REGULAR_PADDING = 14;
const REGULAR_LINE_GAP = 6;
const REGULAR_NAME_GAP = 12;
const REGULAR_NAME_SIZE = 20;
const REGULAR_LINE_SIZE = 14;
const REGULAR_HINT_SIZE = 16;
const REGULAR_HINT_GAP = 16;
const REGULAR_TITLE_GAP = 16;

const COMPACT_OPTIONS = { width: 140, height: 44 } as const;
const COMPACT_TITLE_SIZE = 28;
const COMPACT_CARD_GAP = 12;
const COMPACT_CARD_MAX_WIDTH = 280;
const COMPACT_CARD_MAX_HEIGHT = 140;
const COMPACT_PADDING = 8;
const COMPACT_NAME_GAP = 6;
const COMPACT_WEAPON_GAP = 4;
const COMPACT_HINT_GAP = 6;
/** Top of the space for the cards and hint: under the band of the title and Options button. */
const COMPACT_TOP = MENU_MARGIN + COMPACT_OPTIONS.height + 8;
const COMPACT_BOTTOM_MARGIN = 8;
/** Card line and hint sizes tried in order; names are 4 px larger. */
const COMPACT_STEPS = [14, 13, 12] as const;
/** Widest and narrowest the Play with a friend button gets, and its label sizes. */
const FRIEND_WIDTH = 220;
const FRIEND_MIN_WIDTH = 180;
const FRIEND_LABEL_SIZES = [20, 18, 16] as const;
const FRIEND_LABEL_MIN = 14;
/** Gap between the friend and Options buttons, and room around the friend label. */
const BUTTON_GAP = 16;
const LABEL_PADDING = 16;
/** Width of the Options button (optionsLayout's select button). */
const OPTIONS_WIDTH = 140;

/** The largest label size whose "Play with a friend" fits a button `width` wide. */
function friendLabelSize(measure: Measure, width: number): number {
  for (const size of FRIEND_LABEL_SIZES) {
    if (measure(COOP_TEXT.playWithFriend, size, true).width <= width - LABEL_PADDING) return size;
  }
  return FRIEND_LABEL_MIN;
}

/** The friend button `width` × `height` at (x, y) with the label size that fits it. */
function friendButton(
  measure: Measure,
  x: number,
  y: number,
  width: number,
  height: number = MENU_BUTTON_HEIGHT,
): NonNullable<SelectLayout['friend']> {
  return {
    rect: { x, y, width, height },
    labelSize: friendLabelSize(measure, width),
  };
}

/** The friend button in the top band, left of Options in the top-right corner. */
function cornerFriend(measure: Measure, options: Rect): NonNullable<SelectLayout['friend']> {
  const x = options.x - BUTTON_GAP - FRIEND_MIN_WIDTH;
  return friendButton(measure, x, options.y, FRIEND_MIN_WIDTH, options.height);
}

/** The corner Options button of `width` (optionsLayout's corner place). */
function cornerOptions(width: number): Rect {
  return {
    x: width - MENU_MARGIN - OPTIONS_WIDTH,
    y: MENU_MARGIN,
    width: OPTIONS_WIDTH,
    height: MENU_BUTTON_HEIGHT,
  };
}

/**
 * The Options and friend buttons under the hint ending at `top`: side by side and centred when they
 * fit across, else stacked (Options first) when they fit above the bottom margin, else both in the
 * top band (the friend button left of Options in the corner).
 */
function regularButtons(
  measure: Measure,
  width: number,
  height: number,
  top: number,
): { options: Rect; friend: NonNullable<SelectLayout['friend']> } {
  const y = top + BUTTON_GAP;
  const bottom = height - MENU_MARGIN;
  const free = width - 2 * MENU_MARGIN;
  const friendWidth = Math.min(FRIEND_WIDTH, free - BUTTON_GAP - OPTIONS_WIDTH);
  if (friendWidth >= FRIEND_MIN_WIDTH && y + MENU_BUTTON_HEIGHT <= bottom) {
    const left = Math.round((width - (friendWidth + BUTTON_GAP + OPTIONS_WIDTH)) / 2);
    return {
      friend: friendButton(measure, left, y, friendWidth),
      options: {
        x: left + friendWidth + BUTTON_GAP,
        y,
        width: OPTIONS_WIDTH,
        height: MENU_BUTTON_HEIGHT,
      },
    };
  }
  const stackedWidth = Math.min(FRIEND_WIDTH, free);
  const second = y + MENU_BUTTON_HEIGHT + BUTTON_GAP;
  if (second + MENU_BUTTON_HEIGHT <= bottom) {
    return {
      options: {
        x: Math.round((width - OPTIONS_WIDTH) / 2),
        y,
        width: OPTIONS_WIDTH,
        height: MENU_BUTTON_HEIGHT,
      },
      friend: friendButton(measure, Math.round((width - stackedWidth) / 2), second, stackedWidth),
    };
  }
  const options = cornerOptions(width);
  return { options, friend: cornerFriend(measure, options) };
}

function text(
  measure: Measure,
  value: string,
  size: number,
  bold: boolean,
  wrap: number | null,
  place: (width: number, height: number) => { x: number; y: number },
): SelectText {
  const drawn = measure(value, size, bold, wrap ?? undefined);
  const { x, y } = place(drawn.width, drawn.height);
  return { size, bold, wrap, rect: { x, y, width: drawn.width, height: drawn.height } };
}

/** Smallest rectangle holding every one of `rects`. */
export function unionRect(rects: readonly Rect[]): Rect {
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** A centred title with its bottom at `bottom`, shrinking from `size` to fit a span when given. */
function title(measure: Measure, size: number, x: number, bottom: number): SelectLayout['title'] {
  const t = text(measure, TEXT.title, size, true, null, (w, h) => ({
    x: x - w / 2,
    y: bottom - h,
  }));
  return { ...t, x, bottom };
}

function shrinkTitle(
  measure: Measure,
  start: number,
  span: { readonly left: number; readonly right: number },
): number {
  let size = start;
  while (measure(TEXT.title, size, true).width > span.right - span.left && size > TITLE_MIN_SIZE) {
    size -= 2;
  }
  return size;
}

function hint(measure: Measure, width: number, y: number, size: number): SelectLayout['hint'] {
  const x = width / 2;
  const wrap = Math.max(1, width - 2 * OFFER_MARGIN);
  const t = text(measure, TEXT.selectHint, size, false, wrap, (w) => ({ x: x - w / 2, y }));
  return { ...t, x, y };
}

interface CardStyle {
  readonly padding: number;
  /** Side of the box at the top left the hero square is centred in. */
  readonly box: number;
  readonly nameGap: number;
  readonly nameSize: number;
  readonly lineSize: number;
  /** Gap between the hero's box and the weapon line. */
  readonly weaponGap: number;
}

function card(measure: Measure, hero: HeroKind, rect: Rect, style: CardStyle): SelectCardLayout {
  const x = rect.x + style.padding;
  const y = rect.y + style.padding;
  const textWidth = Math.max(1, rect.width - 2 * style.padding);
  const heroX = x + style.box / 2;
  const heroY = y + style.box / 2;
  const sweep: Rect = {
    x: heroX - HERO_SWEEP / 2,
    y: heroY - HERO_SWEEP / 2,
    width: HERO_SWEEP,
    height: HERO_SWEEP,
  };
  const words = HERO_TEXT[hero];
  // The name and the skill line are one block beside the hero, centred on it; a skill line that
  // wraps takes the room above the hero, then pushes the weapon line down (research.md R9).
  const besideX = x + style.box + style.nameGap;
  // Half the padding on its right keeps Orbit's line whole at 1280×720 with Segoe UI (204 px wide).
  const besideWidth = Math.max(1, rect.x + rect.width - style.padding / 2 - besideX);
  const nameHeight = measure(words.name, style.nameSize, true).height;
  const skillHeight = measure(words.skill, style.lineSize, false, besideWidth).height;
  const blockTop = Math.max(rect.y + CARD_TOP_GAP, heroY - (nameHeight + skillHeight) / 2);
  const blockBottom = blockTop + nameHeight + skillHeight;
  const name = text(measure, words.name, style.nameSize, true, null, () => ({
    x: besideX,
    y: blockTop,
  }));
  const skill = text(measure, words.skill, style.lineSize, false, besideWidth, () => ({
    x: besideX,
    y: blockTop + nameHeight,
  }));
  const weapon = text(measure, words.weapon, style.lineSize, false, textWidth, () => ({
    x,
    y: Math.max(blockBottom, y + style.box + style.weaponGap),
  }));
  const passive = text(measure, words.passive, style.lineSize, false, textWidth, () => ({
    x,
    y: weapon.rect.y + weapon.rect.height + PASSIVE_GAP,
  }));
  const content = unionRect([sweep, name.rect, skill.rect, weapon.rect, passive.rect]);
  return { hero, rect, heroX, heroY, sweep, name, skill, weapon, passive, content };
}

/** Today's (v0.6.0) select: the level-up offer's cards, the hint under them, Options under it. */
function regularLayout(
  width: number,
  height: number,
  measure: Measure,
  withFriend: boolean,
): SelectLayout {
  const rects = offerCards(width, height, HERO_KINDS.length);
  const first = rects[0]!;
  const last = rects[rects.length - 1]!;
  const hintPart = hint(measure, width, last.y + last.height + REGULAR_HINT_GAP, REGULAR_HINT_SIZE);
  const hintBottom = hintPart.y + hintPart.rect.height;
  const buttons = withFriend ? regularButtons(measure, width, height, hintBottom) : null;
  const optionsRect = buttons?.options ?? selectOptionsButton(width, height, hintBottom);
  const friend = buttons?.friend ?? null;
  // In the top band the title keeps clear of the leftmost corner button.
  const corner = friend !== null && friend.rect.y === MENU_MARGIN ? friend.rect : optionsRect;
  // The title is centred on the screen; when that would run under the Options button in the
  // corner (a short screen), it is centred in the width left of the button and shrinks to fit.
  const start = Math.round(Math.max(28, Math.min(48, width * 0.06)));
  const bottom = first.y - REGULAR_TITLE_GAP;
  let titlePart = title(measure, start, width / 2, bottom);
  const r = titlePart.rect;
  const overlaps = r.x + r.width > corner.x && r.y < corner.y + corner.height && corner.y < bottom;
  if (overlaps) {
    const span = selectTitleSpan(width, corner);
    const size = shrinkTitle(measure, start, span);
    titlePart = title(measure, size, (span.left + span.right) / 2, bottom);
  }
  const style: CardStyle = {
    padding: REGULAR_PADDING,
    box: HERO_BOX,
    nameGap: REGULAR_NAME_GAP,
    nameSize: REGULAR_NAME_SIZE,
    lineSize: REGULAR_LINE_SIZE,
    weaponGap: REGULAR_LINE_GAP,
  };
  return {
    mode: 'regular',
    title: titlePart,
    hint: hintPart,
    options: { rect: optionsRect, labelSize: OPTIONS_LABEL_SIZE },
    friend,
    cards: HERO_KINDS.map((hero, i) => card(measure, hero, rects[i]!, style)),
  };
}

/** Short landscape (research.md R3): Options and title in one band, cards and hint under them. */
function compactLayout(
  width: number,
  height: number,
  measure: Measure,
  step: number,
  withFriend: boolean,
): SelectLayout {
  const optionsRect: Rect = {
    x: width - MENU_MARGIN - COMPACT_OPTIONS.width,
    y: MENU_MARGIN,
    width: COMPACT_OPTIONS.width,
    height: COMPACT_OPTIONS.height,
  };
  const friend = withFriend ? cornerFriend(measure, optionsRect) : null;
  const span = selectTitleSpan(width, friend?.rect ?? optionsRect);
  const titleSize = shrinkTitle(measure, COMPACT_TITLE_SIZE, span);
  const titleHeight = measure(TEXT.title, titleSize, true).height;
  const titlePart = title(
    measure,
    titleSize,
    (span.left + span.right) / 2,
    optionsRect.y + optionsRect.height / 2 + titleHeight / 2,
  );

  const count = HERO_KINDS.length;
  const gaps = (count - 1) * COMPACT_CARD_GAP;
  const cardWidth = Math.min(
    COMPACT_CARD_MAX_WIDTH,
    Math.floor((width - 2 * MENU_MARGIN - gaps) / count),
  );
  const hintHeight = measure(
    TEXT.selectHint,
    step,
    false,
    Math.max(1, width - 2 * OFFER_MARGIN),
  ).height;
  const space = height - COMPACT_BOTTOM_MARGIN - COMPACT_TOP;
  const free = Math.floor(space - COMPACT_HINT_GAP - hintHeight);
  const style: CardStyle = {
    padding: COMPACT_PADDING,
    box: HERO_SWEEP,
    nameGap: COMPACT_NAME_GAP,
    nameSize: step + 4,
    lineSize: step,
    weaponGap: COMPACT_WEAPON_GAP,
  };
  const left = Math.round((width - (count * cardWidth + gaps)) / 2);
  const place = (top: number, cardHeight: number): SelectCardLayout[] =>
    HERO_KINDS.map((hero, i) =>
      card(
        measure,
        hero,
        {
          x: left + i * (cardWidth + COMPACT_CARD_GAP),
          y: top,
          width: cardWidth,
          height: cardHeight,
        },
        style,
      ),
    );
  // Cards are at most 140 px tall, unless a card's text needs more on a narrow screen (wide device
  // font): then they grow to hold it, as far as the free height allows.
  const needed = Math.max(
    ...place(0, 0).map((c) => Math.ceil(c.content.y + c.content.height) + COMPACT_PADDING),
  );
  const cardHeight = Math.min(free, Math.max(COMPACT_CARD_MAX_HEIGHT, needed));
  const block = cardHeight + COMPACT_HINT_GAP + hintHeight;
  const top = COMPACT_TOP + Math.max(0, Math.round((space - block) / 2));
  const cards = place(top, cardHeight);
  return {
    mode: 'compact',
    title: titlePart,
    hint: hint(measure, width, top + cardHeight + COMPACT_HINT_GAP, step),
    options: { rect: optionsRect, labelSize: OPTIONS_LABEL_SIZE },
    friend,
    cards,
  };
}

function insideRect(inner: Rect, outer: Rect): boolean {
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

/**
 * Whether a select layout fits a `width` × `height` screen: every rectangle inside the screen; the
 * title, hint, Options button and cards pairwise apart; each card's content inside its card.
 */
export function selectFits(layout: SelectLayout, width: number, height: number): boolean {
  const screen: Rect = { x: 0, y: 0, width, height };
  const parts = [
    layout.title.rect,
    layout.hint.rect,
    layout.options.rect,
    ...(layout.friend === null ? [] : [layout.friend.rect]),
    ...layout.cards.map((c) => c.rect),
  ];
  if (!parts.every((r) => insideRect(r, screen))) return false;
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      if (!apart(parts[i]!, parts[j]!)) return false;
    }
  }
  return layout.cards.every((c) => insideRect(c.content, c.rect));
}

/**
 * Lays out the character select on a `width` × `height` screen. Portrait screens and landscape
 * screens where it fits keep the regular (v0.6.0) layout; other landscape screens get the compact
 * one, with the largest text step whose layout fits (12 px when none does). With `withFriend` (a
 * relay address is known, specs/021-online-coop FR-001) the Play with a friend button joins Options.
 */
export function selectLayout(
  width: number,
  height: number,
  measure: Measure,
  withFriend = false,
): SelectLayout {
  const regular = regularLayout(width, height, measure, withFriend);
  if (height > width || selectFits(regular, width, height)) return regular;
  let compact = compactLayout(width, height, measure, COMPACT_STEPS[0], withFriend);
  for (const step of COMPACT_STEPS) {
    compact = compactLayout(width, height, measure, step, withFriend);
    if (selectFits(compact, width, height)) break;
  }
  return compact;
}
