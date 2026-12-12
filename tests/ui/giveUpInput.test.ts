import { describe, expect, it } from 'vitest';
import {
  friendPausedKey,
  giveUpKey,
  type GiveUpHighlight,
  type GiveUpKeyName,
  waitingForGoneKey,
} from '../../src/ui/giveUpInput';

const HIGHLIGHTS: GiveUpHighlight[] = ['giveUp', 'back'];

describe('giveUpKey (specs/010-give-up FR-002, research.md R8)', () => {
  it.each(HIGHLIGHTS)('gives up on Y and goes back on N, Escape and P (highlight %s)', (h) => {
    expect(giveUpKey('Y', h)).toEqual({ action: 'giveUp' });
    for (const key of ['N', 'Escape', 'P'] as const)
      expect(giveUpKey(key, h), key).toEqual({ action: 'back' });
  });

  it.each(HIGHLIGHTS)('moves the highlight with the arrows and A/D (highlight %s)', (h) => {
    for (const key of ['Left', 'Up', 'A'] as const) {
      expect(giveUpKey(key, h), key).toEqual({ action: 'highlight', highlight: 'giveUp' });
    }
    for (const key of ['Right', 'Down', 'D'] as const) {
      expect(giveUpKey(key, h), key).toEqual({ action: 'highlight', highlight: 'back' });
    }
  });

  it('acts on the highlighted button with Enter and Space', () => {
    for (const key of ['Enter', 'Space'] as const) {
      expect(giveUpKey(key, 'giveUp'), key).toEqual({ action: 'giveUp' });
      expect(giveUpKey(key, 'back'), key).toEqual({ action: 'back' });
    }
  });

  it.each(HIGHLIGHTS)(
    'does nothing for keys without a name: O, Q, M and others (highlight %s)',
    (h) => {
      expect(giveUpKey(null, h)).toEqual({ action: 'none' });
    },
  );

  it('accepts only the key names of research.md R8', () => {
    const names: GiveUpKeyName[] = [
      'Y',
      'N',
      'Escape',
      'P',
      'Left',
      'Up',
      'A',
      'Right',
      'Down',
      'D',
    ];
    for (const key of names) expect(giveUpKey(key, 'back').action, key).not.toBe('none');
    // @ts-expect-error `event.key` values such as 'y' are not key names: the scene maps key codes.
    expect(giveUpKey('y', 'back')).toEqual({ action: 'none' });
  });
});

describe('friendPausedKey (specs/021-online-coop FR-005)', () => {
  it('opens Leave on Q, pauses on P and Escape, and ignores any other key', () => {
    expect(friendPausedKey('Q')).toBe('leave');
    expect(friendPausedKey('P')).toBe('pause');
    expect(friendPausedKey('Escape')).toBe('pause');
    expect(friendPausedKey(null)).toBe('none');
  });
});

describe('waitingForGoneKey (specs/031-coop-wait-reconnect FR-005)', () => {
  it('opens Leave on Q; P, Escape and any other key do nothing', () => {
    expect(waitingForGoneKey('Q')).toBe('leave');
    for (const key of ['P', 'Escape', null] as const) expect(waitingForGoneKey(key)).toBe('none');
  });
});
