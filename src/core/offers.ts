import { BREATHER_HEAL, OFFER_SIZE, PASSIVE_SLOTS, WEAPON_SLOTS } from './balance';
import { recordEvent, resetStepData } from './events';
import { fuse, readyFusions } from './fusions';
import {
  baseWeapon,
  isFused,
  isSlotWeapon,
  isWeapon,
  PASSIVE_KINDS,
  PASSIVE_STATS,
  topLevel,
  WEAPON_KINDS,
} from './items';
import { nextInt } from './rng';
import {
  emberstepTicks,
  hopwireTicks,
  itemLevel,
  maxHealth,
  pulseTicks,
  skimmerTicks,
  stamperTicks,
  swathTicks,
  tagalongTicks,
  type Holder,
} from './stats';
import type {
  Build,
  Card,
  InputCommand,
  ItemKind,
  Player,
  RunState,
  SlotWeapon,
  WeaponKind,
  WeaponSlot,
} from './types';

/** The fallback card: shown only to fill an offer with fewer than `OFFER_SIZE` item cards. */
export const BREATHER: Card = Object.freeze({ item: 'breather', card: 'fallback', level: null });

/** How many weapon and passive slots a build may fill; tests may pass fewer to fill them sooner. */
export interface SlotLimits {
  readonly weapons: number;
  readonly passives: number;
}

const SLOT_LIMITS: SlotLimits = Object.freeze({ weapons: WEAPON_SLOTS, passives: PASSIVE_SLOTS });

/**
 * Ticks before a weapon just put into the build first acts (specs/009-build-slots research.md R4,
 * specs/011-new-weapons-1 research.md R3): Bolt ready to fire, the first pulse one interval later,
 * satellites at once; a weapon no hero starts with acts one interval after it is taken. A fused
 * form starts as its base weapon does (specs/018-fusions research.md R5).
 */
function startTimer(p: Holder, slot: WeaponSlot): number {
  const weapon = baseWeapon(slot.item);
  switch (weapon) {
    case 'bolt':
    case 'satellites':
      return 0;
    case 'pulse':
      return pulseTicks(p, slot);
    case 'hopwire':
      return hopwireTicks(p, slot);
    case 'stamper':
      return stamperTicks(p, slot);
    case 'skimmer':
      return skimmerTicks(p, slot);
    case 'swath':
      return swathTicks(p, slot);
    case 'emberstep':
      return emberstepTicks(p, slot);
    case 'tagalong':
      return tagalongTicks(p, slot);
    default: {
      const unknown: never = weapon;
      return unknown;
    }
  }
}

/**
 * A weapon as a run starts with it: its starting timer, satellites from angle 0 with no re-hit
 * memory, and no strike, block, tile, swipe, ember, volley or beat. `p` is the holder with this
 * weapon already in its build (intervals depend on the holder).
 */
export function startWeapon(p: Holder, slot: WeaponSlot): void {
  slot.timer = startTimer(p, slot);
  slot.angle = 0;
  slot.rehits = [];
  slot.strike = null;
  slot.blocks = [];
  slot.tiles = [];
  slot.swipe = null;
  slot.embers = [];
  slot.volley = null;
  slot.beats = 0;
}

/** A weapon slot of `item` at `level` with empty state; `startWeapon` starts it once it is held. */
export function newWeaponSlot(item: SlotWeapon, level: number): WeaponSlot {
  return {
    item,
    level,
    timer: 0,
    angle: 0,
    rehits: [],
    strike: null,
    blocks: [],
    tiles: [],
    swipe: null,
    embers: [],
    volley: null,
    beats: 0,
  };
}

/**
 * Puts `item` into `p`'s build at `level`: a held item takes that level, a base weapon whose fused
 * form is held changes nothing, a fused form whose base weapon is held takes that weapon's slot
 * (`fuse`), a new one the first free slot of its kind (a new weapon starts as at run start).
 * Returns false when no slot is free.
 */
export function giveItem(p: Holder, item: ItemKind, level: number): boolean {
  const held = [...p.build.weapons, ...p.build.passives].find((slot) => slot.item === item);
  if (held !== undefined) {
    held.level = level;
    return true;
  }
  if (isWeapon(item) && p.build.weapons.some((slot) => baseWeapon(slot.item) === item)) return true;
  if (isFused(item) && fuse(p, item)) return true;
  if (isSlotWeapon(item)) {
    if (p.build.weapons.length >= WEAPON_SLOTS) return false;
    const slot = newWeaponSlot(item, level);
    p.build.weapons.push(slot);
    startWeapon(p, slot);
    return true;
  }
  if (p.build.passives.length >= PASSIVE_SLOTS) return false;
  p.build.passives.push({ item, level });
  return true;
}

