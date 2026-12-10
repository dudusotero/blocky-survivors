import { describe, expect, it } from 'vitest';
import { BREATHER_HEAL, DASH_MAX_HEALTH, OFFER_SIZE } from '../../src/core/balance';
import { dropGem } from '../../src/core/gems';
import { fuse, readyFusions } from '../../src/core/fusions';
import { hashState } from '../../src/core/hash';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { PASSIVE_KINDS, PASSIVE_STATS, topLevel, WEAPON_KINDS } from '../../src/core/items';
import {
  applyCard,
  BREATHER,
  drawCards,
  drawOffers,
  eligibleCards,
  giveItem,
  startBuild,
} from '../../src/core/offers';
import { createRng } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import {
  hopwireTicks,
  itemLevel,
  maxHealth,
  skimmerTicks,
  stamperTicks,
  swathTicks,
  emberstepTicks,
  tagalongTicks,
  xpToNext,
} from '../../src/core/stats';
import {
  EMPTY_COMMAND,
  type Card,
  type ItemKind,
  type Player,
  type RunState,
} from '../../src/core/types';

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

/** Puts every weapon and passive into `player`'s build at its top level. */
/** Fills every slot at its top level and takes every fusion it makes ready (specs/018-fusions). */
function maxEverything(player: Player): void {
  for (const item of [...WEAPON_KINDS, ...PASSIVE_KINDS]) giveItem(player, item, topLevel(item));
  for (const fusion of readyFusions(player.build)) fuse(player, fusion.fused);
}

const isNew = (card: Card) => card.card === 'new';
const newItems = (cards: readonly Card[]) => cards.filter(isNew).map((card) => card.item);

describe('startBuild and giveItem', () => {
  it('starts every hero with its own weapon at level 1 in weapon slot 1 and nothing else', () => {
    for (const hero of HERO_KINDS) {
      const build = startBuild(hero, HERO_STATS[hero].weapon);
      expect(build.weapons.map((slot) => [slot.item, slot.level])).toEqual([
        [HERO_STATS[hero].weapon, 1],
      ]);
      expect(build.passives).toEqual([]);
    }
  });

  it('puts a new item in the next free slot of its kind and sets the level of a held one', () => {
    const player = newRun().players[0]!;
    expect(giveItem(player, 'gemPull', 1)).toBe(true);
    expect(giveItem(player, 'pulse', 1)).toBe(true);
    expect(giveItem(player, 'bolt', 4)).toBe(true);
    expect(player.build.weapons.map((slot) => [slot.item, slot.level])).toEqual([
      ['bolt', 4],
      ['pulse', 1],
    ]);
    expect(player.build.passives).toEqual([{ item: 'gemPull', level: 1 }]);
  });
});

describe('eligible cards (FR-002, SC-002)', () => {
  it('offers no NEW weapon card while every weapon slot is full', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'pulse', 1);
    const cards = eligibleCards(player.build, { weapons: 2, passives: 6 });
    expect(newItems(cards)).toEqual(PASSIVE_KINDS);
    expect(cards.filter((card) => card.card === 'level').map((card) => card.item)).toEqual([
      'bolt',
      'pulse',
    ]);
  });

  it('offers NEW weapon cards only for weapons not owned, while a slot is free', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'pulse', 1);
    giveItem(player, 'satellites', 1);
    giveItem(player, 'hopwire', 1);
    giveItem(player, 'stamper', 1);
    giveItem(player, 'skimmer', 1);
    // Six weapons fill the six slots, so a seventh slot stands for a free one: Swath, Emberstep and
    // Tagalong are left.
    const cards = eligibleCards(player.build, { weapons: 7, passives: 6 });
    expect(player.build.weapons.length).toBeLessThan(7);
    expect(newItems(cards)).toEqual(['swath', 'emberstep', 'tagalong', ...PASSIVE_KINDS]);
  });

  it('offers no NEW passive card while every passive slot is full', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'quickStep', 1);
    const cards = eligibleCards(player.build, { weapons: 6, passives: 1 });
    expect(newItems(cards)).toEqual([
      'pulse',
      'satellites',
      'hopwire',
      'stamper',
      'skimmer',
      'swath',
      'emberstep',
      'tagalong',
    ]);
    expect(cards).toContainEqual({ item: 'quickStep', card: 'level', level: 2 });
  });

  it('lists level cards first (the level they lead to), then NEW weapons, then NEW passives', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'sturdyFrame', 2);
    expect(eligibleCards(player.build)).toEqual([
      { item: 'bolt', card: 'level', level: 2 },
      { item: 'sturdyFrame', card: 'level', level: 3 },
      { item: 'pulse', card: 'new', level: 1 },
      { item: 'satellites', card: 'new', level: 1 },
      { item: 'hopwire', card: 'new', level: 1 },
      { item: 'stamper', card: 'new', level: 1 },
      { item: 'skimmer', card: 'new', level: 1 },
      { item: 'swath', card: 'new', level: 1 },
      { item: 'emberstep', card: 'new', level: 1 },
      { item: 'tagalong', card: 'new', level: 1 },
      ...PASSIVE_KINDS.filter((item) => item !== 'sturdyFrame').map((item) => ({
        item,
        card: 'new',
        level: 1,
      })),
    ]);
  });

  it('offers no card for an item at its top level', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'bolt', topLevel('bolt'));
    expect(eligibleCards(player.build).some((card) => card.item === 'bolt')).toBe(false);
  });
});

