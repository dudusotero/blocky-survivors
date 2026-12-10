import { describe, expect, it } from 'vitest';
import { benchDps, fusedRows } from '../../lab/bench';
import { median, roleDummies } from '../../lab/report';
import { FUSIONS } from '../../src/core/fusions';
import { baseWeapon, FUSED_KINDS, WEAPON_TOP_LEVEL } from '../../src/core/items';

/**
 * specs/018-fusions FR-007 (a) and (b) on the lab's damage bench (SC-006): each fused form held as
 * its base weapon is, no passive items, against 1, 5 and 30 dummies.
 */
describe('FR-007: the nine fused forms on the damage bench', () => {
  const rows = fusedRows();
  const dps = (fused: string, dummies: number): number =>
    rows.find((row) => row.fused === fused && row.dummies === dummies)!.dps;

  it('measures all nine fused forms, Rivetstorm and Entourage in the single-target role', () => {
    expect(FUSIONS.map((fusion) => fusion.fused)).toEqual([...FUSED_KINDS]);
    expect(rows).toHaveLength(27);
    const single = FUSED_KINDS.filter((fused) => roleDummies(baseWeapon(fused)) === 1);
    expect(single).toEqual(['rivetstorm', 'entourage']);
  });

  it('(a) deals 1.4 to 1.8 times its level 8 weapon in its role', () => {
    for (const fused of FUSED_KINDS) {
      const base = baseWeapon(fused);
      const dummies = roleDummies(base);
      const margin = dps(fused, dummies) / benchDps(base, WEAPON_TOP_LEVEL, dummies);
      expect(margin, fused).toBeGreaterThanOrEqual(1.4);
      expect(margin, fused).toBeLessThanOrEqual(1.8);
    }
  }, 120_000);

  it('(b) puts each fused form against 30 dummies within 75% to 125% of the median of the nine', () => {
    const crowd = FUSED_KINDS.map((fused) => ({ fused, dps: dps(fused, 30) }));
    const middle = median(crowd.map((entry) => entry.dps));
    for (const { fused, dps: value } of crowd) {
      expect(value / middle, fused).toBeGreaterThanOrEqual(0.75);
      expect(value / middle, fused).toBeLessThanOrEqual(1.25);
    }
  });
});
