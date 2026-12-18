import type { CoopView } from '../net/coop';
import type { ListedRoom } from '../net/protocol';
import { rectAt, type OpenRoomRow } from './roomLayout';

/**
 * Keys and presses on the co-op menu's list of open rooms (specs/033-open-rooms FR-001,
 * specs/034-open-room-cases FR-001 to FR-003), pure. The
 * list changes under the player's hand, so both the highlight and a press hold a room's code, never
 * a row number. `drawn` is always the rooms on the screen: the first ones, as many as there are rows.
 */

/** The highlighted room's code, or null: none, as when the menu opens. */
export type ListHighlight = string | null;

/** What is chosen on the list (specs/034-open-room-cases FR-003). */
export interface ListSelection {
  readonly code: ListHighlight;
  /**
   * The room whose highlight went with its row, until the player does something else: the next Enter
   * says so instead of creating a room, and the highlight comes back with the room.
   */
  readonly lost: ListHighlight;
}

/** Nothing highlighted or lost, as when the menu opens. */
export const NO_SELECTION: ListSelection = { code: null, lost: null };

/**
 * The selection once the list has changed: the highlight stays with its room, is lost when the room
 * is no longer drawn, for whatever reason, and comes back when the room is drawn again.
 */
export function keepSelection(
  selection: ListSelection,
  drawn: readonly ListedRoom[],
): ListSelection {
  const code = selection.code ?? selection.lost;
  if (code === null) return selection;
  return drawn.some((room) => room.code === code)
    ? { code, lost: null }
    : { code: null, lost: code };
}

/**
 * The selection after Down (`step` 1) or Up (`step` -1). With none, Down takes the first row. Down
 * stays on the last row; Up from the first row leaves none, so that Enter creates a room again. A key
 * that moves no highlight leaves a lost one lost.
 */
export function moveSelection(
  selection: ListSelection,
  step: 1 | -1,
  drawn: readonly ListedRoom[],
): ListSelection {
  const index = drawn.findIndex((room) => room.code === selection.code);
  const next = drawn[Math.min(drawn.length - 1, Math.max(-1, index + step))]?.code ?? null;
  return next === selection.code ? selection : { code: next, lost: null };
}

/** The selection once the player has typed or pressed a button: no highlight counts as lost any more. */
export function forgetLost(selection: ListSelection): ListSelection {
  return selection.lost === null ? selection : { ...selection, lost: null };
}

/** What Enter does on the co-op menu. */
export type MenuEnterAction =
  | { readonly action: 'joinRoom'; readonly code: string }
  | { readonly action: 'joinTyped' }
  | { readonly action: 'notFound' }
  | { readonly action: 'create' };

/**
 * Enter on the co-op menu: with letters in the code field it joins the typed code, else it joins the
 * highlighted room, or says that the room whose highlight is lost is not found, and with neither it
 * creates a room.
 */
export function menuEnter(field: string, selection: ListSelection): MenuEnterAction {
  if (field.length > 0) return { action: 'joinTyped' };
  if (selection.code !== null) return { action: 'joinRoom', code: selection.code };
  return { action: selection.lost === null ? 'create' : 'notFound' };
}

/**
 * Whether the menu shows why the room of a link was not joined, so the link's code leaves the field
 * (specs/034-open-room-cases FR-002). A join still on its way, or a seat whose run is still to come,
 * keeps it.
 */
export function linkRefused(
  view: Pick<CoopView, 'role' | 'busy' | 'awaitingState' | 'notice'>,
): boolean {
  return view.role === null && !view.busy && !view.awaitingState && view.notice !== null;
}

/**
 * A press on the list joins nothing once the pointer was more than this many CSS pixels from where it
 * went down: the joystick's limit between a resting and a moving finger.
 */
export const PRESS_SLOP = 8;

/** A press that began on the row of the room `code`, at (x, y). */
export interface RowPress {
  readonly pointerId: number;
  readonly code: string;
  readonly x: number;
  readonly y: number;
}

/** The press with its pointer now at (x, y), or null: it has moved, so it joins nothing any more. */
export function keepPress(press: RowPress, x: number, y: number): RowPress | null {
  return Math.hypot(x - press.x, y - press.y) > PRESS_SLOP ? null : press;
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
