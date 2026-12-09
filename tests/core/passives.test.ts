import { describe, expect, it } from 'vitest';
import {
  BRICK_DAMAGE_TAKEN,
  BRICK_REGEN,
  GEM_XP,
  ORBIT_XP_MULTIPLIER,
  PULSE_MIN_TICKS,
} from '../../src/core/balance';
import { HERO_STATS } from '../../src/core/heroes';
import { PASSIVE_KINDS, PASSIVE_STATS, WEAPON_LEVELS } from '../../src/core/items';
import { applyCard, giveItem, startBuild } from '../../src/core/offers';
import { createRun } from '../../src/core/run';
import {
  areaFactor,
  boltDamage,
  boltHalf,
  boltsPerShot,
  contactFactor,
  damageFactor,
  heroSpeed,
  maxHealth,
  pickupRadius,
  pulseDamage,
  pulseHalf,
  pulseTicks,
  regenPerTick,
  satelliteCount,
  satelliteDamage,
  satelliteRing,
  timerPercent,
  weaponSlot,
  weaponTicks,
  xpPerGem,
  type Holder,
} from '../../src/core/stats';
import type { HeroKind, PassiveKind, Player, WeaponKind } from '../../src/core/types';

/** A holder of `hero` with its own weapon and then every other weapon, all at level 1. */
function armed(hero: HeroKind): Holder {
  const p = { hero, build: startBuild(hero, HERO_STATS[hero].weapon) };
  for (const weapon of ['bolt', 'pulse', 'satellites'] as const) giveItem(p, weapon, 1);
  return p;
}

function slot(p: Holder, weapon: WeaponKind) {
  return weaponSlot(p, weapon)!;
}

/** A fresh run's player 0 of `hero`. */
function runPlayer(hero: HeroKind): Player {
  return createRun({ seed: 3, heroes: [hero], invulnerable: false }).players[0]!;
}

/**
 * The stats each passive changes, read for a holder of every weapon, and whether they go up (+1)
 * or down (−1) with each level.
 */
const PROBES: Readonly<Record<PassiveKind, readonly [1 | -1, (p: Holder) => number[]]>> = {
  hardEdge: [
    1,
    (p) => [
      damageFactor(p),
      boltDamage(p),
      pulseDamage(p, slot(p, 'pulse')),
      satelliteDamage(p, slot(p, 'satellites')),
    ],
  ],
  tightSpring: [-1, (p) => [timerPercent(p)]],
  wideGrid: [
    1,
    (p) => [areaFactor(p), boltHalf(p), pulseHalf(p, slot(p, 'pulse')), satelliteRing(p)],
  ],
  spareParts: [
    1,
    (p) => [
      boltsPerShot(p, slot(p, 'bolt')),
      satelliteCount(p, slot(p, 'satellites')),
      pulseDamage(p, slot(p, 'pulse')),
    ],
  ],
  quickStep: [1, (p) => [heroSpeed(p)]],
  sturdyFrame: [1, (p) => [maxHealth(p)]],
  gemPull: [1, (p) => [pickupRadius(p)]],
  thickPlating: [-1, (p) => [contactFactor(p)]],
  selfRepair: [1, (p) => [regenPerTick(p)]],
  fastLearner: [1, (p) => [xpPerGem(p)]],
};

