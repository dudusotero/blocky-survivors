import { describe, expect, it } from 'vitest';
import { GEM_REST_TICKS, MERGE_INTERVAL } from '../../src/core/balance';
import { dropGem, updateGems } from '../../src/core/gems';
import { BREATHER, giveItem } from '../../src/core/offers';
import { PASSIVE_STATS } from '../../src/core/items';
import { createRun, stepRun } from '../../src/core/run';
import { pickupRadius, xpToNext } from '../../src/core/stats';
import type { Card, HeroKind, RunState } from '../../src/core/types';
import { stepUntil } from '../bounded';
import { walkToGems } from './scripts';

/** A run with no spawns: the hero stands at (0, 0) and nothing but the placed gems changes. */
function quietRun(invulnerable = false): RunState {
  const state = createRun({ seed: 15, heroes: ['dash'], invulnerable });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  return state;
}

/** Places a waiting gem with the given waiting time; returns it. */
function place(state: RunState, x: number, y: number, waited: number) {
  dropGem(state, x, y);
  const gem = state.gems.at(-1)!;
  gem.waited = waited;
  return gem;
}

const sumValues = (state: RunState) => state.gems.reduce((total, gem) => total + gem.value, 0);

describe('waiting time (FR-002)', () => {
  it('counts the drop tick and ripens a gem after its 300th tick, also with invulnerable', () => {
    const state = createRun({ seed: 15, heroes: ['dash'], invulnerable: true });
    stepUntil(
      () => state.gems.length > 0,
      () => stepRun(state, []),
      6000,
      'first gem',
    );
    const gem = state.gems[0]!;
    expect(gem.waited).toBe(1);
    for (let i = 1; i < GEM_REST_TICKS - 1; i++) stepRun(state, []);
    expect(gem.waited).toBe(GEM_REST_TICKS - 1);
    stepRun(state, []);
    expect(gem.waited).toBe(GEM_REST_TICKS);
  });

  it('counts a waiting gem out of reach and resets the count when it starts flying', () => {
    const state = quietRun();
    const far = place(state, 1000, 0, 0);
    const near = place(state, pickupRadius(state.players[0]!), 0, 500);
    updateGems(state);
    expect(far.waited).toBe(1);
    expect(near.target).toBe(0);
    expect(near.waited).toBe(0);
  });
});

describe('merge pass (US1 scenarios 1 and 2, FR-003)', () => {
  it('merges ripe gems within 40 units into the lowest id at a multiple of 30, without chaining', () => {
    const state = quietRun();
    state.tick = MERGE_INTERVAL - 1;
    const ripe = GEM_REST_TICKS;
    const a = place(state, 1000, 0, ripe);
    const b = place(state, 1040, 0, ripe); // exactly 40 from a
    const c = place(state, 1000, 41, ripe); // 41 from a, farther from b
    const d = place(state, 1075, 0, ripe); // 35 from b (absorbed), 75 from a: no chaining
    const unripe = place(state, 1010, 0, 0);
    stepRun(state, []);
    expect(state.tick).toBe(MERGE_INTERVAL);
    expect(state.merges).toEqual([{ id: b.id, x: 1040, y: 0, into: a.id }]);
    expect(state.gems.map((gem) => gem.id)).toEqual([a.id, c.id, d.id, unripe.id]);
    expect(a).toMatchObject({ x: 1000, y: 0, value: 2, waited: ripe + 1 });
    expect([c.value, d.value, unripe.value]).toEqual([1, 1, 1]);
  });

  it('absorbs every ripe gem in reach, each listed with the id it joined', () => {
    const state = quietRun();
    state.tick = MERGE_INTERVAL - 1;
    const a = place(state, 1000, 0, GEM_REST_TICKS);
    const b = place(state, 1020, 0, GEM_REST_TICKS);
    const c = place(state, 1000, -30, GEM_REST_TICKS);
    stepRun(state, []);
    expect(state.gems).toEqual([a]);
    expect(a.value).toBe(3);
    expect(state.merges).toEqual([
      { id: b.id, x: 1020, y: 0, into: a.id },
      { id: c.id, x: 1000, y: -30, into: a.id },
    ]);
  });

  it('never merges a flying gem, which keeps its value', () => {
    const state = quietRun();
    state.tick = MERGE_INTERVAL - 1;
    const waiting = place(state, 1000, 0, GEM_REST_TICKS);
    const flying = place(state, 1010, 0, 400);
    flying.target = 0;
    flying.value = 3;
    stepRun(state, []);
    expect(state.merges).toEqual([]);
    expect(state.gems).toEqual([waiting, flying]);
    expect(flying.value).toBe(3);
  });

  it('runs no merge pass on a tick that is not a multiple of 30', () => {
    const state = quietRun();
    state.tick = MERGE_INTERVAL;
    place(state, 1000, 0, GEM_REST_TICKS);
    place(state, 1010, 0, GEM_REST_TICKS);
    stepRun(state, []);
    expect(state.merges).toEqual([]);
    expect(state.gems).toHaveLength(2);
  });

  it('leaves merges empty after a decision step', () => {
    const state = quietRun();
    state.merges = [{ id: 9, x: 0, y: 0, into: 8 }];
    state.players[0]!.offer = [BREATHER];
    expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }])).toBe(true);
    expect(state.merges).toEqual([]);
  });
});

