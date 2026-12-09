import { describe, expect, it } from 'vitest';
import { BOLT_SPEED, GEM_CAP } from '../../src/core/balance';
import { updateBolts } from '../../src/core/combat';
import { dropGem, updateGems } from '../../src/core/gems';
import { PASSIVE_STATS } from '../../src/core/items';
import { giveItem } from '../../src/core/offers';
import { createRun } from '../../src/core/run';
import type { HeroKind, RunState } from '../../src/core/types';
import { heroSpeed, pickupRadius, xpPerGem, xpToNext } from '../../src/core/stats';

function newRun(invulnerable = false, hero: HeroKind = 'dash'): RunState {
  return createRun({ seed: 3, heroes: [hero], invulnerable });
}

describe('gems (US1 scenarios 1 and 2)', () => {
  it('drops a gem where a Cube is killed', () => {
    const state = newRun();
    state.enemies.push({ id: 50, kind: 'cube', x: 100, y: 20, px: 100, py: 20, health: 1 });
    state.nextId = 51;
    const bolt = { owner: 0, x: 100 - BOLT_SPEED, y: 20, dx: 1, dy: 0, travelled: 0 };
    state.bolts.push({ id: 51, px: bolt.x, py: bolt.y, ...bolt });
    state.nextId = 52;
    updateBolts(state);
    expect(state.kills).toBe(1);
    expect(state.gems).toEqual([{ id: 52, x: 100, y: 20, px: 100, py: 20, target: -1 }]);
  });

  it('removes the oldest gem when a drop would exceed the cap', () => {
    const state = newRun();
    for (let i = 0; i <= GEM_CAP; i++) dropGem(state, 1000 + i, 0);
    expect(state.gems).toHaveLength(GEM_CAP);
    expect(state.gems[0]!.x).toBe(1001);
    expect(state.gems.at(-1)!.x).toBe(1000 + GEM_CAP);
  });

  it('leaves a gem outside the pickup radius; one inside flies in and gives 1 experience', () => {
    const state = newRun();
    const radius = pickupRadius(state.players[0]!);
    dropGem(state, radius + 1, 0);
    dropGem(state, 0, radius);
    updateGems(state);
    expect(state.gems.map((g) => g.target)).toEqual([-1, 0]);
    expect(state.gems[0]!.x).toBe(radius + 1);
    expect(state.gems[1]!.y).toBeLessThan(radius);
    for (let i = 0; i < 20 && state.gems.length > 1; i++) updateGems(state);
    expect(state.gems).toHaveLength(1);
    expect(state.players[0]!.xp).toBe(1);
  });

  it('keeps flying to a hero who runs away at top speed and reaches it', () => {
    const state = newRun();
    const player = state.players[0]!;
    giveItem(player, 'quickStep', PASSIVE_STATS.quickStep.top);
    dropGem(state, -pickupRadius(player), 0);
    let ticks = 0;
    while (state.gems.length > 0 && ticks < 300) {
      updateGems(state);
      player.x += heroSpeed(player);
      ticks += 1;
    }
    expect(state.gems).toHaveLength(0);
    expect(player.xp).toBe(1);
  });

  it('raises the level when experience reaches the requirement, keeping the leftover', () => {
    const state = newRun();
    const player = state.players[0]!;
    player.xp = xpToNext(1) - 1;
    dropGem(state, 0, 0);
    updateGems(state);
    expect([player.level, player.xp, player.offersOwed]).toEqual([2, 0, 1]);
  });

  it('owes one offer per level when one collection crosses two requirements', () => {
    const state = newRun();
    const player = state.players[0]!;
    player.xp = xpToNext(1) + xpToNext(2) - 1;
    dropGem(state, 0, 0);
    updateGems(state);
    expect([player.level, player.xp, player.offersOwed]).toEqual([3, 0, 2]);
  });

  it('collects nothing in test mode with invulnerable', () => {
    const state = newRun(true);
    dropGem(state, 0, 0);
    updateGems(state);
    expect(state.gems).toHaveLength(1);
    expect(state.players[0]!.xp).toBe(0);
  });

  it("collects a gem at the hero's own body size: Brick from farther than Dash", () => {
    const dash = newRun();
    const brick = newRun(false, 'brick');
    for (const state of [dash, brick]) {
      dropGem(state, 30, 0); // within GEM_SPEED + 20 + GEM_HALF, beyond GEM_SPEED + 12 + GEM_HALF
      updateGems(state);
    }
    expect(dash.gems).toHaveLength(1);
    expect(brick.gems).toHaveLength(0);
  });
});

describe("Orbit's experience passive (US3-2, SC-003)", () => {
  it('gives Orbit 1.5 experience per gem where Dash gains 1', () => {
    expect(xpPerGem({ hero: 'dash', build: { weapons: [], passives: [] } })).toBe(1);
    const state = newRun(false, 'orbit');
    dropGem(state, 0, 0);
    updateGems(state);
    expect(state.players[0]!.xp).toBe(1.5);
  });
});