describe('passive items (specs/009-build-slots FR-008, US3)', () => {
  it.each(PASSIVE_KINDS)('%s changes its stat strictly at every level 1..top', (passive) => {
    const [direction, probe] = PROBES[passive];
    for (const hero of ['dash', 'brick', 'orbit'] as const) {
      const p = armed(hero);
      let before = probe(p);
      for (let level = 1; level <= PASSIVE_STATS[passive].top; level++) {
        giveItem(p, passive, level);
        const after = probe(p);
        after.forEach((value, i) => {
          const label = `${hero}, ${passive} ${level}, stat ${i}`;
          if (direction > 0) expect(value, label).toBeGreaterThan(before[i]!);
          else expect(value, label).toBeLessThan(before[i]!);
        });
        before = after;
      }
    }
  });

  it('Tight Spring never lengthens a weapon timer', () => {
    for (const base of [15, 20, 45]) {
      const p = armed('dash');
      let before = weaponTicks(p, base);
      for (let level = 1; level <= PASSIVE_STATS.tightSpring.top; level++) {
        giveItem(p, 'tightSpring', level);
        expect(weaponTicks(p, base)).toBeLessThanOrEqual(before);
        before = weaponTicks(p, base);
      }
    }
  });

  it('Hard Edge raises both Bolt and Pulse damage per hit for a hero holding both (US3-1)', () => {
    const p = runPlayer('dash');
    giveItem(p, 'pulse', 1);
    const bolt = boltDamage(p);
    const pulse = pulseDamage(p, slot(p, 'pulse'));
    applyCard(p, { item: 'hardEdge', card: 'new', level: 1 });
    expect(boltDamage(p)).toBeGreaterThan(bolt);
    expect(pulseDamage(p, slot(p, 'pulse'))).toBeGreaterThan(pulse);
    expect(boltDamage(p)).toBeCloseTo(WEAPON_LEVELS.bolt[0]!.damage * 1.17, 9);
    expect(pulseDamage(p, slot(p, 'pulse'))).toBeCloseTo(WEAPON_LEVELS.pulse[0]!.damage * 1.17, 9);
  });

  it('applies a passive taken before a weapon to that weapon taken after it', () => {
    const p = runPlayer('dash');
    giveItem(p, 'hardEdge', 3);
    giveItem(p, 'wideGrid', 2);
    giveItem(p, 'spareParts', 1);
    applyCard(p, { item: 'pulse', card: 'new', level: 1 });
    applyCard(p, { item: 'satellites', card: 'new', level: 1 });
    const pulse = slot(p, 'pulse');
    const satellites = slot(p, 'satellites');
    expect(pulseDamage(p, pulse)).toBeCloseTo(WEAPON_LEVELS.pulse[0]!.damage * 1.51 * 1.2, 9);
    expect(pulseHalf(p, pulse)).toBeCloseTo(WEAPON_LEVELS.pulse[0]!.half * 1.16, 9);
    expect(satelliteDamage(p, satellites)).toBeCloseTo(
      WEAPON_LEVELS.satellites[0]!.damage * 1.51,
      9,
    );
    expect(satelliteCount(p, satellites)).toBe(WEAPON_LEVELS.satellites[0]!.count + 1);
    expect(satelliteRing(p)).toBeCloseTo((45 + HERO_STATS.dash.half) * 1.16, 9);
  });

  it('gives Orbit with Tight Spring 5 a Pulse of 7 ticks (floor(15 × 60 × 75 / 10000) = 6, raised to PULSE_MIN_TICKS)', () => {
    const p = runPlayer('orbit');
    giveItem(p, 'pulse', 1);
    giveItem(p, 'tightSpring', 5);
    expect(timerPercent(p)).toBe(60);
    expect(weaponTicks(p, 15)).toBe(Math.floor((15 * 60 * 75) / 10000));
    expect(weaponTicks(p, 15)).toBe(6);
    expect(pulseTicks(p, slot(p, 'pulse'))).toBe(PULSE_MIN_TICKS);
    expect(pulseTicks(p, slot(p, 'pulse'))).toBeGreaterThanOrEqual(PULSE_MIN_TICKS);
  });

  it('multiplies Thick Plating with Brick’s contact factor', () => {
    const brick = runPlayer('brick');
    const dash = runPlayer('dash');
    expect(contactFactor(brick)).toBe(BRICK_DAMAGE_TAKEN);
    for (const p of [brick, dash]) giveItem(p, 'thickPlating', 5);
    expect(contactFactor(dash)).toBeCloseTo(0.9, 12);
    expect(contactFactor(brick)).toBeCloseTo(BRICK_DAMAGE_TAKEN * 0.9, 12);
  });

  it('adds Self Repair to Brick’s regeneration', () => {
    const brick = runPlayer('brick');
    const dash = runPlayer('dash');
    expect(regenPerTick(brick)).toBe(BRICK_REGEN);
    expect(regenPerTick(dash)).toBe(0);
    for (const p of [brick, dash]) giveItem(p, 'selfRepair', 5);
    expect(regenPerTick(dash)).toBeCloseTo(0.01, 12);
    expect(regenPerTick(brick)).toBeCloseTo(BRICK_REGEN + 0.01, 12);
  });

  it('multiplies Fast Learner with Orbit’s experience per gem', () => {
    const orbit = runPlayer('orbit');
    const dash = runPlayer('dash');
    expect(xpPerGem(orbit)).toBe(GEM_XP * ORBIT_XP_MULTIPLIER);
    for (const p of [orbit, dash]) giveItem(p, 'fastLearner', 5);
    expect(xpPerGem(dash)).toBeCloseTo(GEM_XP * 1.4, 12);
    expect(xpPerGem(orbit)).toBeCloseTo(GEM_XP * ORBIT_XP_MULTIPLIER * 1.4, 12);
  });

  it('heals Sturdy Frame’s 20 when its card is taken, NEW or level', () => {
    const p = runPlayer('dash');
    const base = maxHealth(p);
    p.health = 50;
    applyCard(p, { item: 'sturdyFrame', card: 'new', level: 1 });
    expect(maxHealth(p)).toBe(base + 20);
    expect(p.health).toBe(70);
    applyCard(p, { item: 'sturdyFrame', card: 'level', level: 2 });
    expect(maxHealth(p)).toBe(base + 40);
    expect(p.health).toBe(90);
    p.health = base + 30;
    applyCard(p, { item: 'sturdyFrame', card: 'level', level: 3 });
    expect(maxHealth(p)).toBe(base + 60);
    expect(p.health).toBe(base + 50);
  });
});
