import { describe, expect, it } from 'vitest';
import { CHAT_CLOSED, chatKey, chatKeyName } from '../../src/ui/chatInput';

const OPEN = { open: true, highlight: 0 };

describe('chat keys (specs/027-coop-quick-chat FR-002, FR-003, research.md R4)', () => {
  it('names the top row and numpad digits 1 to 8, T, Escape, Enter and the arrows', () => {
    expect(chatKeyName(49)).toEqual({ digit: 1 });
    expect(chatKeyName(56)).toEqual({ digit: 8 });
    expect(chatKeyName(97)).toEqual({ digit: 1 });
    expect(chatKeyName(104)).toEqual({ digit: 8 });
    expect(chatKeyName(57)).toBe('other');
    expect(chatKeyName(48)).toBe('other');
    expect([84, 27, 13, 37, 38, 39, 40].map(chatKeyName)).toEqual([
      'T',
      'Escape',
      'Enter',
      'Left',
      'Up',
      'Right',
      'Down',
    ]);
  });

  it('opens on T with message 1 highlighted; closed, no other key is consumed', () => {
    expect(chatKey('T', CHAT_CLOSED, 'run')).toEqual({ state: OPEN, consumed: true, send: null });
    for (const key of ['Escape', 'Enter', 'Left', 'other', { digit: 1 }] as const) {
      expect(chatKey(key, CHAT_CLOSED, 'run').consumed).toBe(false);
      expect(chatKey(key, CHAT_CLOSED, 'room').consumed).toBe(false);
    }
  });

  it('closes on T and Escape without a send', () => {
    for (const key of ['T', 'Escape'] as const) {
      expect(chatKey(key, { open: true, highlight: 3 }, 'run')).toEqual({
        state: CHAT_CLOSED,
        consumed: true,
        send: null,
      });
    }
  });

  it('sends id − 1 for a digit and closes', () => {
    for (let digit = 1; digit <= 8; digit++) {
      expect(chatKey({ digit }, OPEN, 'run')).toEqual({
        state: CHAT_CLOSED,
        consumed: true,
        send: digit - 1,
      });
    }
  });

  it('sends Revive me! on Down then Enter (US1 AS2), and wraps Left from message 1 to message 8', () => {
    const down = chatKey('Down', OPEN, 'run');
    expect(down.state).toEqual({ open: true, highlight: 1 });
    expect(chatKey('Enter', down.state, 'run').send).toBe(1);
    expect(chatKey('Left', OPEN, 'run').state.highlight).toBe(7);
    expect(chatKey('Up', OPEN, 'run').state.highlight).toBe(7);
    expect(chatKey('Right', { open: true, highlight: 7 }, 'run').state.highlight).toBe(0);
  });

  it('leaves other keys to the run (P still pauses) and consumes them on the room screen', () => {
    expect(chatKey('other', OPEN, 'run')).toEqual({ state: OPEN, consumed: false, send: null });
    expect(chatKey('other', OPEN, 'room')).toEqual({ state: OPEN, consumed: true, send: null });
  });
});