describe('drawing an offer (FR-002, SC-002)', () => {
  it('draws three different eligible cards, the first a level card whenever one is eligible', () => {
    const player = newRun().players[0]!;
    const eligible = eligibleCards(player.build);
    expect(eligible.filter((card) => card.card === 'level')).toHaveLength(1);
    const later = new Set<string>();
    for (let seed = 1; seed <= 50; seed++) {
      const offer = drawCards(createRng(seed), eligible);
      expect(offer).toHaveLength(OFFER_SIZE);
      expect(new Set(offer).size).toBe(OFFER_SIZE);
      for (const card of offer) expect(eligible).toContain(card);
      expect(offer[0]).toEqual({ item: 'bolt', card: 'level', level: 2 });
      for (const card of offer.slice(1)) later.add(card.item);
    }
    // The other places come from every remaining card.
    expect([...later].sort()).toEqual(
      [
        'pulse',
        'satellites',
        'hopwire',
        'stamper',
        'skimmer',
        'swath',
        'emberstep',
        'tagalong',
        ...PASSIVE_KINDS,
      ].sort(),
    );
  });

  it('draws the first card from all cards when no level card is eligible', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'bolt', topLevel('bolt'));
    const eligible = eligibleCards(player.build);
    const first = new Set<ItemKind | 'breather'>();
    for (let seed = 1; seed <= 50; seed++) first.add(drawCards(createRng(seed), eligible)[0]!.item);
    expect(first.has('pulse') || first.has('satellites')).toBe(true);
    expect([...first].some((item) => (PASSIVE_KINDS as readonly string[]).includes(item))).toBe(
      true,
    );
  });

  it('shows the eligible cards plus Breather when fewer than three are eligible, without drawing', () => {
    const player = newRun().players[0]!;
    maxEverything(player);
    giveItem(player, 'pulse', 7);
    const one = eligibleCards(player.build);
    expect(one).toEqual([{ item: 'pulse', card: 'level', level: 8 }]);
    const rng = createRng(3);
    expect(drawCards(rng, one)).toEqual([one[0], BREATHER]);
    expect(rng).toEqual(createRng(3));

    const lastPassive = player.build.passives.at(-1)!.item;
    giveItem(player, lastPassive, topLevel(lastPassive) - 1);
    const two = eligibleCards(player.build);
    expect(two).toHaveLength(2);
    expect(drawCards(rng, two)).toEqual([...two, BREATHER]);
    expect(rng).toEqual(createRng(3));
  });

  it('offers Breather alone when every item is at its top level', () => {
    const state = aboutToLevel();
    const player = state.players[0]!;
    maxEverything(player);
    expect(eligibleCards(player.build)).toEqual([]);
    stepRun(state, []);
    expect([player.level, player.offersOwed]).toEqual([2, 0]);
    expect(player.offer).toEqual([BREATHER]);
  });
});

