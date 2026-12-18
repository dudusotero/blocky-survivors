import { describe, expect, it } from 'vitest';
import {
  forgetLost,
  keepPress,
  keepSelection,
  type ListSelection,
  menuEnter,
  moveSelection,
  NO_SELECTION,
  releasedRoom,
  roomAt,
  type RowPress,
} from '../../src/ui/openListInput';
import { openMenuLayout } from '../../src/ui/roomLayout';

// specs/033-open-rooms T026 (FR-001): the list changes under the player's hand.

const rooms = (...codes: string[]) => codes.map((code) => ({ code, players: 1 }));
const LIST = rooms('AAAA', 'BBBB', 'CCCC');

const on = (code: string): ListSelection => ({ code, lost: null });
const lost = (code: string): ListSelection => ({ code: null, lost: code });

describe('highlight of the open rooms', () => {
  it('starts with none and moves with Down and Up', () => {
    expect(moveSelection(NO_SELECTION, -1, LIST)).toEqual(NO_SELECTION);
    expect(moveSelection(NO_SELECTION, 1, LIST)).toEqual(on('AAAA'));
    expect(moveSelection(on('AAAA'), 1, LIST)).toEqual(on('BBBB'));
    expect(moveSelection(on('CCCC'), 1, LIST)).toEqual(on('CCCC'));
    expect(moveSelection(on('CCCC'), -1, LIST)).toEqual(on('BBBB'));
    expect(moveSelection(on('AAAA'), -1, LIST)).toEqual(NO_SELECTION);
    expect(moveSelection(NO_SELECTION, 1, [])).toEqual(NO_SELECTION);
  });

  it('stays with its room when the list changes', () => {
    const moved = rooms('DDDD', 'BBBB', 'AAAA');
    expect(keepSelection(on('AAAA'), moved)).toEqual(on('AAAA'));
    expect(moveSelection(on('AAAA'), -1, moved)).toEqual(on('BBBB'));
    expect(keepSelection(NO_SELECTION, LIST)).toEqual(NO_SELECTION);
  });
});

describe('Enter on the co-op menu', () => {
  it('joins the typed code first, then the highlighted room, else creates a room', () => {
    expect(menuEnter('AB', on('BBBB'))).toEqual({ action: 'joinTyped' });
    expect(menuEnter('', on('BBBB'))).toEqual({ action: 'joinRoom', code: 'BBBB' });
    expect(menuEnter('', NO_SELECTION)).toEqual({ action: 'create' });
  });
});

// specs/034-open-room-cases FR-003, SC-003.
describe('the highlighted room has left the rows', () => {
  it.each([
    ['its room has closed', rooms('BBBB', 'CCCC')],
    ['the whole list is off the screen', []],
  ])('says so at the next Enter, and creates a room at the one after it: %s', (_why, drawn) => {
    const gone = keepSelection(on('AAAA'), drawn);
    expect(gone).toEqual(lost('AAAA'));
    expect(keepSelection(gone, drawn)).toEqual(gone);
    expect(menuEnter('', gone)).toEqual({ action: 'notFound' });
    // That Enter presses Join with an empty field, which is a button like any other.
    expect(menuEnter('', forgetLost(gone))).toEqual({ action: 'create' });
  });

  it('brings the usual keys back once the player highlights another room, types or presses a button', () => {
    const drawn = rooms('BBBB', 'CCCC');
    const gone = keepSelection(on('AAAA'), drawn);
    const other = moveSelection(gone, 1, drawn);
    expect(menuEnter('', other)).toEqual({ action: 'joinRoom', code: 'BBBB' });
    expect(menuEnter('', moveSelection(other, -1, drawn))).toEqual({ action: 'create' });
    expect(menuEnter('AB', forgetLost(gone))).toEqual({ action: 'joinTyped' });
    expect(menuEnter('', forgetLost(gone))).toEqual({ action: 'create' });
  });

  it('keeps it lost under keys that highlight nothing', () => {
    expect(moveSelection(lost('AAAA'), -1, LIST)).toEqual(lost('AAAA'));
    expect(moveSelection(lost('AAAA'), 1, [])).toEqual(lost('AAAA'));
  });

  it('highlights the room again when it is listed again, unless the player did something else', () => {
    const gone = keepSelection(on('AAAA'), []);
    expect(keepSelection(gone, LIST)).toEqual(on('AAAA'));
    expect(keepSelection(forgetLost(gone), LIST)).toEqual(NO_SELECTION);
    const other = moveSelection(gone, 1, rooms('BBBB'));
    expect(keepSelection(other, LIST)).toEqual(on('BBBB'));
  });
});

describe('a press on the list', () => {
  const { rows } = openMenuLayout(390, 844);
  const centre = (row: number): [number, number] => {
    const { x, y, width, height } = rows[row]!.rect;
    return [x + width / 2, y + height / 2];
  };

  it('begins on the room under it', () => {
    expect(roomAt(rows, LIST, ...centre(1))).toBe('BBBB');
    expect(roomAt(rows, LIST, ...centre(3))).toBeNull();
    expect(roomAt(rows, LIST, 0, 0)).toBeNull();
  });

  it('joins the room it began on though its row moved, and nothing once that room has left', () => {
    expect(releasedRoom('BBBB', rooms('DDDD', 'AAAA', 'BBBB'))).toBe('BBBB');
    expect(releasedRoom('BBBB', rooms('AAAA', 'CCCC'))).toBeNull();
  });

  // specs/034-open-room-cases FR-001.
  it('is dropped once the pointer was more than 8 px from where it went down', () => {
    const [x, y] = centre(1);
    const press = { pointerId: 1, code: 'BBBB', x, y };
    const after = (...path: [number, number][]) =>
      path.reduce<RowPress | null>(
        (held, [dx, dy]) => held && keepPress(held, x + dx, y + dy),
        press,
      );
    expect(after([0, 6], [8, 0], [-5, -6])).toBe(press);
    expect(after([0, 52])).toBeNull();
    expect(after([6, 6])).toBeNull();
    // Back where it began: still a swipe.
    expect(after([0, 12], [0, 0])).toBeNull();
  });
});