/** A build holding only `weapon` at level 1, started for `hero`. */
export function startBuild(hero: Holder['hero'], weapon: WeaponKind): Build {
  const holder = { hero, build: { weapons: [], passives: [] } as Build };
  giveItem(holder, weapon, 1);
  return holder.build;
}

/**
 * The cards `build` may be offered, in canonical order (research.md R5, specs/018-fusions research.md
 * R4): a level card for each item below its top level (weapons then passives, slot order), then a
 * fusion card for each fusion the build is ready for (`readyFusions`, slot order), then a NEW card
 * for each weapon not held, by itself or as its fused form, while a weapon slot is free
 * (`WEAPON_KINDS` order), then for each passive not held while a passive slot is free
 * (`PASSIVE_KINDS` order).
 */
export function eligibleCards(build: Build, limits: SlotLimits = SLOT_LIMITS): Card[] {
  const cards: Card[] = [];
  for (const slot of [...build.weapons, ...build.passives]) {
    // A fused form has one level, so it never gets a level card.
    if (isFused(slot.item)) continue;
    if (slot.level < topLevel(slot.item)) {
      cards.push({ item: slot.item, card: 'level', level: slot.level + 1 });
    }
  }
  for (const fusion of readyFusions(build)) {
    cards.push({ item: fusion.fused, card: 'fusion', level: 1 });
  }
  const held = (item: ItemKind) =>
    build.weapons.some((s) => baseWeapon(s.item) === item) ||
    build.passives.some((s) => s.item === item);
  if (build.weapons.length < limits.weapons) {
    for (const item of WEAPON_KINDS) {
      if (!held(item)) cards.push({ item, card: 'new', level: 1 });
    }
  }
  if (build.passives.length < limits.passives) {
    for (const item of PASSIVE_KINDS) {
      if (!held(item)) cards.push({ item, card: 'new', level: 1 });
    }
  }
  return cards;
}

/** Options of the offer rule (specs/018-fusions FR-003): level-ups pass none. */
export interface DrawOptions {
  /** The fusion place request: draw the first card from the fusion cards when any is eligible. */
  readonly fusionFirst?: boolean;
}

/**
 * Draws one offer from `eligible` (canonical order: level cards, then fusion cards, then NEW cards)
 * with the run's generator: with fewer than `OFFER_SIZE` cards, all of them plus Breather and no
 * draw (fusion cards moved first under the fusion place request); otherwise the first card from the
 * fusion cards under the fusion place request when any is eligible, else from the level and fusion
 * cards when any is eligible, else from all, and the others one by one from every remaining card,
 * each with equal weight (spec 009 FR-002, specs/018-fusions FR-002 and FR-003). Without a fusion
 * card every draw is the same as before fusions existed.
 */
export function drawCards(
  rng: RunState['rng'],
  eligible: readonly Card[],
  options: DrawOptions = {},
): Card[] {
  const fusionFirst = options.fusionFirst === true;
  if (eligible.length < OFFER_SIZE) {
    if (!fusionFirst) return [...eligible, BREATHER];
    const fusions = eligible.filter((card) => card.card === 'fusion');
    return [...fusions, ...eligible.filter((card) => card.card !== 'fusion'), BREATHER];
  }
  const pool = [...eligible];
  const levelOnly = pool.filter((card) => card.card === 'level').length;
  const fusionCards = pool.filter((card) => card.card === 'fusion').length;
  // Level cards then fusion cards sit together at the front of the canonical order.
  const levelCards = levelOnly + fusionCards;
  const offer: Card[] = [];
  for (let i = 0; i < OFFER_SIZE; i++) {
    let start = 0;
    let range = pool.length;
    if (i === 0 && fusionFirst && fusionCards > 0) {
      start = levelOnly;
      range = fusionCards;
    } else if (i === 0 && levelCards > 0) {
      range = levelCards;
    }
    const [card] = pool.splice(start + nextInt(rng, range), 1);
    if (card !== undefined) offer.push(card);
  }
  return offer;
}

