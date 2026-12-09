import { describe, expect, it } from 'vitest';
import { benchDps } from '../../lab/bench';
import { BOLT_REFERENCE_DPS, median } from '../../lab/report';
import { WEAPON_KINDS } from '../../src/core/items';

describe('FR-008 (a) and (b): level 8 of each weapon on the damage bench', () => {
  it('(a) puts each weapon’s level 8 against 30 dummies within 75–125% of the median of the three', () => {
    const crowd = WEAPON_KINDS.map((weapon) => ({ weapon, dps: benchDps(weapon, 8, 30) }));
    const middle = median(crowd.map((c) => c.dps));
    for (const { weapon, dps } of crowd) {
      expect(dps / middle, weapon).toBeGreaterThanOrEqual(0.75);
      expect(dps / middle, weapon).toBeLessThanOrEqual(1.25);
    }
  }, 120_000);

  it('(b) keeps Bolt level 8 against 1 dummy within 90–110% of 142.0 and the crowd weapons within 3–15', () => {
    const bolt = benchDps('bolt', 8, 1);
    expect(bolt).toBeGreaterThanOrEqual(0.9 * BOLT_REFERENCE_DPS);
    expect(bolt).toBeLessThanOrEqual(1.1 * BOLT_REFERENCE_DPS);
    for (const weapon of ['pulse', 'satellites'] as const) {
      const dps = benchDps(weapon, 8, 1);
      expect(dps, weapon).toBeGreaterThanOrEqual(3);
      expect(dps, weapon).toBeLessThanOrEqual(15);
    }
  }, 120_000);
});
