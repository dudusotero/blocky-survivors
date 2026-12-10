import { describe, expect, it } from 'vitest';
import { GEM_XP, HERO_SPEED, PICKUP_RADIUS } from '../../src/core/balance';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import {
  levelAdditions,
  PASSIVE_STATS,
  WEAPON_LEVELS,
  WEAPON_TOP_LEVEL,
} from '../../src/core/items';
import { giveItem, startBuild } from '../../src/core/offers';
import {
  boltDamage,
  boltsPerShot,
  boltTicks,
  heroHalf,
  heroSpeed,
  hopwireDamage,
  hopwireHits,
  hopwireJump,
  hopwireTicks,
  skimmerDamage,
  skimmerHalf,
  skimmerSpeed,
  skimmerTicks,
  skimmerTiles,
  emberstepDamage,
  emberstepHalf,
  emberstepLife,
  emberstepTicks,
  swathDamage,
  swathReach,
  swathSwipes,
  swathTicks,
  swathWidth,
  stamperBlocks,
  stamperDamage,
  stamperHalf,
  stamperTicks,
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
  tagalongDamage,
  tagalongDrones,
  tagalongRange,
  tagalongTicks,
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
    expect([boltDamage(holder('dash')), boltTicks(top, { item: 'bolt', level: 1 })]).toEqual([
      1, 45,
    ]);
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

describe('Hopwire stats (specs/011-new-weapons-1 T009, SC-001)', () => {
  it('reads every level 1 to 8 from the table for every hero but Orbit, whose timers are shorter', () => {
    for (const hero of HERO_KINDS) {
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        const p = holder(hero, [['hopwire', level]]);
        const slot = weaponSlot(p, 'hopwire')!;
        const row = WEAPON_LEVELS.hopwire[level - 1]!;
        expect(
          [hopwireHits(p, slot), hopwireDamage(p, slot), hopwireJump(p, slot)],
          `${hero} ${level}`,
        ).toEqual([row.hits, row.damage, row.jump]);
        expect(hopwireTicks(p, slot), `${hero} ${level}`).toBe(weaponTicks(p, row.ticks));
        if (hero !== 'orbit') expect(hopwireTicks(p, slot)).toBe(row.ticks);
      }
    }
  });

  it('raises a stat at every level and lists what each level adds', () => {
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      const changes = levelAdditions('hopwire', level);
      expect(changes.length, `level ${level}`).toBeGreaterThan(0);
      const before = WEAPON_LEVELS.hopwire[level - 2]!;
      const after = WEAPON_LEVELS.hopwire[level - 1]!;
      const field = {
        hopwireHits: 'hits',
        hopwireDamage: 'damage',
        hopwireTicks: 'ticks',
        hopwireJump: 'jump',
      } as const;
      for (const { stat, amount } of changes) {
        const key = field[stat as keyof typeof field];
        expect(amount).toBeCloseTo(after[key] - before[key], 9);
      }
    }
    expect(levelAdditions('hopwire', 8)).toEqual([
      { stat: 'hopwireHits', amount: 5 },
      { stat: 'hopwireDamage', amount: 2.5 },
      { stat: 'hopwireTicks', amount: -18 },
    ]);
  });
});