describe('a level gained always owes an offer', () => {
  it('holds the run on a Breather-only offer until it is chosen', () => {
    const state = aboutToLevel();
    const player = state.players[0]!;
    maxEverything(player);
    stepRun(state, []);
    const tick = state.tick;
    stepRun(state, [{ moveX: 127, moveY: 0 }]);
    stepRun(state, [{ moveX: 127, moveY: 0, choice: 1 }]);
    expect(state.tick).toBe(tick);
    expect(player.offer).toEqual([BREATHER]);
    expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }])).toBe(true);
    expect(player.offer).toBeNull();
    stepRun(state, []);
    expect(state.tick).toBe(tick + 1);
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

    const card = player.offer![1]!;
    const item = card.item as ItemKind;
    const before = itemLevel(player, item);
    stepRun(state, [{ moveX: 127, moveY: 0, choice: 1 }]);
    expect(itemLevel(player, item)).toBe(card.card === 'new' ? 1 : before + 1);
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

  it('gives two owed offers one after the other, each choice growing the build', () => {
    const state = aboutToLevel(2);
    const player = state.players[0]!;
    stepRun(state, []);
    expect([player.level, player.offersOwed, player.offer?.length]).toEqual([3, 1, 3]);
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect([player.offersOwed, player.offer?.length]).toEqual([0, 3]);
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect(player.offer).toBeNull();
    const levels = [...player.build.weapons, ...player.build.passives].reduce(
      (sum, slot) => sum + slot.level,
      0,
    );
    expect(levels).toBe(1 + 2);
  });

  it('draws an offer for every level, the last ones with everything at its top level', () => {
    const state = aboutToLevel(3);
    const player = state.players[0]!;
    maxEverything(player);
    giveItem(player, 'pulse', 7);
    stepRun(state, []);
    expect([player.level, player.offersOwed]).toEqual([4, 2]);
    expect(player.offer).toEqual([{ item: 'pulse', card: 'level', level: 8 }, BREATHER]);
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect(player.offer).toEqual([BREATHER]);
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect(player.offer).toEqual([BREATHER]);
    expect(player.offersOwed).toBe(0);
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect(player.offer).toBeNull();
  });
});

describe('applying a card', () => {
  it('puts a NEW item at level 1 and raises a held one by a level card', () => {
    const player = newRun().players[0]!;
    applyCard(player, { item: 'satellites', card: 'new', level: 1 });
    applyCard(player, { item: 'bolt', card: 'level', level: 2 });
    applyCard(player, { item: 'gemPull', card: 'new', level: 1 });
    expect(player.build.weapons.map((slot) => [slot.item, slot.level])).toEqual([
      ['bolt', 2],
      ['satellites', 1],
    ]);
    expect(player.build.passives).toEqual([{ item: 'gemPull', level: 1 }]);
  });

  it('heals nothing when Breather is chosen at full health', () => {
    const state = newRun();
    const player = state.players[0]!;
    player.offer = [BREATHER];
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    expect(player.health).toBe(DASH_MAX_HEALTH);
    expect(player.build.passives).toEqual([]);
    expect(player.build.weapons).toHaveLength(1);
  });

  it('heals 5% of maximum health with Breather, never above the maximum', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'sturdyFrame', 2);
    const max = maxHealth(player);
    expect(max).toBe(DASH_MAX_HEALTH + 40);
    player.health = 100;
    applyCard(player, BREATHER);
    expect(player.health).toBe(100 + BREATHER_HEAL * max);
    player.health = max - 10;
    applyCard(player, BREATHER);
    expect(player.health).toBe(max);
  });

  it('heals 20 when Sturdy Frame is chosen, NEW or a level', () => {
    const state = newRun();
    const player = state.players[0]!;
    player.health = DASH_MAX_HEALTH - 300;
    player.offer = [
      { item: 'pulse', card: 'new', level: 1 },
      { item: 'sturdyFrame', card: 'new', level: 1 },
      BREATHER,
    ];
    stepRun(state, [{ moveX: 0, moveY: 0, choice: 1 }]);
    expect(itemLevel(player, 'sturdyFrame')).toBe(1);
    expect(player.health).toBe(DASH_MAX_HEALTH - 280);
    applyCard(player, { item: 'sturdyFrame', card: 'level', level: 2 });
    expect(player.health).toBe(DASH_MAX_HEALTH - 260);
    expect(maxHealth(player)).toBe(DASH_MAX_HEALTH + 2 * PASSIVE_STATS.sturdyFrame.step);
  });
});

