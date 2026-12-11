/** Letters a room code may hold (specs/021-online-coop data-model.md `Room.code`). */
const NOT_CODE = /[^ABCDEFGHJKLMNPQRSTUVWXYZ]/g;
/** A room link's code parameter, in any case. */
const LINK_CODE = /[?&]room=([a-z]+)/i;
/** Letters in a room code. */
export const CODE_LENGTH = 4;

/**
 * The code field's text after typing or pasting (FR-001): from a pasted room link (`…?room=tpez`)
 * its code, else the text itself; upper-cased, every character that is not a code letter dropped,
 * then cut to 4 letters, so a pasted code with spaces or a whole link both fill the field.
 */
export function codeFromInput(text: string): string {
  const source = LINK_CODE.exec(text)?.[1] ?? text;
  return source.toUpperCase().replace(NOT_CODE, '').slice(0, CODE_LENGTH);
}
