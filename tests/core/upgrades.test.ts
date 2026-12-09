import { describe, expect, it } from 'vitest';
import type { HeroKind, UpgradeLevels } from '../../src/core/types';
import {
  boltCooldown,
  boltDamage,
  boltsPerShot,
  heroSpeed,
  maxHealth,
  noUpgrades,
  pickupRadius,
  pulseDamage,
  pulseHalf,
  rehitInterval,
  satelliteCount,
  satelliteSpeed,
  UPGRADE_KINDS,
  UPGRADE_MAX_LEVEL,
  xpToNext,
} from '../../src/core/upgrades';

const at = (
  level: number,
  hero: HeroKind = 'dash',
): { hero: HeroKind; upgrades: UpgradeLevels } => {
  const upgrades = noUpgrades();
  for (const kind of UPGRADE_KINDS) upgrades[kind] = level;
  return { hero, upgrades };
};

describe('upgrades (research.md R3, spec 003 R1 and R6)', () => {
  it('derives every stat from the hero and the upgrade levels at level 0 and at max level', () => {
    const stats = (p: { hero: HeroKind; upgrades: UpgradeLevels }) => [
      boltDamage(p),
      boltCooldown(p),
      boltsPerShot(p),
      heroSpeed(p),
      maxHealth(p),
      pickupRadius(p),
      pulseHalf(p),
      pulseDamage(p),
      satelliteCount(p),
      satelliteSpeed(p),
      rehitInterval(p),
    ];
    expect(UPGRADE_MAX_LEVEL).toBe(5);
    expect(stats(at(0))).toEqual([1, 45, 1, 3, 600, 96, 60, 0.21, 2, 84, 32]);
    expect(stats(at(UPGRADE_MAX_LEVEL))).toEqual([6, 15, 6, 4.25, 1100, 216, 95, 0.31, 7, 154, 32]);
  });

  it('lists the kinds in their fixed order, matching the keys of a fresh upgrade record', () => {
    expect(UPGRADE_KINDS).toEqual([
      'damage',
      'cooldown',
      'multishot',
      'speed',
      'vitality',
      'reach',
      'pulseSize',
      'pulseDamage',
      'satelliteCount',
      'satelliteSpeed',
    ]);
    expect(Object.keys(noUpgrades())).toEqual(UPGRADE_KINDS);
  });

  it('needs strictly more experience for each level', () => {
    expect([1, 2, 3, 4].map(xpToNext)).toEqual([5, 9, 13, 17]);
    for (let level = 1; level < 50; level++) {
      expect(xpToNext(level + 1)).toBeGreaterThan(xpToNext(level));
    }
  });
});