describe('offers are deterministic (FR-007, SC-002)', () => {
  /** Twelve level-ups on `seed`, each choice sent as an input command; returns every offer and hash. */
  function offerRun(seed: number, pick: (index: number, length: number) => number) {
    const state = createRun({ seed, heroes: ['orbit'], invulnerable: false });
    const player = state.players[0]!;
    const offers: Card[][] = [];
    const hashes: number[] = [];
    for (let levelUp = 0; levelUp < 12; levelUp++) {
      player.offersOwed = 1;
      drawOffers(state);
      offers.push(player.offer!);
      stepRun(state, [{ moveX: 0, moveY: 0, choice: pick(levelUp, player.offer!.length) }]);
      hashes.push(hashState(state));
    }
    return { offers, hashes, build: player.build };
  }

  it('gives the same offers and hashes for the same seed and choices', () => {
    const pick = (index: number, length: number) => index % length;
    const a = offerRun(77, pick);
    const b = offerRun(77, pick);
    expect(b.offers).toEqual(a.offers);
    expect(b.hashes).toEqual(a.hashes);
    expect(b.build).toEqual(a.build);
  });

  it('gives different offers for a different seed', () => {
    const pick = () => 0;
    expect(offerRun(78, pick).offers).not.toEqual(offerRun(77, pick).offers);
  });
});

describe('Hopwire in the build (specs/011-new-weapons-1 US1, SC-001)', () => {
  it('offers a NEW Hopwire card to every hero while a weapon slot is free', () => {
    for (const hero of HERO_KINDS) {
      const build = startBuild(hero, HERO_STATS[hero].weapon);
      expect(eligibleCards(build), hero).toContainEqual({ item: 'hopwire', card: 'new', level: 1 });
      expect(eligibleCards(build, { weapons: 1, passives: 6 }), hero).not.toContainEqual({
        item: 'hopwire',
        card: 'new',
        level: 1,
      });
    }
  });

  it('puts a NEW Hopwire at level 1 in the next free slot with its timer at its interval; it strikes one interval later (US1 scenarios 1 and 2)', () => {
    for (const hero of HERO_KINDS) {
      const state = createRun({ seed: 5, heroes: [hero], invulnerable: true });
      state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
      const player = state.players[0]!;
      player.offer = [
        { item: 'hopwire', card: 'new', level: 1 },
        { item: 'gemPull', card: 'new', level: 1 },
        BREATHER,
      ];
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      expect(
        player.build.weapons.map((slot) => [slot.item, slot.level]),
        hero,
      ).toEqual([
        [HERO_STATS[hero].weapon, 1],
        ['hopwire', 1],
      ]);
      const slot = player.build.weapons[1]!;
      const ticks = hopwireTicks(player, slot);
      expect(slot.timer).toBe(ticks);
      expect(slot.strike).toBeNull();
      // A Slab out of reach of every hero weapon but inside the target square, walking slowly in.
      state.enemies.push({
        id: state.nextId,
        kind: 'slab',
        x: 250,
        y: 0,
        px: 250,
        py: 0,
        health: 1e6,
      });
      state.nextId += 1;
      stepRun(state, [EMPTY_COMMAND]);
      expect(slot.timer, hero).toBe(ticks - 1);
      for (let i = 1; i < ticks - 1; i++) stepRun(state, [EMPTY_COMMAND]);
      expect(slot.strike, hero).toBeNull();
      stepRun(state, [EMPTY_COMMAND]);
      expect(slot.strike?.tick, hero).toBe(ticks - 1);
    }
  });

  it('levels Hopwire from 1 to 8 through level cards, then offers it no more', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'hopwire', 1);
    for (let level = 2; level <= topLevel('hopwire'); level++) {
      const card = eligibleCards(player.build).find((c) => c.item === 'hopwire')!;
      expect(card).toEqual({ item: 'hopwire', card: 'level', level });
      applyCard(player, card);
      expect(itemLevel(player, 'hopwire')).toBe(level);
    }
    expect(eligibleCards(player.build).some((c) => c.item === 'hopwire')).toBe(false);
  });
});