describe('Stamper stats (specs/011-new-weapons-1 T016, SC-001)', () => {
  it('reads every level 1 to 8 from the table for every hero but Orbit, whose timers are shorter', () => {
    for (const hero of HERO_KINDS) {
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        const p = holder(hero, [['stamper', level]]);
        const slot = weaponSlot(p, 'stamper')!;
        const row = WEAPON_LEVELS.stamper[level - 1]!;
        expect(
          [stamperBlocks(p, slot), stamperHalf(p, slot), stamperDamage(p, slot)],
          `${hero} ${level}`,
        ).toEqual([row.blocks, row.half, row.damage]);
        expect(stamperTicks(p, slot), `${hero} ${level}`).toBe(weaponTicks(p, row.ticks));
        if (hero !== 'orbit') expect(stamperTicks(p, slot)).toBe(row.ticks);
      }
    }
  });

  it('raises a stat at every level and lists what each level adds', () => {
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      const changes = levelAdditions('stamper', level);
      expect(changes.length, `level ${level}`).toBeGreaterThan(0);
      const before = WEAPON_LEVELS.stamper[level - 2]!;
      const after = WEAPON_LEVELS.stamper[level - 1]!;
      const field = {
        stamperBlocks: 'blocks',
        stamperHalf: 'half',
        stamperDamage: 'damage',
        stamperTicks: 'ticks',
      } as const;
      for (const { stat, amount } of changes) {
        const key = field[stat as keyof typeof field];
        expect(amount).toBeCloseTo(after[key] - before[key], 9);
        // Every change is a gain: more blocks, size or damage, or fewer ticks.
        expect(stat === 'stamperTicks' ? amount < 0 : amount > 0, `${stat} ${level}`).toBe(true);
      }
    }
    expect(levelAdditions('stamper', 8)).toEqual([
      { stat: 'stamperBlocks', amount: 1 },
      { stat: 'stamperDamage', amount: 1 },
      { stat: 'stamperTicks', amount: -9 },
    ]);
  });
});

describe('Skimmer stats (specs/011-new-weapons-1 T023, SC-001)', () => {
  it('reads every level 1 to 8 from the table for every hero but Orbit, whose timers are shorter', () => {
    for (const hero of HERO_KINDS) {
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        const p = holder(hero, [['skimmer', level]]);
        const slot = weaponSlot(p, 'skimmer')!;
        const row = WEAPON_LEVELS.skimmer[level - 1]!;
        expect(
          [skimmerTiles(p, slot), skimmerDamage(p, slot), skimmerSpeed(slot), skimmerHalf(p)],
          `${hero} ${level}`,
        ).toEqual([row.tiles, row.damage, row.speed, 10]);
        expect(skimmerTicks(p, slot), `${hero} ${level}`).toBe(weaponTicks(p, row.ticks));
        if (hero !== 'orbit') expect(skimmerTicks(p, slot)).toBe(row.ticks);
      }
    }
  });

  it('raises a stat at every level and lists what each level adds', () => {
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      const changes = levelAdditions('skimmer', level);
      expect(changes.length, `level ${level}`).toBeGreaterThan(0);
      const before = WEAPON_LEVELS.skimmer[level - 2]!;
      const after = WEAPON_LEVELS.skimmer[level - 1]!;
      const field = {
        skimmerTiles: 'tiles',
        skimmerDamage: 'damage',
        skimmerTicks: 'ticks',
        skimmerSpeed: 'speed',
      } as const;
      for (const { stat, amount } of changes) {
        const key = field[stat as keyof typeof field];
        expect(amount).toBeCloseTo(after[key] - before[key], 9);
        // Every change is a gain: more tiles, damage or speed, or fewer ticks.
        expect(stat === 'skimmerTicks' ? amount < 0 : amount > 0, `${stat} ${level}`).toBe(true);
      }
    }
    expect(levelAdditions('skimmer', 8)).toEqual([
      { stat: 'skimmerTiles', amount: 1 },
      { stat: 'skimmerDamage', amount: 1 },
      { stat: 'skimmerTicks', amount: -8 },
    ]);
  });
});

describe('Swath stats (specs/012-new-weapons-2 T007, SC-001)', () => {
  it('reads every level 1 to 8 from the table for every hero but Orbit, whose timers are shorter', () => {
    for (const hero of HERO_KINDS) {
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        const p = holder(hero, [['swath', level]]);
        const slot = weaponSlot(p, 'swath')!;
        const row = WEAPON_LEVELS.swath[level - 1]!;
        expect(
          [swathSwipes(p, slot), swathDamage(p, slot), swathWidth(p, slot), swathReach(p)],
          `${hero} ${level}`,
        ).toEqual([1, row.damage, row.width, 80]);
        expect(swathTicks(p, slot), `${hero} ${level}`).toBe(weaponTicks(p, row.ticks));
        if (hero !== 'orbit') expect(swathTicks(p, slot)).toBe(row.ticks);
      }
    }
  });

  it('raises a stat at every level and lists what each level adds', () => {
    const field = { swathDamage: 'damage', swathTicks: 'ticks', swathWidth: 'width' } as const;
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      const changes = levelAdditions('swath', level);
      expect(changes.length, `level ${level}`).toBeGreaterThan(0);
      const before = WEAPON_LEVELS.swath[level - 2]!;
      const after = WEAPON_LEVELS.swath[level - 1]!;
      for (const { stat, amount } of changes) {
        const key = field[stat as keyof typeof field];
        expect(amount).toBeCloseTo(after[key] - before[key], 9);
        // Every change is a gain: more damage or width, or fewer ticks.
        expect(stat === 'swathTicks' ? amount < 0 : amount > 0, `${stat} ${level}`).toBe(true);
      }
    }
  });
});

