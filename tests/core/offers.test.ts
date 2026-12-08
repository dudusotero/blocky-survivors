import { describe, expect, it } from 'vitest';
import { HERO_MAX_HEALTH } from '../../src/core/balance';
import { dropGem } from '../../src/core/gems';
import { hashState } from '../../src/core/hash';
import { drawOffers } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import type { RunState } from '../../src/core/types';
import { UPGRADE_KINDS, UPGRADE_MAX_LEVEL, xpToNext } from '../../src/core/upgrades';

function newRun(seed = 5): RunState {
  return createRun({ seed, playerCount: 1, invulnerable: false });
}

/** A run whose next tick levels player 0 up `levels` times (gem on the hero). */
function aboutToLevel(levels = 1): RunState {
  const state = newRun();
  let xp = -1;
  for (let level = 1; level <= levels; level++) xp += xpToNext(level);
  state.players[0]!.xp = xp;
  dropGem(state, 0, 0);
  return state;
}

describe('offers (US2 at core level)', () => {
  it('offers three different kinds, none at max level', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = newRun(seed);
      const player = state.players[0]!;
      player.upgrades.damage = UPGRADE_MAX_LEVEL;
      player.offersOwed = 1;
      drawOffers(state);
      const offer = player.offer!;
      expect(offer).toHaveLength(3);
      expect(new Set(offer).size).toBe(3);
      expect(offer).not.toContain('damage');
      expect(player.offersOwed).toBe(0);
    }
  });

  it('offers only the remaining kinds when fewer than three are left', () => {
    const state = newRun();
    const player = state.players[0]!;
    for (const kind of UPGRADE_KINDS) player.upgrades[kind] = UPGRADE_MAX_LEVEL;
    player.upgrades.speed = 2;
    player.upgrades.reach = 4;
    player.offersOwed = 1;
    drawOffers(state);
    expect([...player.offer!].sort()).toEqual(['reach', 'speed']);
  });

  it('shows no offer and does not pause when every upgrade is at max level', () => {
    const state = aboutToLevel();
    const player = state.players[0]!;
    for (const kind of UPGRADE_KINDS) player.upgrades[kind] = UPGRADE_MAX_LEVEL;
    stepRun(state, []);
    expect([player.level, player.offer, player.offersOwed]).toEqual([2, null, 0]);
    stepRun(state, []);
    expect(state.tick).toBe(2);
  });

  it('holds the run while an offer is pending until a valid choice', () => {
    const state = aboutToLevel();
    const player = state.players[0]!;
    stepRun(state, []);
    expect(player.offer).toHaveLength(3);
    const tick = state.tick;
    const hash = hashState(state);
    stepRun(state, [{ moveX: 127, moveY: 0 }]);
    stepRun(state, [{ moveX: 127, moveY: 0, choice: 3 }]);
    stepRun(state, [{ moveX: 127, moveY: 0, choice: -1 }]);
    stepRun(state, [{ moveX: 127, moveY: 0, choice: 0.5 }]);
    expect(state.tick).toBe(tick);
    expect(hashState(state)).toBe(hash);

    const kind = player.offer![1]!;
    stepRun(state, [{ moveX: 127, moveY: 0, choice: 1 }]);
    expect(player.upgrades[kind]).toBe(1);
    expect(player.offer).toBeNull();
    expect(state.tick).toBe(tick);
    stepRun(state, []);
    expect(state.tick).toBe(tick + 1);
  });

  it('gives two owed offers one after the other', () => {
    const state = aboutToLevel(2);
    const player = state.players[0]!;
    stepRun(state, []);
    expect([player.level, player.offersOwed, player.offer?.length]).toEqual([3, 1, 3]);
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect([player.offersOwed, player.offer?.length]).toEqual([0, 3]);
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect(player.offer).toBeNull();
    expect(UPGRADE_KINDS.reduce((sum, kind) => sum + player.upgrades[kind], 0)).toBe(2);
  });

  it('heals 100 when Sturdy Frame is chosen', () => {
    const state = newRun();
    const player = state.players[0]!;
    player.health = HERO_MAX_HEALTH - 300;
    player.offer = ['damage', 'vitality', 'reach'];
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 1 }]);
    expect(player.upgrades.vitality).toBe(1);
    expect(player.health).toBe(HERO_MAX_HEALTH - 200);
  });
});
