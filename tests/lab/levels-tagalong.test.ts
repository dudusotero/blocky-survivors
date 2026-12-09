import { describe, it } from 'vitest';
import { expectLevelsRise } from './levels';

describe('FR-008 (c): Tagalong levels on the damage bench', () => {
  it('deals at least as much at every level as the level before against 1, 5 and 30 dummies, more against one', () => {
    expectLevelsRise('tagalong');
  }, 120_000);
});
