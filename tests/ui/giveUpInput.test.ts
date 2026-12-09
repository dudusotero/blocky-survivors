import { describe, expect, it } from 'vitest';
import { giveUpKey, type GiveUpHighlight } from '../../src/ui/giveUpInput';

const HIGHLIGHTS: GiveUpHighlight[] = ['giveUp', 'back'];

describe('giveUpKey (specs/010-give-up FR-002, research.md R8)', () => {
  it.each(HIGHLIGHTS)('gives up on Y and goes back on N, Escape and P (highlight %s)', (h) => {
    expect(giveUpKey('Y', h)).toEqual({ action: 'giveUp' });
    for (const key of ['N', 'Escape', 'P'])
      expect(giveUpKey(key, h), key).toEqual({ action: 'back' });
  });

  it.each(HIGHLIGHTS)('moves the highlight with the arrows and A/D (highlight %s)', (h) => {
    for (const key of ['Left', 'Up', 'A']) {
      expect(giveUpKey(key, h), key).toEqual({ action: 'highlight', highlight: 'giveUp' });
    }
    for (const key of ['Right', 'Down', 'D']) {
      expect(giveUpKey(key, h), key).toEqual({ action: 'highlight', highlight: 'back' });
    }
  });

  it('acts on the highlighted button with Enter and Space', () => {
    for (const key of ['Enter', 'Space']) {
      expect(giveUpKey(key, 'giveUp'), key).toEqual({ action: 'giveUp' });
      expect(giveUpKey(key, 'back'), key).toEqual({ action: 'back' });
    }
  });

  it.each(HIGHLIGHTS)('does nothing for O, Q, M and other keys (highlight %s)', (h) => {
    for (const key of ['O', 'Q', 'M', 'W', 'S', '1', 'y', 'Tab', '']) {
      expect(giveUpKey(key, h), key).toEqual({ action: 'none' });
    }
  });
});
