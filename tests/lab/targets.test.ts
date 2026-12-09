import { describe, expect, it } from 'vitest';
import { benchDps } from '../../lab/bench';
import { BOLT_REFERENCE_DPS, CROWD_WEAPONS, median, SINGLE_WEAPONS } from '../../lab/report';
import { WEAPON_KINDS } from '../../src/core/items';

describe('FR-008 (a) and (b): level 8 of each weapon on the damage bench', () => {
  it('measures the nine weapons, Bolt and Tagalong with the single-target role (spec 012 FR-006)', () => {
    expect([...WEAPON_KINDS]).toEqual([
      'bolt',
      'pulse',
      'satellites',
      'hopwire',
      'stamper',
      'skimmer',
      'swath',
      'emberstep',
      'tagalong',
    ]);
    expect([...SINGLE_WEAPONS]).toEqual(['bolt', 'tagalong']);
    expect([...CROWD_WEAPONS]).toEqual([
      'pulse',
      'satellites',
      'hopwire',
      'stamper',
      'skimmer',
      'swath',
      'emberstep',
    ]);
  });

  it('(a) puts each weapon’s level 8 against 30 dummies within 75–125% of the median of all weapons', () => {
    const crowd = WEAPON_KINDS.map((weapon) => ({ weapon, dps: benchDps(weapon, 8, 30) }));
    const middle = median(crowd.map((c) => c.dps));
    for (const { weapon, dps } of crowd) {
      expect(dps / middle, weapon).toBeGreaterThanOrEqual(0.75);
      expect(dps / middle, weapon).toBeLessThanOrEqual(1.25);
    }
  }, 120_000);

  it('(b) keeps each single-role weapon’s level 8 against 1 dummy within 90–110% of 142.0 and the crowd weapons within 3–15', () => {
    for (const weapon of SINGLE_WEAPONS) {
      const dps = benchDps(weapon, 8, 1);
      expect(dps, weapon).toBeGreaterThanOrEqual(0.9 * BOLT_REFERENCE_DPS);
      expect(dps, weapon).toBeLessThanOrEqual(1.1 * BOLT_REFERENCE_DPS);
    }
    for (const weapon of CROWD_WEAPONS) {
      const dps = benchDps(weapon, 8, 1);
      expect(dps, weapon).toBeGreaterThanOrEqual(3);
      expect(dps, weapon).toBeLessThanOrEqual(15);
    }
  }, 120_000);
});
