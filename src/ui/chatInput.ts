import { CHAT_COUNT } from './text';

/**
 * Keys of the co-op chat list (specs/027-coop-quick-chat research.md R4): one pure reducer for the
 * run and the room screen, like `giveUpKey`. The scenes name each key from its `keyCode`.
 */

/** A key as the chat sees it: a digit 1 to 8 (top row or numpad) or a named key; anything else `other`. */
export type ChatKeyName =
  | 'T'
  | 'Escape'
  | 'Enter'
  | 'Left'
  | 'Right'
  | 'Up'
  | 'Down'
  | 'other'
  | { readonly digit: number };

/** The list as the reducer sees it; `highlight` counts only while it is open. */
export interface ChatInputState {
  readonly open: boolean;
  readonly highlight: number;
}

/** What a key did: the new state, whether the key is used up, and a preset id to send or null. */
export interface ChatKeyResult {
  readonly state: ChatInputState;
  readonly consumed: boolean;
  readonly send: number | null;
}

export const CHAT_CLOSED: ChatInputState = { open: false, highlight: 0 };

const KEY_CODES: Readonly<Record<number, ChatKeyName>> = {
  84: 'T',
  27: 'Escape',
  13: 'Enter',
  37: 'Left',
  38: 'Up',
  39: 'Right',
  40: 'Down',
};

/** Names a `KeyboardEvent.keyCode`: digits 1 to 8 from the top row (49–56) and the numpad (97–104). */
export function chatKeyName(code: number): ChatKeyName {
  if (code >= 49 && code <= 48 + CHAT_COUNT) return { digit: code - 48 };
  if (code >= 97 && code <= 96 + CHAT_COUNT) return { digit: code - 96 };
  return KEY_CODES[code] ?? 'other';
}

/**
 * What `key` does to the list (FR-002, FR-003). Closed: T opens it on message 1; any other key is
 * not consumed. Open: T and Escape close it without a send; a digit sends that message and closes;
 * Left and Up move the highlight back, Right and Down forward, wrapping; Enter sends the
 * highlighted message and closes. Any other key is consumed on the room screen (A, D and Space
 * neither pick nor start) and left to the scene in a run (P still pauses).
 */
export function chatKey(
  key: ChatKeyName,
  state: ChatInputState,
  where: 'run' | 'room',
): ChatKeyResult {
  const keep = (consumed: boolean): ChatKeyResult => ({ state, consumed, send: null });
  if (!state.open) {
    return key === 'T'
      ? { state: { open: true, highlight: 0 }, consumed: true, send: null }
      : keep(false);
  }
  const move = (step: number): ChatKeyResult => ({
    state: { open: true, highlight: (state.highlight + step + CHAT_COUNT) % CHAT_COUNT },
    consumed: true,
    send: null,
  });
  const sendAndClose = (id: number): ChatKeyResult => ({
    state: CHAT_CLOSED,
    consumed: true,
    send: id,
  });
  if (typeof key === 'object') return sendAndClose(key.digit - 1);
  switch (key) {
    case 'T':
    case 'Escape':
      return { state: CHAT_CLOSED, consumed: true, send: null };
    case 'Left':
    case 'Up':
      return move(-1);
    case 'Right':
    case 'Down':
      return move(1);
    case 'Enter':
      return sendAndClose(state.highlight);
    default:
      return keep(where === 'room');
  }
}