describe('Stamper in the build (specs/011-new-weapons-1 US1, SC-001)', () => {
  it('offers a NEW Stamper card to every hero while a weapon slot is free', () => {
    for (const hero of HERO_KINDS) {
      const build = startBuild(hero, HERO_STATS[hero].weapon);
      expect(eligibleCards(build), hero).toContainEqual({ item: 'stamper', card: 'new', level: 1 });
      expect(eligibleCards(build, { weapons: 1, passives: 6 }), hero).not.toContainEqual({
        item: 'stamper',
        card: 'new',
        level: 1,
      });
    }
  });

  it('puts a NEW Stamper at level 1 in the next free slot with its timer at its interval; it drops one interval later', () => {
    for (const hero of HERO_KINDS) {
      const state = createRun({ seed: 5, heroes: [hero], invulnerable: true });
      state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
      const player = state.players[0]!;
      giveItem(player, 'hopwire', 1);
      player.offer = [
        { item: 'stamper', card: 'new', level: 1 },
        { item: 'gemPull', card: 'new', level: 1 },
        BREATHER,
      ];
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      expect(
        player.build.weapons.map((slot) => [slot.item, slot.level]),
        hero,
      ).toEqual([
        [HERO_STATS[hero].weapon, 1],
        ['hopwire', 1],
        ['stamper', 1],
      ]);
      const slot = player.build.weapons[2]!;
      const ticks = stamperTicks(player, slot);
      expect(slot.timer).toBe(ticks);
      expect(slot.blocks).toEqual([]);
      // A Slab out of reach of every hero weapon but inside the target square, walking slowly in.
      state.enemies.push({
        id: state.nextId,
        kind: 'slab',
        x: 250,
        y: 0,
        px: 250,
        py: 0,
        health: 1e6,
      });
      state.nextId += 1;
      for (let i = 0; i < ticks - 1; i++) stepRun(state, [EMPTY_COMMAND]);
      expect(slot.blocks, hero).toEqual([]);
      stepRun(state, [EMPTY_COMMAND]);
      expect(slot.blocks, hero).toHaveLength(1);
    }
  });

  it('levels Stamper from 1 to 8 through level cards, then offers it no more', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'stamper', 1);
    for (let level = 2; level <= topLevel('stamper'); level++) {
      const card = eligibleCards(player.build).find((c) => c.item === 'stamper')!;
      expect(card).toEqual({ item: 'stamper', card: 'level', level });
      applyCard(player, card);
      expect(itemLevel(player, 'stamper')).toBe(level);
    }
    expect(eligibleCards(player.build).some((c) => c.item === 'stamper')).toBe(false);
  });
});

describe('Skimmer in the build (specs/011-new-weapons-1 US1, SC-001)', () => {
  it('offers a NEW Skimmer card to every hero while a weapon slot is free', () => {
    for (const hero of HERO_KINDS) {
      const build = startBuild(hero, HERO_STATS[hero].weapon);
      expect(eligibleCards(build), hero).toContainEqual({ item: 'skimmer', card: 'new', level: 1 });
      expect(eligibleCards(build, { weapons: 1, passives: 6 }), hero).not.toContainEqual({
        item: 'skimmer',
        card: 'new',
        level: 1,
      });
    }
  });

  it('puts a NEW Skimmer at level 1 in the next free slot with its timer at its interval; it throws one interval later', () => {
    for (const hero of HERO_KINDS) {
      const state = createRun({ seed: 5, heroes: [hero], invulnerable: true });
      state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
      const player = state.players[0]!;
      player.offer = [
        { item: 'skimmer', card: 'new', level: 1 },
        { item: 'gemPull', card: 'new', level: 1 },
        BREATHER,
      ];
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      expect(
        player.build.weapons.map((slot) => [slot.item, slot.level]),
        hero,
      ).toEqual([
        [HERO_STATS[hero].weapon, 1],
        ['skimmer', 1],
      ]);
      const slot = player.build.weapons[1]!;
      const ticks = skimmerTicks(player, slot);
      expect(slot.timer).toBe(ticks);
      expect(slot.tiles).toEqual([]);
      // Skimmer throws without a target.
      for (let i = 0; i < ticks - 1; i++) stepRun(state, [EMPTY_COMMAND]);
      expect(slot.tiles, hero).toEqual([]);
      stepRun(state, [EMPTY_COMMAND]);
      expect(slot.tiles, hero).toHaveLength(1);
    }
  });

  it('levels Skimmer from 1 to 8 through level cards, then offers it no more', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'skimmer', 1);
    for (let level = 2; level <= topLevel('skimmer'); level++) {
      const card = eligibleCards(player.build).find((c) => c.item === 'skimmer')!;
      expect(card).toEqual({ item: 'skimmer', card: 'level', level });
      applyCard(player, card);
      expect(itemLevel(player, 'skimmer')).toBe(level);
    }
    expect(eligibleCards(player.build).some((c) => c.item === 'skimmer')).toBe(false);
  });

  it('draws no NEW weapon card while all six weapon slots are full', () => {
    const state = newRun();
    const player = state.players[0]!;
    for (const weapon of ['pulse', 'satellites', 'hopwire', 'stamper', 'skimmer'] as const) {
      giveItem(player, weapon, 1);
    }
    expect(player.build.weapons).toHaveLength(6);
    // Swath, Emberstep and Tagalong are left unowned (specs/012-new-weapons-2 SC-001).
    expect(WEAPON_KINDS.filter((w) => !player.build.weapons.some((s) => s.item === w))).toEqual([
      'swath',
      'emberstep',
      'tagalong',
    ]);
    for (let i = 0; i < 200; i++) {
      for (const card of drawCards(state.rng, eligibleCards(player.build))) {
        expect(card.card === 'new' && WEAPON_KINDS.includes(card.item as never), card.item).toBe(
          false,
        );
      }
    }
  });
});

