import { describe, expect, it } from 'vitest';
import { BOSS_ALARM_TICKS, BREATHER_HEAL, CHEST_HALF } from '../../src/core/balance';
import { defeatEnemy } from '../../src/core/combat';
import { dropGem } from '../../src/core/gems';
import { hashState } from '../../src/core/hash';
import { FUSIONS } from '../../src/core/fusions';
import { PASSIVE_KINDS, topLevel, WEAPON_KINDS } from '../../src/core/items';
import { BREATHER, drawCards, eligibleCards, isBreatherAlone } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { heroHalf, maxHealth, xpToNext } from '../../src/core/stats';
import type { InputCommand, ItemKind, RunState, StartItem } from '../../src/core/types';
import { runWithBoss } from './bossFixtures';
import { walkToGems } from './scripts';

/** The boss chest and its offers (specs/019-bosses-anvil SC-003, US2 scenario 1, research.md R8, R9). */

const STILL: InputCommand = { moveX: 0, moveY: 0 };

function count(state: RunState, kind: string, player?: number): number {
  return state.events
    .filter((e) => e.kind === kind && (player === undefined || e.player === player))
    .reduce((sum, e) => sum + e.count, 0);
}

/** Defeats the run's boss at once (as a weapon would) and returns the chest it dropped. */
function defeatBoss(state: RunState) {
  const index = state.enemies.findIndex((e) => e.kind === 'anvil');
  defeatEnemy(state, index, 0);
  expect(state.chests).toHaveLength(1);
  return state.chests[0]!;
}

/** Brick with Bolt at level 8 and Tight Spring at level 5: Rivetstorm is ready to fuse. */
const READY: readonly StartItem[] = [
  { item: 'bolt', level: 8 },
  { item: 'tightSpring', level: 5 },
];

const FULL_ITEMS = [
  ...WEAPON_KINDS.slice(0, 6),
  ...PASSIVE_KINDS.filter((item) => item !== 'sturdyFrame').slice(0, 5),
  'sturdyFrame',
] as ItemKind[];

/** Every slot full at its top level, every fusion taken: only Breather is eligible. */
const FULL_BUILD: readonly StartItem[] = [
  ...FULL_ITEMS.map((item) => ({ item, level: topLevel(item) })),
  ...FUSIONS.filter((f) => FULL_ITEMS.includes(f.weapon) && FULL_ITEMS.includes(f.partner)).map(
    (f) => ({ item: f.fused, level: 1 }),
  ),
];

describe('boss chest drop and pickup (FR-005, research.md R8)', () => {
  it('drops a chest where the boss fell, with the next entity id, and no gem', () => {
    const { state, body } = runWithBoss({ x: 300, y: -200, heroes: ['dash'] });
    const nextId = state.nextId;
    const chest = defeatBoss(state);
    expect(chest).toEqual({ id: nextId, x: body.x, y: body.y });
    expect(state.nextId).toBe(nextId + 1);
    expect(state.gems).toEqual([]);
  });

  it('stays on the ground until a living hero overlaps it, never pulled like a gem', () => {
    const { state } = runWithBoss({ x: 300, y: 0, heroes: ['dash'] });
    const chest = defeatBoss(state);
    const hero = state.players[0]!;
    hero.x = chest.x - heroHalf(hero) - CHEST_HALF; // just touching: not picked up
    hero.y = chest.y;
    stepRun(state, [STILL]);
    expect(state.chests).toEqual([chest]);
    expect(hero.chestsOwed).toBe(0);
    expect(hero.offer).toBeNull();
  });

  it('US2 AS1: picking it up gives every living hero a chest offer, the picker records `chest`', () => {
    const { state } = runWithBoss({ heroes: ['dash', 'brick', 'orbit'] });
    const chest = defeatBoss(state);
    const [dash, brick, orbit] = state.players;
    orbit!.health = 0;
    brick!.x = chest.x + 5;
    brick!.y = chest.y;
    dash!.x = chest.x + 10;
    dash!.y = chest.y;
    stepRun(state, [STILL, STILL, STILL]);
    expect(state.chests).toEqual([]);
    expect(count(state, 'chest')).toBe(1);
    expect(count(state, 'chest', dash!.id)).toBe(1);
    expect([dash!.offerSource, brick!.offerSource, orbit!.offerSource]).toEqual([
      'chest',
      'chest',
      null,
    ]);
    expect(dash!.offer).not.toBeNull();
    expect(brick!.offer).not.toBeNull();
    expect(orbit!.offer).toBeNull();
    expect([dash!.chestsOwed, brick!.chestsOwed, orbit!.chestsOwed]).toEqual([0, 0, 0]);
  });

  it('is picked up by an invulnerable hero too', () => {
    const { state } = runWithBoss({ heroes: ['dash'], invulnerable: true });
    const chest = defeatBoss(state);
    state.players[0]!.x = chest.x;
    state.players[0]!.y = chest.y;
    stepRun(state, [STILL]);
    expect(state.chests).toEqual([]);
    expect(state.players[0]!.offerSource).toBe('chest');
  });
});