/**
 * Draws `player`'s next owed offer (specs/019-bosses-anvil research.md R9): a chest offer first while
 * a chest offer is owed, with the fusion place request (`offerSource` `'chest'`), else a level-up
 * offer (`'level'`).
 */
function drawOffer(state: RunState, player: Player): void {
  if (player.chestsOwed > 0) {
    player.offer = drawCards(state.rng, eligibleCards(player.build), { fusionFirst: true });
    player.offerSource = 'chest';
    player.chestsOwed -= 1;
    return;
  }
  player.offer = drawCards(state.rng, eligibleCards(player.build));
  player.offerSource = 'level';
  player.offersOwed -= 1;
}

/** Whether `offer` holds Breather alone (no item card is eligible, spec 009 FR-002). */
export function isBreatherAlone(offer: readonly Card[] | null): boolean {
  return offer !== null && offer.length === 1 && offer[0]?.item === 'breather';
}

/**
 * Takes `player`'s pending Breather-alone offer at once, as a choice would: records `upgrade` (the
 * only place an auto-pick adds that event and its sound, specs/014-auto-pick-breather research.md
 * R2), heals as Breather says and clears the offer.
 */
function autoPick(state: RunState, player: Player): void {
  recordEvent(state, 'upgrade', player.id);
  applyCard(player, BREATHER);
  player.offer = null;
  player.offerSource = null;
}

/**
 * While `player` has no pending offer and owes one (a chest offer before a level-up offer), draws
 * it; a Breather-alone offer of a player
 * whose auto-pick setting is on is applied at once, so it never holds the run
 * (specs/014-auto-pick-breather research.md R1). A Breather-alone offer draws nothing from the
 * generator, so the run stays as if Breather were taken by hand.
 */
function settleOffers(state: RunState, player: Player): void {
  while (player.offer === null && (player.chestsOwed > 0 || player.offersOwed > 0)) {
    drawOffer(state, player);
    if (player.autoBreather && isBreatherAlone(player.offer)) autoPick(state, player);
  }
}

/**
 * End of a tick: every player (in id order) with no pending offer and an owed one gets it, and an
 * auto-pick player's Breather-alone offers are applied in this tick.
 */
export function drawOffers(state: RunState): void {
  for (const player of state.players) settleOffers(state, player);
}

/** Heals a living `player` by `amount`, never above its maximum health. */
function heal(player: Player, amount: number): void {
  if (player.health <= 0) return;
  player.health = Math.min(maxHealth(player), player.health + amount);
}

/**
 * Applies `card` to `player`: NEW puts the item at level 1 in its first free slot, a level card
 * raises the item's level, a fusion card puts the fused form in its base weapon's slot (`fuse`),
 * Sturdy Frame (NEW or level) also heals its health gain, and Breather heals `BREATHER_HEAL` of
 * maximum health.
 */
export function applyCard(player: Player, card: Card): void {
  if (card.item === 'breather') {
    heal(player, BREATHER_HEAL * maxHealth(player));
    return;
  }
  if (card.card === 'fusion') {
    fuse(player, card.item);
    return;
  }
  const level = card.card === 'new' ? 1 : itemLevel(player, card.item) + 1;
  giveItem(player, card.item, Math.min(level, topLevel(card.item)));
  if (card.item === 'sturdyFrame') heal(player, PASSIVE_STATS.sturdyFrame.step);
}

/**
 * Decision step: each player with a pending offer and a valid `choice` takes that card, and the
 * next owed offers, if any, are settled at once (`settleOffers`). Breather chosen from a
 * Breather-alone offer with `autoBreather: true` first turns the player's auto-pick setting on; the
 * request is ignored with any other choice or offer. The events are replaced by one `upgrade` per player who
 * chose; returns whether any choice was applied (without one, nothing changes).
 */
export function applyChoices(state: RunState, commands: readonly InputCommand[]): boolean {
  let applied = false;
  for (const player of state.players) {
    const offer = player.offer;
    if (offer === null) continue;
    const command = commands[player.id];
    const choice = command?.choice;
    if (choice === undefined || !Number.isInteger(choice)) continue;
    const card = offer[choice];
    if (card === undefined) continue;
    if (!applied) resetStepData(state);
    applied = true;
    recordEvent(state, 'upgrade', player.id);
    if (command?.autoBreather === true && isBreatherAlone(offer)) player.autoBreather = true;
    applyCard(player, card);
    player.offer = null;
    player.offerSource = null;
    settleOffers(state, player);
  }
  return applied;
}
