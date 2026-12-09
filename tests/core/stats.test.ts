import { describe, expect, it } from 'vitest';
import { GEM_XP, HERO_SPEED, PICKUP_RADIUS } from '../../src/core/balance';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { PASSIVE_STATS, WEAPON_LEVELS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import { giveItem, startBuild } from '../../src/core/offers';
import {
  boltDamage,
  boltsPerShot,
  boltTicks,
  heroHalf,
  heroSpeed,
  type Holder,
  itemLevel,
  maxHealth,
  pickupRadius,
  pulseDamage,
  pulseHalf,
  pulseTicks,
  rehitTicks,
  satelliteCount,
  satelliteDamage,
  satelliteRing,
  satelliteSpeed,
  weaponSlot,
  weaponTicks,
  xpPerGem,
  xpToNext,
} from '../../src/core/stats';
import type { HeroKind, ItemKind } from '../../src/core/types';

/** A holder of `hero` with its own weapon plus `items` at the given levels. */
function holder(hero: HeroKind, items: readonly [ItemKind, number][] = []): Holder {
  const p = { hero, build: startBuild(hero, HERO_STATS[hero].weapon) };
  for (const [item, level] of items) giveItem(p, item, level);
  return p;
}

describe('weapon stats (specs/009-build-slots T009, FR-003)', () => {
  it('reads Bolt at levels 1 and 8 from the table: level 8 is damage 6, 15 ticks, 6 Bolts', () => {
    for (const level of [1, WEAPON_TOP_LEVEL]) {
      const p = holder('dash', [['bolt', level]]);
      const slot = weaponSlot(p, 'bolt')!;
      const row = WEAPON_LEVELS.bolt[level - 1]!;
      expect([boltDamage(p), boltTicks(p, slot), boltsPerShot(p, slot)]).toEqual([
        row.damage,
        row.ticks,
        row.count,
      ]);
    }
    const top = holder('dash', [['bolt', 8]]);
    const slot = weaponSlot(top, 'bolt')!;
    expect([boltDamage(top), boltTicks(top, slot), boltsPerShot(top, slot)]).toEqual([6, 15, 6]);
    expect([boltDamage(holder('dash')), boltTicks(top, { level: 1 })]).toEqual([1, 45]);
  });

  it('reads Pulse at levels 1 and 8 from the table', () => {
    for (const level of [1, WEAPON_TOP_LEVEL]) {
      const p = holder('brick', [['pulse', level]]);
      const slot = weaponSlot(p, 'pulse')!;
      const row = WEAPON_LEVELS.pulse[level - 1]!;
      expect([pulseHalf(p, slot), pulseDamage(p, slot), pulseTicks(p, slot)]).toEqual([
        row.half,
        row.damage,
        row.ticks,
      ]);
    }
  });

  it('reads Satellites at levels 1 and 8 from the table', () => {
    for (const level of [1, WEAPON_TOP_LEVEL]) {
      const p = holder('dash', [['satellites', level]]);
      const slot = weaponSlot(p, 'satellites')!;
      const row = WEAPON_LEVELS.satellites[level - 1]!;
      expect([
        satelliteCount(p, slot),
        satelliteDamage(p, slot),
        satelliteSpeed(p, slot),
        rehitTicks(p, slot),
      ]).toEqual([row.count, row.damage, row.speed, row.rehit]);
    }
  });

  it("floors Orbit's timers once: Bolt 45 → 33, Satellites re-hit 20 → 15, Pulse 15 → 11", () => {
    const orbit = holder('orbit', [
      ['bolt', 1],
      ['pulse', 1],
    ]);
    expect(weaponTicks(orbit, 45)).toBe(33);
    expect(boltTicks(orbit, weaponSlot(orbit, 'bolt')!)).toBe(33);
    expect(rehitTicks(orbit, weaponSlot(orbit, 'satellites')!)).toBe(15);
    expect(pulseTicks(orbit, weaponSlot(orbit, 'pulse')!)).toBe(11);
    for (const hero of ['dash', 'brick'] as const) expect(weaponTicks(holder(hero), 45)).toBe(45);
  });

  it('gives no Bolt damage without Bolt and reports item levels, 0 when not held', () => {
    const brick = holder('brick', [['gemPull', 3]]);
    expect(boltDamage(brick)).toBe(0);
    expect(weaponSlot(brick, 'bolt')).toBeUndefined();
    expect([
      itemLevel(brick, 'pulse'),
      itemLevel(brick, 'gemPull'),
      itemLevel(brick, 'bolt'),
    ]).toEqual([1, 3, 0]);
  });

  it('measures the satellite ring 45 past the holder’s body half (Dash 57, Brick 65, Orbit 60)', () => {
    expect(HERO_KINDS.map((hero) => satelliteRing(holder(hero)))).toEqual([57, 65, 60]);
    expect(HERO_KINDS.map((hero) => heroHalf({ hero }))).toEqual([12, 20, 15]);
  });
});

describe('hero and passive stats (spec 003 R1, specs/009-build-slots "Passive items")', () => {
  it('adds each passive level to the hero stat, up to the top level', () => {
    const top = PASSIVE_STATS.quickStep.top;
    expect([PASSIVE_STATS.sturdyFrame.top, PASSIVE_STATS.gemPull.top]).toEqual([top, top]);
    const stats = (p: Holder) => [heroSpeed(p), maxHealth(p), pickupRadius(p)];
    expect(stats(holder('dash'))).toEqual([3, 600, 96]);
    expect(
      stats(
        holder('dash', [
          ['quickStep', top],
          ['sturdyFrame', top],
          ['gemPull', top],
        ]),
      ),
    ).toEqual([4.25, 1100, 216]);
    expect(stats(holder('brick'))).toEqual([2, 900, PICKUP_RADIUS]);
    expect(stats(holder('orbit'))).toEqual([HERO_SPEED, 700, PICKUP_RADIUS]);
  });

  it("gives Orbit 1.5 experience per gem and the others 1 (Orbit's passive)", () => {
    expect(HERO_KINDS.map((hero) => xpPerGem(holder(hero)))).toEqual([GEM_XP, GEM_XP, 1.5]);
  });

  it('needs strictly more experience for each level', () => {
    expect([1, 2, 3, 4].map(xpToNext)).toEqual([5, 9, 13, 17]);
    for (let level = 1; level < 50; level++) {
      expect(xpToNext(level + 1)).toBeGreaterThan(xpToNext(level));
    }
  });
});