describe('chest offers (SC-003, research.md R9)', () => {
  /** A run with the given start items, a boss just defeated and its chest under player 0. */
  function chestUnderHero(seed: number, startItems: readonly StartItem[] = []): RunState {
    const state = createRun({ seed, heroes: ['brick'], invulnerable: false, startItems });
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    state.bossNext = { ...state.bossNext, due: Number.MAX_SAFE_INTEGER };
    const hero = state.players[0]!;
    state.chests.push({ id: state.nextId, x: hero.x, y: hero.y });
    state.nextId += 1;
    return state;
  }

  it('US2 AS1: with Bolt 8 and Tight Spring held, the chest offer shows Rivetstorm first', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = chestUnderHero(seed, READY);
      stepRun(state, [STILL]);
      const offer = state.players[0]!.offer!;
      expect(offer[0], `seed ${seed}`).toEqual({ item: 'rivetstorm', card: 'fusion', level: 1 });
      expect(state.players[0]!.offerSource).toBe('chest');
    }
  });

  it('is drawn before owed level-up offers, which follow with offerSource level', () => {
    const state = chestUnderHero(3);
    const hero = state.players[0]!;
    hero.xp = xpToNext(hero.level) - 1;
    dropGem(state, hero.x, hero.y);
    stepRun(state, [STILL]);
    expect(hero.offerSource).toBe('chest');
    expect(hero.offersOwed).toBe(1);
    const tick = state.tick;
    stepRun(state, [{ ...STILL, choice: 0 }]);
    expect(state.tick).toBe(tick);
    expect(hero.offerSource).toBe('level');
    expect(hero.offersOwed).toBe(0);
    stepRun(state, [{ ...STILL, choice: 0 }]);
    expect([hero.offer, hero.offerSource]).toEqual([null, null]);
  });

  it('is taken only through a command choice: the run holds without one', () => {
    const state = chestUnderHero(4);
    stepRun(state, [STILL]);
    const hero = state.players[0]!;
    const hash = hashState(state);
    const offer = hero.offer;
    for (let i = 0; i < 5; i++) expect(stepRun(state, [STILL])).toBe(false);
    expect(hashState(state)).toBe(hash);
    const card = offer![1]!;
    stepRun(state, [{ ...STILL, choice: 1 }]);
    expect(count(state, 'upgrade', 0)).toBe(1);
    expect(hero.offer).toBeNull();
    expect(
      [...hero.build.weapons, ...hero.build.passives].some((slot) => slot.item === card.item),
    ).toBe(true);
  });

  it('is auto-picked when it holds Breather alone and auto-pick is on', () => {
    const state = chestUnderHero(9, FULL_BUILD);
    const hero = state.players[0]!;
    hero.autoBreather = true;
    hero.health = maxHealth(hero) / 2;
    stepRun(state, [STILL]);
    expect(state.chests).toEqual([]);
    expect([hero.offer, hero.offerSource, hero.chestsOwed]).toEqual([null, null, 0]);
    expect(count(state, 'upgrade', 0)).toBe(1);
    // Breather's heal, plus at most one tick of regeneration from the full build.
    expect(hero.health).toBeGreaterThanOrEqual(
      maxHealth(hero) / 2 + BREATHER_HEAL * maxHealth(hero),
    );
    expect(hero.health).toBeLessThan(maxHealth(hero) / 2 + BREATHER_HEAL * maxHealth(hero) + 1);
  });

  it('holds the run with Breather alone when auto-pick is off', () => {
    const state = chestUnderHero(9, FULL_BUILD);
    stepRun(state, [STILL]);
    expect(state.players[0]!.offer).toEqual([BREATHER]);
    expect(isBreatherAlone(state.players[0]!.offer)).toBe(true);
  });
});

describe('level-up offers without a chest are unchanged (FR-005)', () => {
  it('draws every offer of a run that ends before the alarm as before: no fusion request, source level', () => {
    const state = createRun({ seed: 7, heroes: ['dash'], invulnerable: false, startItems: READY });
    let offers = 0;
    while (state.phase === 'running' && state.tick < state.bossNext.due - BOSS_ALARM_TICKS - 1) {
      const rng = { ...state.rng };
      const build = structuredClone(state.players[0]!.build);
      const had = state.players[0]!.offer !== null;
      stepRun(
        state,
        walkToGems(state, (n) => n - 1),
      );
      const player = state.players[0]!;
      if (!had && player.offer !== null) {
        offers += 1;
        expect(player.offerSource).toBe('level');
        // Same generator, same build, no request: the draw a level-up made before chests existed.
        if (player.offersOwed === 0)
          expect(player.offer).toEqual(drawCards(rng, eligibleCards(build)));
      }
      expect(player.chestsOwed).toBe(0);
    }
    expect(offers).toBeGreaterThan(3);
    expect(state.chests).toEqual([]);
  });
});
