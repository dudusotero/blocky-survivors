import { describe, it } from 'vitest';
import { expectLevelsRise } from './levels';

describe('FR-008 (c): Satellites levels on the damage bench', () => {
  it('deals at least as much at every level as the level before against 1, 5 and 30 dummies, more against one', () => {
    expectLevelsRise('satellites');
  }, 120_000);
});
