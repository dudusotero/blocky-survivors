import { BREATHER_HEAL, OFFER_SIZE, PASSIVE_SLOTS, WEAPON_SLOTS } from './balance';
import { recordEvent, resetStepData } from './events';
import { isWeapon, PASSIVE_KINDS, PASSIVE_STATS, topLevel, WEAPON_KINDS } from './items';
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
 * satellites at once; a weapon no hero starts with acts one interval after it is taken.
 */
function startTimer(p: Holder, slot: WeaponSlot): number {
  switch (slot.item) {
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
      return emberstepTicks(p);
    case 'tagalong':
      return tagalongTicks(p, slot);
    default: {
      const unknown: never = slot.item;
      return unknown;
    }
  }
}

/**
 * A weapon as a run starts with it: its starting timer, satellites from angle 0 with no re-hit
 * memory, and no strike, block, tile, swipe, ember or volley. `p` is the holder with this weapon
 * already in its build (intervals depend on the holder).
 */
function startWeapon(p: Holder, slot: WeaponSlot): void {
  slot.timer = startTimer(p, slot);
  slot.angle = 0;
  slot.rehits = [];
  slot.strike = null;
  slot.blocks = [];
  slot.tiles = [];
  slot.swipe = null;
  slot.embers = [];
  slot.volley = null;
}

/**
 * Puts `item` into `p`'s build at `level`: a held item takes that level, a new one the first free
 * slot of its kind (a new weapon starts as at run start). Returns false when no slot is free.
 */
export function giveItem(p: Holder, item: ItemKind, level: number): boolean {
  const held = [...p.build.weapons, ...p.build.passives].find((slot) => slot.item === item);
  if (held !== undefined) {
    held.level = level;
    return true;
  }
  if (isWeapon(item)) {
    if (p.build.weapons.length >= WEAPON_SLOTS) return false;
    const slot: WeaponSlot = {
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
    };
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
 * The cards `build` may be offered, in canonical order (research.md R5): a level card for each item
 * below its top level (weapons then passives, slot order), then a NEW card for each weapon not held
 * while a weapon slot is free (`WEAPON_KINDS` order), then for each passive not held while a passive
 * slot is free (`PASSIVE_KINDS` order).
 */
export function eligibleCards(build: Build, limits: SlotLimits = SLOT_LIMITS): Card[] {
  const cards: Card[] = [];
  for (const slot of [...build.weapons, ...build.passives]) {
    if (slot.level < topLevel(slot.item)) {
      cards.push({ item: slot.item, card: 'level', level: slot.level + 1 });
    }
  }
  const held = (item: ItemKind) =>
    build.weapons.some((s) => s.item === item) || build.passives.some((s) => s.item === item);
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

/**
 * Draws one offer from `eligible` (canonical order, level cards first) with the run's generator:
 * with fewer than `OFFER_SIZE` cards, all of them plus Breather and no draw; otherwise the first
 * card from the level cards when any is eligible (else from all), and the others one by one from
 * every remaining card, each with equal weight (FR-002).
 */
export function drawCards(rng: RunState['rng'], eligible: readonly Card[]): Card[] {
  if (eligible.length < OFFER_SIZE) return [...eligible, BREATHER];
  const pool = [...eligible];
  const levelCards = pool.filter((card) => card.card === 'level').length;
  const offer: Card[] = [];
  for (let i = 0; i < OFFER_SIZE; i++) {
    const range = i === 0 && levelCards > 0 ? levelCards : pool.length;
    const [card] = pool.splice(nextInt(rng, range), 1);
    if (card !== undefined) offer.push(card);
  }
  return offer;
}

function drawOffer(state: RunState, player: Player): void {
  player.offer = drawCards(state.rng, eligibleCards(player.build));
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
}

/**
 * While `player` has no pending offer and owes one, draws it; a Breather-alone offer of a player
 * whose auto-pick setting is on is applied at once, so it never holds the run
 * (specs/014-auto-pick-breather research.md R1). A Breather-alone offer draws nothing from the
 * generator, so the run stays as if Breather were taken by hand.
 */
function settleOffers(state: RunState, player: Player): void {
  while (player.offer === null && player.offersOwed > 0) {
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
 * raises the item's level, Sturdy Frame (NEW or level) also heals its health gain, and Breather
 * heals `BREATHER_HEAL` of maximum health.
 */
export function applyCard(player: Player, card: Card): void {
  if (card.item === 'breather') {
    heal(player, BREATHER_HEAL * maxHealth(player));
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
    settleOffers(state, player);
  }
  return applied;
}
