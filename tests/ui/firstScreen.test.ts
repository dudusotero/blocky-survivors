import { describe, expect, it } from 'vitest';
import { firstScreen } from '../../src/ui/firstScreen';

describe('first screen of a page load (specs/028-opening-first FR-001, FR-008)', () => {
  it('is the opening in normal play and the select in test mode, unless ?opening=1', () => {
    expect(firstScreen({ debug: false, opening: false, joinsRoom: false })).toBe('opening');
    expect(firstScreen({ debug: true, opening: false, joinsRoom: false })).toBe('select');
    expect(firstScreen({ debug: true, opening: true, joinsRoom: false })).toBe('opening');
  });

  it('is never the opening for a room link', () => {
    for (const debug of [false, true]) {
      for (const opening of [false, true]) {
        expect(firstScreen({ debug, opening, joinsRoom: true })).toBe('select');
      }
    }
  });
});
