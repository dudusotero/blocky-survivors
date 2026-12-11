import { CHAT_COUNT } from './text';
import { HUD_MARGIN, hudLayout, THUMB } from './hudLayout';
import { rectContains, type ButtonRect } from './optionsLayout';

/**
 * Where the co-op chat button and list sit (specs/027-coop-quick-chat research.md R6): the in-run
 * button right-aligned with the pause button, 8 px under the run timer; the list of eight messages
 * centred at the bottom of the screen (or, on the room screen, in the band the scene gives), four
 * columns of two rows on a landscape screen and two columns of four rows on a portrait one. Pure,
 * unit-tested at phone and desktop sizes.
 */

/** Height of a list item, its text size and the gap between items. */
export const CHAT_ITEM_HEIGHT = 44;
export const CHAT_TEXT_SIZE = 14;
const CHAT_GAP = 6;
/** Widest a list item gets. */
const CHAT_ITEM_MAX_WIDTH = 160;
/** Room kept under the list in a run, and on each side of it. */
const CHAT_MARGIN = 16;
/** Gap between the run timer and the chat button under it. */
const BUTTON_GAP = 8;

/** One message of the list: its preset id and its box. */
export interface ChatItemRect {
  readonly id: number;
  readonly rect: ButtonRect;
}

/** The in-run chat button: 56 × 56 px, right-aligned with the pause button, 8 px under the timer. */
export function runChatButton(width: number, height: number): ButtonRect {
  const timer = hudLayout(width, height).timer;
  return {
    x: width - HUD_MARGIN - THUMB,
    y: timer.y + timer.height + BUTTON_GAP,
    width: THUMB,
    height: THUMB,
  };
}

/** Columns of the list: four on a screen at least as wide as tall, else two. */
export function chatColumns(width: number, height: number): number {
  return width >= height ? 4 : 2;
}

/**
 * The eight list items in id order, row by row. With no `area` (a run) the grid is centred
 * horizontally and sits 16 px above the screen's bottom; with an `area` (the room screen) it is
 * centred in it.
 */
export function chatList(
  width: number,
  height: number,
  area: ButtonRect | null = null,
): ChatItemRect[] {
  const box = area ?? { x: 0, y: 0, width, height };
  const columns = chatColumns(width, height);
  const rows = CHAT_COUNT / columns;
  const itemWidth = Math.floor(
    Math.min(
      CHAT_ITEM_MAX_WIDTH,
      (box.width - 2 * CHAT_MARGIN - (columns - 1) * CHAT_GAP) / columns,
    ),
  );
  const gridWidth = columns * itemWidth + (columns - 1) * CHAT_GAP;
  const gridHeight = rows * CHAT_ITEM_HEIGHT + (rows - 1) * CHAT_GAP;
  const left = Math.round(box.x + (box.width - gridWidth) / 2);
  const top =
    area === null
      ? height - CHAT_MARGIN - gridHeight
      : Math.round(box.y + (box.height - gridHeight) / 2);
  return Array.from({ length: CHAT_COUNT }, (_, id) => ({
    id,
    rect: {
      x: left + (id % columns) * (itemWidth + CHAT_GAP),
      y: top + Math.floor(id / columns) * (CHAT_ITEM_HEIGHT + CHAT_GAP),
      width: itemWidth,
      height: CHAT_ITEM_HEIGHT,
    },
  }));
}

/** The list item under (x, y), or null. */
export function chatItemAt(items: readonly ChatItemRect[], x: number, y: number): number | null {
  for (const item of items) {
    const r = item.rect;
    if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) return item.id;
  }
  return null;
}

/** What a chat press acts on: the chat button or a message of the open list, by its preset id. */
export type ChatTarget = 'button' | number;

/**
 * The target under (x, y), or null: an item of `items` (empty while the list is closed) before the
 * button, since on a very short screen the list is drawn over the button.
 */
export function chatTargetAt(
  button: ButtonRect,
  items: readonly ChatItemRect[],
  x: number,
  y: number,
): ChatTarget | null {
  return chatItemAt(items, x, y) ?? (rectContains(button, x, y) ? 'button' : null);
}
