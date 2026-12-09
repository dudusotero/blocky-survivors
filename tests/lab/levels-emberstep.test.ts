import { describe, it } from 'vitest';
import { expectLevelsRise } from './levels';

describe('FR-008 (c): Emberstep levels on the damage bench', () => {
  it('deals at least as much at every level as the level before against 1, 5 and 30 dummies, more against one', () => {
    expectLevelsRise('emberstep');
  }, 120_000);
});
