import { describe, expect, it } from 'vitest';
import { DASH_MAX_HEALTH } from '../../src/core/balance';
import { dropGem } from '../../src/core/gems';
import { hashState } from '../../src/core/hash';
import { drawOffers } from '../../src/core/offers';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { createRng, nextInt } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import type { RunState, UpgradeKind } from '../../src/core/types';
import {
  noUpgrades,
  UPGRADE_KINDS,
  UPGRADE_MAX_LEVEL,
  UPGRADE_WEAPON,
  xpToNext,
} from '../../src/core/upgrades';

function newRun(seed = 5): RunState {
  return createRun({ seed, heroes: ['dash'], invulnerable: false });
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

  it('replaces the events with one upgrade on a valid choice and returns true (data-model.md)', () => {
    const state = aboutToLevel();
    expect(stepRun(state, [])).toBe(true);
    expect(state.events.map((event) => event.kind)).toEqual(['gem', 'levelUp']);
    const events = state.events;
    const hash = hashState(state);
    expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 7 }])).toBe(false);
    expect(state.events).toBe(events);
    expect(hashState(state)).toBe(hash);
    expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }])).toBe(true);
    expect(state.events).toEqual([{ kind: 'upgrade', player: 0, enemy: null, count: 1 }]);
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
    player.health = DASH_MAX_HEALTH - 300;
    player.offer = ['damage', 'vitality', 'reach'];
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 1 }]);
    expect(player.upgrades.vitality).toBe(1);
    expect(player.health).toBe(DASH_MAX_HEALTH - 200);
  });
});

describe('upgrade pool by weapon (spec 003 US4, SC-004)', () => {
  it("offers only general upgrades and the hero's own weapon upgrades over 200 level-ups", () => {
    for (const hero of HERO_KINDS) {
      const state = createRun({ seed: 21, heroes: [hero], invulnerable: false });
      const player = state.players[0]!;
      const weapon = HERO_STATS[hero].weapon;
      const seen = new Set<UpgradeKind>();
      for (let levelUp = 0; levelUp < 200; levelUp++) {
        player.offersOwed = 1;
        drawOffers(state);
        const offer = player.offer;
        if (offer === null) {
          // Every kind this hero can take is at max level: start over to keep drawing.
          player.upgrades = noUpgrades();
          continue;
        }
        for (const kind of offer) {
          expect([null, weapon]).toContain(UPGRADE_WEAPON[kind]);
          seen.add(kind);
        }
        stepRun(state, [{ moveX: 0, moveY: 0, choice: levelUp % offer.length }]);
      }
      // Every general kind and every kind of the hero's weapon shows up.
      const expected = UPGRADE_KINDS.filter((kind) =>
        [null, weapon].includes(UPGRADE_WEAPON[kind]),
      );
      expect([...seen].sort()).toEqual([...expected].sort());
    }
  });

  it("draws Dash's offers exactly as spec 002 did for the same seed and levels", () => {
    const SPEC_002_KINDS: readonly UpgradeKind[] = [
      'damage',
      'cooldown',
      'multishot',
      'speed',
      'vitality',
      'reach',
    ];
    for (let seed = 1; seed <= 50; seed++) {
      const state = createRun({ seed, heroes: ['dash'], invulnerable: false });
      const player = state.players[0]!;
      const levels = createRng(seed * 7919);
      for (const kind of SPEC_002_KINDS) player.upgrades[kind] = nextInt(levels, 6);
      const rng = { ...state.rng };
      player.offersOwed = 1;
      drawOffers(state);

      // Spec 002's draw: the six kinds below max level, picked one by one with the run's RNG.
      const pool = SPEC_002_KINDS.filter((kind) => player.upgrades[kind] < UPGRADE_MAX_LEVEL);
      const expected: UpgradeKind[] = [];
      while (expected.length < 3 && pool.length > 0) {
        expected.push(pool.splice(nextInt(rng, pool.length), 1)[0]!);
      }
      expect(player.offer ?? []).toEqual(expected);
      expect(state.rng).toEqual(rng);
    }
  });
});