describe('Swath in the build (specs/012-new-weapons-2 US1, SC-001)', () => {
  it('offers a NEW Swath card to every hero while a weapon slot is free', () => {
    for (const hero of HERO_KINDS) {
      const build = startBuild(hero, HERO_STATS[hero].weapon);
      expect(eligibleCards(build), hero).toContainEqual({ item: 'swath', card: 'new', level: 1 });
      expect(eligibleCards(build, { weapons: 1, passives: 6 }), hero).not.toContainEqual({
        item: 'swath',
        card: 'new',
        level: 1,
      });
    }
  });

  it('puts a NEW Swath at level 1 in the next free slot with its timer at its interval; it swipes one interval later', () => {
    for (const hero of HERO_KINDS) {
      const state = createRun({ seed: 5, heroes: [hero], invulnerable: true });
      state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
      const player = state.players[0]!;
      player.offer = [
        { item: 'swath', card: 'new', level: 1 },
        { item: 'gemPull', card: 'new', level: 1 },
        BREATHER,
      ];
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      expect(
        player.build.weapons.map((slot) => [slot.item, slot.level]),
        hero,
      ).toEqual([
        [HERO_STATS[hero].weapon, 1],
        ['swath', 1],
      ]);
      const slot = player.build.weapons[1]!;
      const ticks = swathTicks(player, slot);
      expect(slot.timer).toBe(ticks);
      expect(slot.swipe).toBeNull();
      // Swath swipes without an enemy near; it counts down from the next tick.
      for (let i = 0; i < ticks - 1; i++) stepRun(state, [EMPTY_COMMAND]);
      expect(slot.swipe, hero).toBeNull();
      stepRun(state, [EMPTY_COMMAND]);
      expect(slot.swipe?.tick, hero).toBe(state.tick - 1);
    }
  });

  it('levels Swath from 1 to 8 through level cards, then offers it no more', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'swath', 1);
    for (let level = 2; level <= topLevel('swath'); level++) {
      const card = eligibleCards(player.build).find((c) => c.item === 'swath')!;
      expect(card).toEqual({ item: 'swath', card: 'level', level });
      applyCard(player, card);
      expect(itemLevel(player, 'swath')).toBe(level);
    }
    expect(eligibleCards(player.build).some((c) => c.item === 'swath')).toBe(false);
  });
});

