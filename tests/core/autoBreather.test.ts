import { describe, expect, it } from 'vitest';
import { BREATHER_HEAL } from '../../src/core/balance';
import { dropGem } from '../../src/core/gems';
import { FUSIONS } from '../../src/core/fusions';
import { hashState } from '../../src/core/hash';
import { PASSIVE_KINDS, topLevel, WEAPON_KINDS } from '../../src/core/items';
import { BREATHER, isBreatherAlone } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { maxHealth, xpToNext } from '../../src/core/stats';
import type { InputCommand, ItemKind, RunState, StartItem } from '../../src/core/types';
import { walkToGems } from './scripts';

const FULL_ITEMS = [
  ...WEAPON_KINDS.slice(0, 6),
  ...PASSIVE_KINDS.filter((item) => item !== 'sturdyFrame').slice(0, 5),
  'sturdyFrame',
] as ItemKind[];

/**
 * Six weapons and six passives at their top level, every fusion they make taken (specs/018-fusions):
 * every slot full, nothing left to raise or fuse.
 */
const FULL_BUILD: readonly StartItem[] = [
  ...FULL_ITEMS.map((item) => ({ item, level: topLevel(item) })),
  ...FUSIONS.filter((f) => FULL_ITEMS.includes(f.weapon) && FULL_ITEMS.includes(f.partner)).map(
    (f) => ({ item: f.fused, level: 1 }),
  ),
];

function fullRun(seed = 5): RunState {
  return createRun({ seed, heroes: ['dash'], invulnerable: false, startItems: FULL_BUILD });
}

/** Makes the next tick level player 0 up `levels` times (a gem on the hero), hurt so heals show. */
function aboutToLevel(state: RunState, levels = 1): void {
  const player = state.players[0]!;
  let xp = -1;
  for (let level = player.level; level < player.level + levels; level++) xp += xpToNext(level);
  player.xp = xp;
  player.health = maxHealth(player) / 2;
  dropGem(state, player.x, player.y);
}

const still: InputCommand = { moveX: 0, moveY: 0 };
const takeBreather: InputCommand = { moveX: 0, moveY: 0, choice: 0 };
const takeBreatherAuto: InputCommand = { moveX: 0, moveY: 0, choice: 0, autoBreather: true };
const heal = (state: RunState) => BREATHER_HEAL * maxHealth(state.players[0]!);
const eventKinds = (state: RunState) => state.events.map((event) => event.kind);

describe('auto-pick Breather (specs/014-auto-pick-breather)', () => {
  it('the full build offers Breather alone', () => {
    const state = fullRun();
    aboutToLevel(state);
    stepRun(state, [still]);
    expect(state.players[0]!.offer).toEqual([BREATHER]);
    expect(isBreatherAlone(state.players[0]!.offer)).toBe(true);
  });

  it('US1 AS2: taking Breather with the request turns the setting on, heals and settles the next owed offer', () => {
    const state = fullRun();
    aboutToLevel(state, 2);
    stepRun(state, [still]);
    const player = state.players[0]!;
    expect([player.offer, player.offersOwed, player.level]).toEqual([[BREATHER], 1, 3]);
    const health = player.health;
    const tick = state.tick;
    stepRun(state, [takeBreatherAuto]);
    expect(player.autoBreather).toBe(true);
    expect([player.offer, player.offersOwed, state.tick]).toEqual([null, 0, tick]);
    // Two Breathers in one decision step: the chosen one and the owed one, auto-picked.
    expect(player.health).toBeCloseTo(health + 2 * heal(state));
    expect(eventKinds(state)).toEqual(['upgrade']);
  });

  it('US1 AS3: the next level-up of an auto player never holds the run', () => {
    const state = fullRun();
    aboutToLevel(state);
    stepRun(state, [still]);
    stepRun(state, [takeBreatherAuto]);
    aboutToLevel(state);
    const player = state.players[0]!;
    const { level, health } = player;
    const tick = state.tick;
    stepRun(state, [still]);
    expect([player.offer, player.offersOwed, player.level, state.tick]).toEqual([
      null,
      0,
      level + 1,
      tick + 1,
    ]);
    expect(player.health).toBeGreaterThanOrEqual(health + heal(state) - 1e-9);
    expect(eventKinds(state)).toEqual(expect.arrayContaining(['levelUp', 'upgrade']));
  });

  it('US2 AS1: taking Breather without the request leaves the setting off and the next offer pending', () => {
    const state = fullRun();
    aboutToLevel(state);
    stepRun(state, [still]);
    stepRun(state, [takeBreather]);
    const player = state.players[0]!;
    expect(player.autoBreather).toBe(false);
    aboutToLevel(state);
    stepRun(state, [still]);
    expect(player.offer).toEqual([BREATHER]);
  });

  it('guard: an item card stays pending for an auto player, and the request with an item card is ignored', () => {
    const auto = createRun({ seed: 5, heroes: ['dash'], invulnerable: false });
    auto.players[0]!.autoBreather = true;
    aboutToLevel(auto);
    stepRun(auto, [still]);
    expect(auto.players[0]!.offer).not.toBeNull();
    expect(isBreatherAlone(auto.players[0]!.offer)).toBe(false);

    const off = createRun({ seed: 5, heroes: ['dash'], invulnerable: false });
    aboutToLevel(off);
    stepRun(off, [still]);
    stepRun(off, [takeBreatherAuto]);
    expect(off.players[0]!.offer).toBeNull();
    expect(off.players[0]!.autoBreather).toBe(false);
  });

  it('US3 AS1: a run with the setting on equals taking Breather by hand, and the same commands give the same hash', () => {
    const strip = (state: RunState) => {
      const copy = structuredClone(state) as Partial<RunState>;
      delete copy.events;
      for (const player of copy.players!)
        (player as { autoBreather?: boolean }).autoBreather = false;
      return copy;
    };
    const play = () => {
      const byHand = fullRun(3);
      const autoRun = fullRun(3);
      let compared = 0;
      let breathersByHand = 0;
      const hashes: number[] = [];
      for (let tick = 0; tick < 6000 && byHand.phase === 'running'; tick++) {
        // Decision steps of the by-hand run (and of the auto run until its setting is on).
        while (byHand.players[0]!.offer !== null) {
          stepRun(byHand, walkToGems(byHand));
          breathersByHand += 1;
        }
        while (autoRun.players[0]!.offer !== null) {
          stepRun(autoRun, [takeBreatherAuto]);
        }
        if (breathersByHand > 0) {
          expect(strip(autoRun)).toEqual(strip(byHand));
          compared += 1;
        }
        stepRun(byHand, walkToGems(byHand));
        stepRun(autoRun, walkToGems(autoRun));
        hashes.push(hashState(autoRun));
      }
      return { breathersByHand, compared, hashes, autoRun };
    };
    const first = play();
    expect(first.autoRun.players[0]!.autoBreather).toBe(true);
    // Several Breathers taken by hand, so several were auto-picked in the other run.
    expect(first.breathersByHand).toBeGreaterThanOrEqual(3);
    expect(first.compared).toBeGreaterThan(1000);
    expect(play().hashes).toEqual(first.hashes);
    // Two 6000-tick runs with a deep compare per tick: over Vitest's default 5 s on slow CI runners.
  }, 20_000);
});