describe('Emberstep stats (specs/012-new-weapons-2 T017, SC-001)', () => {
  it('reads every level 1 to 8 from the table for every hero, burning every 20 ticks but for Orbit', () => {
    for (const hero of HERO_KINDS) {
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        const p = holder(hero, [['emberstep', level]]);
        const slot = weaponSlot(p, 'emberstep')!;
        const row = WEAPON_LEVELS.emberstep[level - 1]!;
        expect(
          [emberstepDamage(p, slot), emberstepHalf(p, slot), emberstepLife(p, slot)],
          `${hero} ${level}`,
        ).toEqual([row.damage, row.half, row.life]);
        expect(emberstepTicks(p, slot), `${hero} ${level}`).toBe(weaponTicks(p, 20));
        if (hero !== 'orbit') expect(emberstepTicks(p, slot)).toBe(20);
      }
    }
  });

  it('raises a stat at every level and lists what each level adds', () => {
    const field = {
      emberstepDamage: 'damage',
      emberstepHalf: 'half',
      emberstepLife: 'life',
    } as const;
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      const changes = levelAdditions('emberstep', level);
      expect(changes.length, `level ${level}`).toBeGreaterThan(0);
      const before = WEAPON_LEVELS.emberstep[level - 2]!;
      const after = WEAPON_LEVELS.emberstep[level - 1]!;
      for (const { stat, amount } of changes) {
        const key = field[stat as keyof typeof field];
        expect(amount).toBeCloseTo(after[key] - before[key], 9);
        expect(amount > 0, `${stat} ${level}`).toBe(true);
      }
    }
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
    ).toEqual([4, 700, 216]);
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

describe('Tagalong stats (specs/012-new-weapons-2 T026, SC-001)', () => {
  it('reads every level 1 to 8 from the table for every hero, Orbit’s volleys sooner', () => {
    for (const hero of HERO_KINDS) {
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        const p = holder(hero, [['tagalong', level]]);
        const slot = weaponSlot(p, 'tagalong')!;
        const row = WEAPON_LEVELS.tagalong[level - 1]!;
        expect(
          [tagalongDrones(p, slot), tagalongDamage(p, slot), tagalongRange(p, slot)],
          `${hero} ${level}`,
        ).toEqual([row.drones, row.damage, row.range]);
        expect(tagalongTicks(p, slot), `${hero} ${level}`).toBe(weaponTicks(p, row.ticks));
        if (hero !== 'orbit') expect(tagalongTicks(p, slot)).toBe(row.ticks);
      }
    }
  });

  it('raises a stat at every level and lists what each level adds', () => {
    const field = {
      tagalongDrones: 'drones',
      tagalongDamage: 'damage',
      tagalongTicks: 'ticks',
      tagalongRange: 'range',
    } as const;
    for (let level = 2; level <= WEAPON_TOP_LEVEL; level++) {
      const changes = levelAdditions('tagalong', level);
      expect(changes.length, `level ${level}`).toBeGreaterThan(0);
      const before = WEAPON_LEVELS.tagalong[level - 2]!;
      const after = WEAPON_LEVELS.tagalong[level - 1]!;
      for (const { stat, amount } of changes) {
        const key = field[stat as keyof typeof field];
        expect(amount).toBeCloseTo(after[key] - before[key], 9);
        // Fewer ticks between volleys is a gain.
        expect(key === 'ticks' ? amount < 0 : amount > 0, `${stat} ${level}`).toBe(true);
      }
    }
  });
});
