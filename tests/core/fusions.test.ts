import { describe, expect, it } from 'vitest';
import { FUSIONS, fuse, PARTNERS, readyFusions } from '../../src/core/fusions';
import { dropGem } from '../../src/core/gems';
import { hashState } from '../../src/core/hash';
import {
  PASSIVE_KINDS,
  topLevel,
  WEAPON_KINDS,
  WEAPON_LEVELS,
  WEAPON_TOP_LEVEL,
} from '../../src/core/items';
import { BREATHER, drawCards, eligibleCards, giveItem } from '../../src/core/offers';
import { createRng } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import { tagalongDrones, xpToNext } from '../../src/core/stats';
import type {
  Build,
  Card,
  FusedKind,
  HeroKind,
  InputCommand,
  RunState,
  StartItem,
  WeaponKind,
} from '../../src/core/types';

/** The fusions built so far (research.md R3): all nine, slices 1 to 3. */
const BUILT: readonly { weapon: WeaponKind; fused: FusedKind }[] = [
  { weapon: 'bolt', fused: 'rivetstorm' },
  { weapon: 'pulse', fused: 'plateshock' },
  { weapon: 'satellites', fused: 'lodestar' },
  { weapon: 'hopwire', fused: 'forkwire' },
  { weapon: 'stamper', fused: 'quakeblock' },
  { weapon: 'skimmer', fused: 'scatterskim' },
  { weapon: 'swath', fused: 'crosscut' },
  { weapon: 'emberstep', fused: 'cinderpath' },
  { weapon: 'tagalong', fused: 'entourage' },
];

/** A run with no spawns (gems are collected, so levels can be gained). */
function run(startItems: readonly StartItem[], hero: HeroKind = 'dash', seed = 3): RunState {
  const state = createRun({ seed, heroes: [hero], invulnerable: false, startItems });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  return state;
}

function build(startItems: readonly StartItem[]): Build {
  return run(startItems).players[0]!.build;
}

const fusionCards = (cards: readonly Card[]) => cards.filter((card) => card.card === 'fusion');

/** Makes the next tick level player 0 up once (a gem on the hero). */
function aboutToLevel(state: RunState): void {
  const player = state.players[0]!;
  player.xp = xpToNext(player.level) - 1;
  dropGem(state, player.x, player.y);
}

describe('the fusion table (spec "Fusion table")', () => {
  it('gives every weapon a different partner, Fast Learner none, and the built rows', () => {
    expect(Object.keys(PARTNERS)).toEqual(WEAPON_KINDS);
    expect(new Set(Object.values(PARTNERS)).size).toBe(WEAPON_KINDS.length);
    expect(Object.values(PARTNERS)).not.toContain('fastLearner');
    expect(FUSIONS.map((f) => [f.weapon, f.partner, f.fused])).toEqual(
      BUILT.map((b) => [b.weapon, PARTNERS[b.weapon], b.fused]),
    );
  });
});

describe('readyFusions and the fusion card (SC-001, US1 scenario 1)', () => {
  it('holds a weapon at level 8 with its partner at level 1 or its top, never below 8 or without it', () => {
    for (const { weapon, fused } of BUILT) {
      const partner = PARTNERS[weapon];
      for (const level of [1, topLevel(partner)]) {
        const ready = build([
          { item: weapon, level: WEAPON_TOP_LEVEL },
          { item: partner, level },
        ]);
        expect(readyFusions(ready), `${weapon} ${level}`).toEqual([{ weapon, partner, fused }]);
        expect(fusionCards(eligibleCards(ready))).toEqual([
          { item: fused, card: 'fusion', level: 1 },
        ]);
      }
      const low = build([
        { item: weapon, level: WEAPON_TOP_LEVEL - 1 },
        { item: partner, level: 1 },
      ]);
      expect(readyFusions(low), `${weapon} at 7`).toEqual([]);
      const alone = build([{ item: weapon, level: WEAPON_TOP_LEVEL }]);
      expect(readyFusions(alone), `${weapon} alone`).toEqual([]);
      // Another weapon's partner does not count.
      const other = PASSIVE_KINDS.find((p) => p !== partner)!;
      const wrong = build([
        { item: weapon, level: WEAPON_TOP_LEVEL },
        { item: other, level: 1 },
      ]);
      expect(readyFusions(wrong), `${weapon} with ${other}`).toEqual([]);
    }
  });

  it('gives two ready weapons two fusion cards in one offer', () => {
    const two = build([
      { item: 'bolt', level: 8 },
      { item: 'pulse', level: 8 },
      { item: 'tightSpring', level: 5 },
      { item: 'thickPlating', level: 5 },
    ]);
    const cards = eligibleCards(two, { weapons: 2, passives: 2 });
    expect(cards).toEqual([
      { item: 'rivetstorm', card: 'fusion', level: 1 },
      { item: 'plateshock', card: 'fusion', level: 1 },
    ]);
    expect(drawCards(createRng(1), cards)).toEqual([...cards, BREATHER]);
  });

  it('draws a fusion card first when it is the only level-or-fusion card', () => {
    const ready = build([
      { item: 'bolt', level: 8 },
      { item: 'tightSpring', level: 5 },
    ]);
    const cards = eligibleCards(ready);
    expect(cards.filter((card) => card.card !== 'new')).toEqual([
      { item: 'rivetstorm', card: 'fusion', level: 1 },
    ]);
    for (let seed = 1; seed <= 20; seed++) {
      expect(drawCards(createRng(seed), cards)[0], `seed ${seed}`).toEqual(cards[0]);
    }
  });

  it('offers no NEW card for a weapon whose fused form is held', () => {
    const fused = build([{ item: 'rivetstorm', level: 1 }]);
    expect(fused.weapons.map((slot) => slot.item)).toEqual(['rivetstorm']);
    const fresh = eligibleCards(fused)
      .filter((card) => card.card === 'new')
      .map((card) => card.item);
    expect(fresh).not.toContain('bolt');
    expect(fresh).toContain('pulse');
    expect(eligibleCards(fused).some((card) => card.item === 'rivetstorm')).toBe(false);
  });
});

