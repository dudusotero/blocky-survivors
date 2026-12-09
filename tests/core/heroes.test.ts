import { describe, expect, it } from 'vitest';
import { GEM_SPEED, HERO_SPEED, PICKUP_RADIUS, SATELLITE_REHIT } from '../../src/core/balance';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { createRun, stepRun } from '../../src/core/run';
import type { HeroKind } from '../../src/core/types';
import {
  heroSpeed,
  noUpgrades,
  pickupRadius,
  rehitInterval,
  UPGRADE_MAX_LEVEL,
} from '../../src/core/upgrades';

/** Distance from the start after holding the same direction for `ticks` ticks. */
function distanceHeld(hero: HeroKind, ticks: number): number {
  const state = createRun({ seed: 4, heroes: [hero], invulnerable: false });
  for (let i = 0; i < ticks; i++) stepRun(state, [{ moveX: 127, moveY: -64 }]);
  const player = state.players[0]!;
  return Math.sqrt(player.x * player.x + player.y * player.y);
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
    const dash = { hero: 'dash' as const, upgrades: noUpgrades() };
    expect(heroSpeed(dash)).toBeGreaterThan(HERO_SPEED);
    expect(pickupRadius(dash)).toBeGreaterThan(PICKUP_RADIUS);
  });

  it('flies gems faster than every hero at max Quick Step (review note e)', () => {
    for (const hero of HERO_KINDS) {
      const upgrades = noUpgrades();
      upgrades.speed = UPGRADE_MAX_LEVEL;
      expect(GEM_SPEED).toBeGreaterThan(heroSpeed({ hero, upgrades }));
    }
  });

  it("shortens Orbit's weapon timer: its re-hit interval is 23 ticks (Orbit's passive)", () => {
    const orbit = { hero: 'orbit' as const, upgrades: noUpgrades() };
    expect(rehitInterval(orbit)).toBe(23);
    expect(rehitInterval(orbit)).toBeLessThan(SATELLITE_REHIT);
  });
});
