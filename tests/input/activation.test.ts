import { describe, expect, it } from 'vitest';
import { pageActivated } from '../../src/input/activation';

describe('pageActivated (specs/032-opening-sound FR-002)', () => {
  it('follows what the browser reports', () => {
    expect(pageActivated({ userActivation: { hasBeenActive: true } })).toBe(true);
    expect(pageActivated({ userActivation: { hasBeenActive: false } })).toBe(false);
  });

  it('accepts every input in a browser without the report', () => {
    expect(pageActivated({})).toBe(true);
  });
});
