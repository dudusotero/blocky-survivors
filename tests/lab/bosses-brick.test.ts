import { describe, expect, it } from 'vitest';
import { bandBossTime } from './kills';

describe('CI boss target: Brick (specs/019-bosses-anvil FR-007 (a), SC-006)', () => {
  it('defeats the 3:00 Anvil in a median of 30-60 s on seeds 10, 12, 36, 37, 40, 50', () => {
    const { median, met } = bandBossTime('brick');
    expect(met).toBeGreaterThan(0);
    expect(median).toBeGreaterThanOrEqual(30);
    expect(median).toBeLessThanOrEqual(60);
  }, 120_000);
});