describe('collecting a gem of value v (US2 scenario 2, FR-005)', () => {
  /** Collects `gems` gems of `value` on the hero in one tick; returns the player's progress. */
  function collect(hero: HeroKind, fastLearner: number, gems: number, value: number) {
    const state = createRun({ seed: 15, heroes: [hero], invulnerable: false });
    const player = state.players[0]!;
    if (fastLearner > 0) giveItem(player, 'fastLearner', fastLearner);
    player.xp = xpToNext(1) - 0.5;
    for (let i = 0; i < gems; i++) {
      dropGem(state, 0, 0);
      state.gems.at(-1)!.value = value;
    }
    updateGems(state);
    const count = (kind: string) =>
      state.events.filter((event) => event.kind === kind).reduce((n, e) => n + e.count, 0);
    return {
      progress: [player.xp, player.level, player.offersOwed, count('levelUp')],
      gemEvents: count('gem'),
    };
  }

  const cases: [HeroKind, number][] = [
    ['dash', 0],
    ['orbit', 0],
  ];
  for (let level = 1; level <= PASSIVE_STATS.fastLearner.top; level++) cases.push(['dash', level]);

  it.each(cases)(
    'gives %s with Fast Learner %i exactly the result of 15 single gems',
    (hero, fl) => {
      const merged = collect(hero, fl, 1, 15);
      const singles = collect(hero, fl, 15, 1);
      expect(merged.progress).toEqual(singles.progress);
      expect(merged.progress[1]).toBeGreaterThan(2);
      expect(merged.gemEvents).toBe(1);
      expect(singles.gemEvents).toBe(15);
    },
  );
});

describe('no experience is lost (SC-004)', () => {
  /** Experience Dash collected: every passed level's requirement plus the current experience. */
  function collected(state: RunState): number {
    const player = state.players[0]!;
    let total = player.xp;
    for (let level = 1; level < player.level; level++) total += xpToNext(level);
    return total;
  }

  /** First card that is not Fast Learner, so one gem stays worth exactly 1 experience. */
  const notFastLearner = (state: RunState) => () => {
    const offer: readonly Card[] = state.players[0]!.offer!;
    const index = offer.findIndex((card) => card.item !== 'fastLearner');
    expect(index).toBeGreaterThanOrEqual(0);
    return index;
  };

  it('keeps field values plus collected experience equal to the kills at every tick', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
    let broken = 0;
    let merges = 0;
    while (state.tick < 21600 && state.phase === 'running') {
      stepRun(state, walkToGems(state, notFastLearner(state)));
      merges += state.merges.length;
      // A defeated boss counts as a kill but drops a chest, not a gem (specs/019-bosses-anvil R8).
      if (sumValues(state) + collected(state) !== state.kills - state.bossesDefeated) broken += 1;
    }
    expect(broken).toBe(0);
    expect(merges).toBeGreaterThan(0);
    expect(state.kills).toBeGreaterThan(100);
  }, 60_000);

  it('keeps the field values equal to the kills at every tick with invulnerable', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: true });
    let broken = 0;
    let merges = 0;
    while (state.tick < 21600) {
      stepRun(state, []);
      merges += state.merges.length;
      if (sumValues(state) !== state.kills - state.bossesDefeated) broken += 1;
    }
    expect(broken).toBe(0);
    expect(merges).toBeGreaterThan(0);
  }, 60_000);
});