describe('Emberstep in the build (specs/012-new-weapons-2 US1, SC-001)', () => {
  it('offers a NEW Emberstep card to every hero while a weapon slot is free', () => {
    for (const hero of HERO_KINDS) {
      const build = startBuild(hero, HERO_STATS[hero].weapon);
      expect(eligibleCards(build), hero).toContainEqual({
        item: 'emberstep',
        card: 'new',
        level: 1,
      });
      expect(eligibleCards(build, { weapons: 1, passives: 6 }), hero).not.toContainEqual({
        item: 'emberstep',
        card: 'new',
        level: 1,
      });
    }
  });

  it('puts a NEW Emberstep at level 1 in the next free slot; it lays a tile at once and burns one interval later', () => {
    for (const hero of HERO_KINDS) {
      const state = createRun({ seed: 5, heroes: [hero], invulnerable: true });
      state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
      const player = state.players[0]!;
      player.offer = [
        { item: 'emberstep', card: 'new', level: 1 },
        { item: 'gemPull', card: 'new', level: 1 },
        BREATHER,
      ];
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      expect(
        player.build.weapons.map((slot) => [slot.item, slot.level]),
        hero,
      ).toEqual([
        [HERO_STATS[hero].weapon, 1],
        ['emberstep', 1],
      ]);
      const slot = player.build.weapons[1]!;
      const ticks = emberstepTicks(player, slot);
      expect(slot.timer).toBe(ticks);
      expect(slot.embers).toEqual([]);
      // Its first tick in the build lays a tile under the hero.
      stepRun(state, [EMPTY_COMMAND]);
      expect(
        slot.embers.map((tile) => [tile.x, tile.y]),
        hero,
      ).toEqual([[player.x, player.y]]);
      for (let i = 0; i < ticks - 2; i++) stepRun(state, [EMPTY_COMMAND]);
      expect(slot.timer, hero).toBe(1);
      // The first burn comes one interval after the card, and the timer resets.
      stepRun(state, [EMPTY_COMMAND]);
      expect(slot.timer, hero).toBe(ticks);
    }
  });

  it('levels Emberstep from 1 to 8 through level cards, then offers it no more', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'emberstep', 1);
    for (let level = 2; level <= topLevel('emberstep'); level++) {
      const card = eligibleCards(player.build).find((c) => c.item === 'emberstep')!;
      expect(card).toEqual({ item: 'emberstep', card: 'level', level });
      applyCard(player, card);
      expect(itemLevel(player, 'emberstep')).toBe(level);
    }
    expect(eligibleCards(player.build).some((c) => c.item === 'emberstep')).toBe(false);
  });
});

describe('Tagalong in the build (specs/012-new-weapons-2 US1, SC-001)', () => {
  it('offers a NEW Tagalong card to every hero while a weapon slot is free', () => {
    for (const hero of HERO_KINDS) {
      const build = startBuild(hero, HERO_STATS[hero].weapon);
      expect(eligibleCards(build), hero).toContainEqual({
        item: 'tagalong',
        card: 'new',
        level: 1,
      });
      expect(eligibleCards(build, { weapons: 1, passives: 6 }), hero).not.toContainEqual({
        item: 'tagalong',
        card: 'new',
        level: 1,
      });
    }
  });

  it('puts a NEW Tagalong at level 1 in the next free slot; its first volley comes one interval later', () => {
    for (const hero of HERO_KINDS) {
      const state = createRun({ seed: 5, heroes: [hero], invulnerable: true });
      state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
      state.enemies = [];
      const player = state.players[0]!;
      player.offer = [
        { item: 'tagalong', card: 'new', level: 1 },
        { item: 'gemPull', card: 'new', level: 1 },
        BREATHER,
      ];
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      expect(
        player.build.weapons.map((slot) => [slot.item, slot.level]),
        hero,
      ).toEqual([
        [HERO_STATS[hero].weapon, 1],
        ['tagalong', 1],
      ]);
      const slot = player.build.weapons[1]!;
      const ticks = tagalongTicks(player, slot);
      expect(slot.timer).toBe(ticks);
      expect(slot.volley).toBeNull();
      // An enemy far from the hero's own weapon but in a drone's range: the first volley comes one
      // interval after the card, and the timer resets.
      state.enemies.push({
        id: state.nextId,
        kind: 'slab',
        x: player.x,
        y: player.y - 200,
        px: player.x,
        py: player.y - 200,
        health: 1000,
      });
      state.nextId += 1;
      for (let i = 0; i < ticks - 1; i++) stepRun(state, [EMPTY_COMMAND]);
      expect(slot.timer, hero).toBe(1);
      expect(slot.volley, hero).toBeNull();
      stepRun(state, [EMPTY_COMMAND]);
      // The volley happens during the tick that `stepRun` then counts.
      expect(slot.volley?.tick, hero).toBe(state.tick - 1);
      expect(slot.timer, hero).toBe(ticks);
    }
  });

  it('levels Tagalong from 1 to 8 through level cards, then offers it no more', () => {
    const player = newRun().players[0]!;
    giveItem(player, 'tagalong', 1);
    for (let level = 2; level <= topLevel('tagalong'); level++) {
      const card = eligibleCards(player.build).find((c) => c.item === 'tagalong')!;
      expect(card).toEqual({ item: 'tagalong', card: 'level', level });
      applyCard(player, card);
      expect(itemLevel(player, 'tagalong')).toBe(level);
    }
    expect(eligibleCards(player.build).some((c) => c.item === 'tagalong')).toBe(false);
  });
});
