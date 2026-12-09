import { describe, expect, it } from 'vitest';
import { PASSIVE_MEASURES, passiveRows } from '../../lab/bench';

describe('FR-008 (c): each level of a damage passive raises its bench measure', () => {
  for (const measure of PASSIVE_MEASURES) {
    it(`${measure.passive} on ${measure.weapon} ${measure.level} against ${measure.dummies}`, () => {
      const rows = passiveRows(measure);
      expect(rows.map((r) => r.passive?.level)).toEqual(
        Array.from({ length: measure.top + 1 }, (_, level) => level),
      );
      for (let level = 1; level < rows.length; level += 1) {
        expect(rows[level]!.dps, `${measure.passive} ${level}`).toBeGreaterThan(
          rows[level - 1]!.dps,
        );
      }
    }, 120_000);
  }
});
