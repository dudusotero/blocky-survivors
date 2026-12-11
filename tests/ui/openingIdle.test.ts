import { describe, expect, it } from 'vitest';
import { advanceIdle, createIdle, IDLE_MS, restartIdle } from '../../src/ui/openingIdle';

describe('opening idle count (specs/025-title-opening FR-001)', () => {
  it('is due at 15 000 ms of summed frame time, not before', () => {
    const idle = createIdle();
    expect(IDLE_MS).toBe(15000);
    for (let i = 0; i < 899; i++) expect(advanceIdle(idle, 16.6)).toBe(false);
    expect(advanceIdle(idle, 15000 - idle.elapsedMs - 1)).toBe(false);
    expect(advanceIdle(idle, 1)).toBe(true);
  });

  it('counts from 0 again after a restart', () => {
    const idle = createIdle();
    advanceIdle(idle, 14000);
    restartIdle(idle);
    expect(idle.elapsedMs).toBe(0);
    expect(advanceIdle(idle, 14000)).toBe(false);
  });
});
