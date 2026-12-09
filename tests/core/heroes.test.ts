import { describe, expect, it } from 'vitest';
import { GEM_SPEED, HERO_SPEED, PICKUP_RADIUS } from '../../src/core/balance';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { PASSIVE_STATS, WEAPON_LEVELS } from '../../src/core/items';
import { giveItem, startBuild } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { heroSpeed, pickupRadius, rehitTicks, weaponSlot } from '../../src/core/stats';
import type { HeroKind } from '../../src/core/types';

/** Distance from the start after holding the same direction for `ticks` ticks. */
function distanceHeld(hero: HeroKind, ticks: number): number {
  const state = createRun({ seed: 4, heroes: [hero], invulnerable: false });
  for (let i = 0; i < ticks; i++) stepRun(state, [{ moveX: 127, moveY: -64 }]);
  const player = state.players[0]!;
  return Math.sqrt(player.x * player.x + player.y * player.y);
}

/** A holder of `hero` with only its own weapon. */
function holder(hero: HeroKind) {
  return { hero, build: startBuild(hero, HERO_STATS[hero].weapon) };
}

describe('heroes (US1, SC-001, SC-003)', () => {
  it('lists the three heroes in select order, each with its own weapon', () => {
    expect(HERO_KINDS).toEqual(['dash', 'brick', 'orbit']);
    expect(HERO_KINDS.map((hero) => HERO_STATS[hero].weapon)).toEqual([
      'bolt',
      'pulse',
      'satellites',
    ]);
  });

  it('moves Brick less far than Orbit, and Orbit less far than Dash, in the same time', () => {
    const [dash, brick, orbit] = (['dash', 'brick', 'orbit'] as const).map((hero) =>
      distanceHeld(hero, 120),
    );
    expect(brick).toBeLessThan(orbit!);
    expect(orbit).toBeLessThan(dash!);
  });

  it("gives Dash more speed and a longer gem pull than the base values (Dash's passive)", () => {
    const dash = holder('dash');
    expect(heroSpeed(dash)).toBeGreaterThan(HERO_SPEED);
    expect(pickupRadius(dash)).toBeGreaterThan(PICKUP_RADIUS);
  });

  it('flies gems faster than every hero at top Quick Step (review note e)', () => {
    for (const hero of HERO_KINDS) {
      const p = holder(hero);
      giveItem(p, 'quickStep', PASSIVE_STATS.quickStep.top);
      expect(GEM_SPEED).toBeGreaterThan(heroSpeed(p));
    }
  });

  it("shortens Orbit's weapon timers: its re-hit interval is 15 ticks (Orbit's passive)", () => {
    const orbit = holder('orbit');
    const slot = weaponSlot(orbit, 'satellites')!;
    expect(rehitTicks(orbit, slot)).toBe(15);
    expect(rehitTicks(orbit, slot)).toBeLessThan(WEAPON_LEVELS.satellites[0]!.rehit);
  });
});