describe('the fusion place request (FR-003, SC-002)', () => {
  it('puts a ready fusion card first, and changes nothing when none is ready', () => {
    const ready = build([
      { item: 'bolt', level: 8 },
      { item: 'pulse', level: 3 },
      { item: 'tightSpring', level: 2 },
    ]);
    const cards = eligibleCards(ready);
    expect(cards.filter((card) => card.card === 'level')).toHaveLength(2);
    for (let seed = 1; seed <= 20; seed++) {
      expect(drawCards(createRng(seed), cards, { fusionFirst: true })[0], `seed ${seed}`).toEqual({
        item: 'rivetstorm',
        card: 'fusion',
        level: 1,
      });
    }
    // Fewer than three cards: all of them, fusion first, Breather, no draw.
    const few: Card[] = [
      { item: 'pulse', card: 'level', level: 4 },
      { item: 'rivetstorm', card: 'fusion', level: 1 },
    ];
    const rng = createRng(4);
    expect(drawCards(rng, few, { fusionFirst: true })).toEqual([few[1], few[0], BREATHER]);
    expect(rng).toEqual(createRng(4));

    const none = eligibleCards(
      build([
        { item: 'bolt', level: 7 },
        { item: 'tightSpring', level: 2 },
      ]),
    );
    for (let seed = 1; seed <= 20; seed++) {
      const plain = createRng(seed);
      const asked = createRng(seed);
      expect(drawCards(asked, none, { fusionFirst: true })).toEqual(drawCards(plain, none));
      expect(asked).toEqual(plain);
    }
  });
});

