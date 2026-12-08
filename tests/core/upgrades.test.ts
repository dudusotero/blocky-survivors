import { describe, expect, it } from 'vitest';
import { GEM_SPEED } from '../../src/core/balance';
import type { UpgradeLevels } from '../../src/core/types';
import {
  boltCooldown,
  boltDamage,
  boltsPerShot,
  heroSpeed,
  maxHealth,
  noUpgrades,
  pickupRadius,
  UPGRADE_KINDS,
  UPGRADE_MAX_LEVEL,
  xpToNext,
} from '../../src/core/upgrades';

const at = (level: number): { upgrades: UpgradeLevels } => {
  const upgrades = noUpgrades();
  for (const kind of UPGRADE_KINDS) upgrades[kind] = level;
  return { upgrades };
};

describe('upgrades (research.md R3)', () => {
  it('derives every stat from the upgrade levels at level 0 and at max level', () => {
    const stats = (p: { upgrades: UpgradeLevels }) => [
      boltDamage(p),
      boltCooldown(p),
      boltsPerShot(p),
      heroSpeed(p),
      maxHealth(p),
      pickupRadius(p),
    ];
    expect(UPGRADE_MAX_LEVEL).toBe(5);
    expect(stats(at(0))).toEqual([1, 45, 1, 2.5, 600, 64]);
    expect(stats(at(UPGRADE_MAX_LEVEL))).toEqual([6, 15, 6, 3.75, 1100, 184]);
  });

  it('lists the kinds in their fixed order, matching the keys of a fresh upgrade record', () => {
    expect(UPGRADE_KINDS).toEqual([
      'damage',
      'cooldown',
      'multishot',
      'speed',
      'vitality',
      'reach',
    ]);
    expect(Object.keys(noUpgrades())).toEqual(UPGRADE_KINDS);
  });

  it('needs strictly more experience for each level', () => {
    expect([1, 2, 3, 4].map(xpToNext)).toEqual([5, 9, 13, 17]);
    for (let level = 1; level < 50; level++) {
      expect(xpToNext(level + 1)).toBeGreaterThan(xpToNext(level));
    }
  });

  it('flies gems faster than Dash at top speed (review note e)', () => {
    expect(GEM_SPEED).toBeGreaterThan(heroSpeed(at(UPGRADE_MAX_LEVEL)));
  });
});
