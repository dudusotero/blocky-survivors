import { describe, expect, it } from 'vitest';
import {
  keepHighlight,
  menuEnter,
  moveHighlight,
  releasedRoom,
  roomAt,
} from '../../src/ui/openListInput';
import { openMenuLayout } from '../../src/ui/roomLayout';

// specs/033-open-rooms T026 (FR-001): the list changes under the player's hand.

const rooms = (...codes: string[]) => codes.map((code) => ({ code, players: 1 }));
const LIST = rooms('AAAA', 'BBBB', 'CCCC');

describe('highlight of the open rooms', () => {
  it('starts with none and moves with Down and Up', () => {
    expect(moveHighlight(null, -1, LIST)).toBeNull();
    expect(moveHighlight(null, 1, LIST)).toBe('AAAA');
    expect(moveHighlight('AAAA', 1, LIST)).toBe('BBBB');
    expect(moveHighlight('CCCC', 1, LIST)).toBe('CCCC');
    expect(moveHighlight('CCCC', -1, LIST)).toBe('BBBB');
    expect(moveHighlight('AAAA', -1, LIST)).toBeNull();
    expect(moveHighlight(null, 1, [])).toBeNull();
  });

  it('stays with its room when the list changes and goes with it', () => {
    const moved = rooms('DDDD', 'BBBB', 'AAAA');
    expect(keepHighlight('AAAA', moved)).toBe('AAAA');
    expect(moveHighlight('AAAA', -1, moved)).toBe('BBBB');
    expect(keepHighlight('AAAA', rooms('BBBB', 'CCCC'))).toBeNull();
    expect(keepHighlight(null, LIST)).toBeNull();
  });
});

describe('Enter on the co-op menu', () => {
  it('joins the typed code first, then the highlighted room, else creates a room', () => {
    expect(menuEnter('AB', 'BBBB', LIST)).toEqual({ action: 'joinTyped' });
    expect(menuEnter('', 'BBBB', LIST)).toEqual({ action: 'joinRoom', code: 'BBBB' });
    expect(menuEnter('', null, LIST)).toEqual({ action: 'create' });
    expect(menuEnter('', 'BBBB', rooms('AAAA'))).toEqual({ action: 'create' });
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
});
