import { describe, expect, it } from 'vitest';
import { BENCH_DUMMY_HEALTH, BENCH_RADIUS } from '../../src/core/balance';
import { createBench } from '../../src/core/bench';
import { hashState } from '../../src/core/hash';
import { HERO_KINDS } from '../../src/core/heroes';
import { createRun, stepRun } from '../../src/core/run';
import { EMPTY_COMMAND, type HeroKind } from '../../src/core/types';

describe('createBench (specs/008-balance-lab/research.md R4)', () => {
  it('places the dummies on the circle of BENCH_RADIUS with ids from nextId', () => {
    const state = createBench({ hero: 'dash', items: [], dummies: 5 });
    expect(state.enemies.map((e) => e.id)).toEqual([1, 2, 3, 4, 5]);
    expect(state.nextId).toBe(6);
    for (const enemy of state.enemies) {
      expect(enemy.kind).toBe('cube');
      expect(enemy.health).toBe(BENCH_DUMMY_HEALTH);
      expect(Math.sqrt(enemy.x * enemy.x + enemy.y * enemy.y)).toBeCloseTo(BENCH_RADIUS, 9);
    }
  });

  it("holds the given items after the hero's own weapon, at their levels", () => {
    const state = createBench({
      hero: 'brick',
      items: [
        { item: 'pulse', level: 8 },
        { item: 'bolt', level: 3 },
        { item: 'gemPull', level: 2 },
      ],
      dummies: 1,
    });
    const build = state.players[0]!.build;
    expect(build.weapons.map((slot) => [slot.item, slot.level])).toEqual([
      ['pulse', 8],
      ['bolt', 3],
    ]);
    expect(build.passives).toEqual([{ item: 'gemPull', level: 2 }]);
  });

  it('spawns nothing, never draws from the generator, never hurts the hero or defeats a dummy over 1800 ticks', () => {
    for (const hero of HERO_KINDS) {
      for (const dummies of [1, 5, 30]) {
        const state = createBench({ hero, items: [], dummies });
        const rng = state.rng.state;
        const health = state.players[0]!.health;
        const ids = state.enemies.map((e) => e.id);
        for (let tick = 0; tick < 1800; tick += 1) stepRun(state, [EMPTY_COMMAND]);
        expect(state.tick, `${hero} ${dummies}`).toBe(1800);
        expect(state.rng.state, `${hero} ${dummies}`).toBe(rng);
        expect(state.players[0]!.health, `${hero} ${dummies}`).toBe(health);
        expect(
          state.enemies.map((e) => e.id),
          `${hero} ${dummies}`,
        ).toEqual(ids);
        expect(state.kills).toBe(0);
        expect(
          state.enemies.some((e) => e.health < BENCH_DUMMY_HEALTH),
          `${hero} ${dummies}`,
        ).toBe(true);
      }
    }
  });
});

describe('ordinary runs keep their hashes (the bench adds no state)', () => {
  // Values pinned when the bench landed and re-pinned for the build of slots (specs/009-build-slots:
  // every player now holds a build) and for the end reason (specs/010-give-up: a new `endReason` key;
  // without it the hashes equal the previous pins) and for the new weapons' slot state
  // (specs/011-new-weapons-1 research.md R10: every weapon slot gains `strike`, `blocks` and `tiles`,
  // and Hopwire joins the offers' later cards; existing weapons simulate as before) and for the
  // player's `facing` (specs/011-new-weapons-1 research.md R10, slice 3: a new key on every player;
  // without it the hashes equal the previous pins) and for the third set of weapons' slot state
  // (specs/012-new-weapons-2 research.md R11: every weapon slot gains `swipe`, `embers` and
  // `volley`; existing weapons simulate as before) and for the player's auto-pick setting
  // (specs/014-auto-pick-breather research.md R10: a new `autoBreather` key on every player; without
  // it the hashes equal the previous pins) and for merging gems (specs/015-merging-gems research.md
  // R10: every gem gains `value` and `waited` and the run state gains `merges`); an ordinary run must
  // not change.
  const PINNED: Record<HeroKind, { start: number; after600: number }> = {
    dash: { start: 1394322539, after600: 1066875387 },
    brick: { start: 765816515, after600: 2393551540 },
    orbit: { start: 1022141227, after600: 428599684 },
  };

  it('gives the same hash at the start and after 600 still ticks for every hero', () => {
    const hashes = Object.fromEntries(
      HERO_KINDS.map((hero) => {
        const state = createRun({ seed: 7, heroes: [hero], invulnerable: false });
        const start = hashState(state);
        for (let tick = 0; tick < 600; tick += 1) stepRun(state, [EMPTY_COMMAND]);
        return [hero, { start, after600: hashState(state) }];
      }),
    );
    expect(hashes).toEqual(PINNED);
  });
});
