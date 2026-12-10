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
    const bolt = {
      owner: 0,
      x: 100 - BOLT_SPEED,
      y: 20,
      dx: 1,
      dy: 0,
      travelled: 0,
      pierce: 1,
      hit: [],
      rivet: false,
    };
    state.bolts.push({ id: 51, px: bolt.x, py: bolt.y, ...bolt });
    state.nextId = 52;
    updateBolts(state);
    expect(state.kills).toBe(1);
    expect(state.gems).toEqual([
      { id: 52, x: 100, y: 20, px: 100, py: 20, target: -1, value: 1, waited: 0 },
    ]);
  });

  it('merges the oldest waiting gem into its nearest waiting gem at the cap (US2 scenario 1)', () => {
    const state = newRun();
    const sum = () => state.gems.reduce((total, gem) => total + gem.value, 0);
    // Gem 0 at x 1000; the next ones every 10 units from 1030, so gem 1 (x 1030) is nearest; then
    // a gem at x 970 ties with it at distance 30 and loses, since its id is higher.
    for (let i = 0; i < GEM_CAP - 1; i++) dropGem(state, i === 0 ? 1000 : 1020 + i * 10, 0);
    dropGem(state, 970, 0);
    const [oldest, nearest] = [state.gems[0]!, state.gems[1]!];
    expect(state.gems).toHaveLength(GEM_CAP);
    const before = sum();
    dropGem(state, -500, 40);
    expect(state.gems).toHaveLength(GEM_CAP);
    expect(sum()).toBe(before + 1);
    expect(state.gems.some((gem) => gem.id === oldest.id)).toBe(false);
    expect(nearest.value).toBe(2);
    expect([nearest.x, nearest.y]).toEqual([1030, 0]);
    expect(state.merges).toEqual([{ id: oldest.id, x: 1000, y: 0, into: nearest.id }]);
    expect(state.gems.at(-1)).toMatchObject({ x: -500, y: 40, value: 1, waited: 0 });
  });

  it('merges the second-oldest gem into the oldest when fewer than two gems wait (FR-004)', () => {
    const state = newRun();
    for (let i = 0; i < GEM_CAP; i++) dropGem(state, 1000 + i, 0);
    for (const gem of state.gems.slice(0, -1)) gem.target = 0;
    const [oldest, second] = [state.gems[0]!, state.gems[1]!];
    dropGem(state, 0, 0);
    expect(state.gems).toHaveLength(GEM_CAP);
    expect(state.gems[0]).toBe(oldest);
    expect(oldest).toMatchObject({ value: 2, target: 0 });
    expect(state.merges).toEqual([{ id: second.id, x: second.x, y: 0, into: oldest.id }]);
    expect(state.gems.reduce((total, gem) => total + gem.value, 0)).toBe(GEM_CAP + 1);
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
