import type { ListedRoom } from '../net/protocol';
import { rectAt, type OpenRoomRow } from './roomLayout';

/**
 * Keys and presses on the co-op menu's list of open rooms (specs/033-open-rooms FR-001), pure. The
 * list changes under the player's hand, so both the highlight and a press hold a room's code, never
 * a row number. `drawn` is always the rooms on the screen: the first ones, as many as there are rows.
 */

/** The highlighted room's code, or null: none, as when the menu opens. */
export type ListHighlight = string | null;

/** The highlight once the list has changed: it stays with its room and goes when the room is no longer drawn. */
export function keepHighlight(
  highlight: ListHighlight,
  drawn: readonly ListedRoom[],
): ListHighlight {
  return drawn.some((room) => room.code === highlight) ? highlight : null;
}

/**
 * The highlight after Down (`step` 1) or Up (`step` -1). With none, Down takes the first row. Down
 * stays on the last row; Up from the first row leaves none, so that Enter creates a room again.
 */
export function moveHighlight(
  highlight: ListHighlight,
  step: 1 | -1,
  drawn: readonly ListedRoom[],
): ListHighlight {
  const index = drawn.findIndex((room) => room.code === highlight);
  const next = Math.min(drawn.length - 1, Math.max(-1, index + step));
  return drawn[next]?.code ?? null;
}

/** What Enter does on the co-op menu. */
export type MenuEnterAction =
  | { readonly action: 'joinRoom'; readonly code: string }
  | { readonly action: 'joinTyped' }
  | { readonly action: 'create' };

/**
 * Enter on the co-op menu: with letters in the code field it joins the typed code, else it joins the
 * highlighted room, and with no highlight it creates a room.
 */
export function menuEnter(
  field: string,
  highlight: ListHighlight,
  drawn: readonly ListedRoom[],
): MenuEnterAction {
  if (field.length > 0) return { action: 'joinTyped' };
  const code = keepHighlight(highlight, drawn);
  return code === null ? { action: 'create' } : { action: 'joinRoom', code };
}

/** The code of the room whose row is under (x, y), or null: what a press begins on. */
export function roomAt(
  rows: readonly OpenRoomRow[],
  drawn: readonly ListedRoom[],
  x: number,
  y: number,
): string | null {
  const index = rectAt(
    rows.map((row) => row.rect),
    x,
    y,
  );
  return drawn[index]?.code ?? null;
}

/**
 * The room a press that began on `pressed` joins when it is released inside the list's area: that
 * room, wherever its row is now, or null when it has left `list`, the whole list (a room pushed below
 * the last row still counts). A release outside the area is the scene's to drop, as on a button.
 */
export function releasedRoom(pressed: string, list: readonly ListedRoom[]): string | null {
  return list.some((room) => room.code === pressed) ? pressed : null;
}