describe('taking a fusion card (SC-002, US1 scenario 2)', () => {
  it('puts each fused form in its weapon slot at level 1, leaving every other slot as it was', () => {
    for (const { weapon, fused } of BUILT) {
      const partner = PARTNERS[weapon];
      // Two other weapons around it, never the weapon itself.
      const [first, third] = (['swath', 'tagalong', 'emberstep'] as const).filter(
        (other) => other !== weapon,
      );
      const state = run(
        [
          { item: first!, level: 3 },
          { item: weapon, level: WEAPON_TOP_LEVEL },
          { item: third!, level: 2 },
          { item: partner, level: 3 },
          { item: 'fastLearner', level: 2 },
        ],
        'orbit',
      );
      const player = state.players[0]!;
      const index = player.build.weapons.findIndex((slot) => slot.item === weapon);
      const before = structuredClone(player.build);
      player.offer = [{ item: fused, card: 'fusion', level: 1 }, BREATHER];
      expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }])).toBe(true);
      expect(state.events.map((event) => event.kind)).toEqual(['upgrade']);
      const after = player.build;
      expect(after.weapons[index]).toMatchObject({ item: fused, level: 1, beats: 0, strike: null });
      expect(after.weapons.filter((_, i) => i !== index)).toEqual(
        before.weapons.filter((_, i) => i !== index),
      );
      expect(after.passives).toEqual(before.passives);
      expect(player.offer).toBeNull();

      // It acts from the next tick: stepped by its base weapon's module with its own behaviour.
      state.enemies.push({ id: 900, kind: 'slab', x: 70, y: 0, px: 70, py: 0, health: 1e6 });
      const timer = after.weapons[index]!.timer;
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
      const slot = after.weapons[index]!;
      if (fused === 'rivetstorm') expect(state.bolts.filter((b) => b.rivet)).toHaveLength(9);
      if (fused === 'plateshock') expect(slot.timer).toBe(timer - 1);
      if (fused === 'lodestar') expect(slot.angle).toBeGreaterThan(0);
      if (fused === 'cinderpath') {
        // Its first tick lays a tile under the hero and starts counting down to its first burn.
        expect(slot.embers).toHaveLength(1);
        expect(slot.timer).toBe(timer - 1);
      }
      if (
        fused === 'forkwire' ||
        fused === 'quakeblock' ||
        fused === 'scatterskim' ||
        fused === 'crosscut' ||
        fused === 'entourage'
      ) {
        // These start with their full interval, as a weapon just taken (spec 009 FR-001): counting
        // down from the next tick, they act once it runs out.
        expect(slot.timer).toBe(timer - 1);
        for (let i = 1; i < timer; i++) stepRun(state, [{ moveX: 0, moveY: 0 }]);
        if (fused === 'forkwire') expect(slot.strike?.points.length).toBeGreaterThan(1);
        if (fused === 'quakeblock') expect(slot.blocks.length).toBeGreaterThan(0);
        if (fused === 'scatterskim') expect(slot.tiles.length).toBeGreaterThan(0);
        // Crosscut: 4 bars (its partner Hard Edge adds none); Entourage: one shot per drone, 3 plus
        // Spare Parts.
        if (fused === 'crosscut') expect(slot.swipe?.directions).toHaveLength(4);
        if (fused === 'entourage') {
          expect(slot.volley?.shots).toHaveLength(tagalongDrones(player, slot));
          expect(tagalongDrones(player, slot)).toBeGreaterThan(WEAPON_LEVELS.tagalong[7]!.drones);
        }
      }
    }
  });

  it('holds the run on an offer with a fusion card, also for a player whose auto-pick is on', () => {
    const state = run([
      { item: 'bolt', level: 8 },
      { item: 'tightSpring', level: 5 },
    ]);
    const player = state.players[0]!;
    player.autoBreather = true;
    // Every slot full and at its top level but the ready fusion: the offer is the fusion and Breather.
    for (const item of ['pulse', 'satellites', 'hopwire', 'stamper', 'skimmer'] as const) {
      giveItem(player, item, WEAPON_TOP_LEVEL);
    }
    for (const item of [
      'hardEdge',
      'wideGrid',
      'spareParts',
      'quickStep',
      'fastLearner',
    ] as const) {
      giveItem(player, item, topLevel(item));
    }
    for (const fusion of readyFusions(player.build)) {
      if (fusion.fused !== 'rivetstorm') fuse(player, fusion.fused);
    }
    aboutToLevel(state);
    stepRun(state, [{ moveX: 0, moveY: 0 }]);
    expect(player.offer).toEqual([{ item: 'rivetstorm', card: 'fusion', level: 1 }, BREATHER]);
    const tick = state.tick;
    expect(stepRun(state, [{ moveX: 0, moveY: 0 }])).toBe(false);
    expect(state.tick).toBe(tick);
    expect(player.offer).not.toBeNull();
  });
});

describe('determinism with a fusion choice (FR-008, SC-001)', () => {
  /** Dash with a ready Rivetstorm: levels up, takes the fusion card, then walks on. */
  function play(): { offers: (readonly Card[])[]; hash: number } {
    const state = createRun({
      seed: 77,
      heroes: ['dash'],
      invulnerable: false,
      startItems: [
        { item: 'bolt', level: 8 },
        { item: 'tightSpring', level: 5 },
      ],
    });
    const player = state.players[0]!;
    const offers: (readonly Card[])[] = [];
    aboutToLevel(state);
    for (let tick = 0; tick < 900; tick++) {
      const command: InputCommand =
        player.offer === null
          ? { moveX: tick % 200 < 100 ? 90 : -90, moveY: 40 }
          : {
              moveX: 0,
              moveY: 0,
              choice: Math.max(
                0,
                player.offer.findIndex((card) => card.card === 'fusion'),
              ),
            };
      if (player.offer !== null) offers.push(structuredClone(player.offer));
      stepRun(state, [command]);
    }
    expect(player.build.weapons[0]!.item).toBe('rivetstorm');
    return { offers, hash: hashState(state) };
  }

  it('gives the same offers and state hash twice', () => {
    const first = play();
    expect(first.offers[0]![0]).toEqual({ item: 'rivetstorm', card: 'fusion', level: 1 });
    expect(play()).toEqual(first);
  });
});
