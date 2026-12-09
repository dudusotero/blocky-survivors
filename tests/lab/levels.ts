import { expect } from 'vitest';
import { DUMMY_COUNTS, weaponRows } from '../../lab/bench';
import type { WeaponKind } from '../../src/core/types';

/**
 * FR-008 (c) for one weapon: every level deals at least as much as the level before against 1, 5
 * and 30 dummies, and more against at least one. Split per weapon so Vitest runs them in parallel.
 */
export function expectLevelsRise(weapon: WeaponKind): void {
  const rows = weaponRows(weapon);
  const dps = (level: number, dummies: number) =>
    rows.find((r) => r.level === level && r.dummies === dummies)!.dps;
  for (let level = 2; level <= 8; level += 1) {
    let higher = false;
    for (const dummies of DUMMY_COUNTS) {
      expect(dps(level, dummies), `${weapon} ${level} vs ${dummies}`).toBeGreaterThanOrEqual(
        dps(level - 1, dummies),
      );
      if (dps(level, dummies) > dps(level - 1, dummies)) higher = true;
    }
    expect(higher, `${weapon} ${level} gains against some group`).toBe(true);
  }
}
