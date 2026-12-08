import { OFFER_SIZE, VITALITY_STEP } from './balance';
import { recordEvent } from './events';
import { nextInt } from './rng';
import type { InputCommand, Player, RunState, UpgradeKind } from './types';
import { upgradePool } from './upgrades';

/**
 * Draws `player`'s next offer: up to `OFFER_SIZE` different kinds from `upgradePool` (below max
 * level, general or for the hero's own weapon, in `UPGRADE_KINDS` order), picked with the run's
 * RNG. With no kind left, nothing more is owed.
 */
function drawOffer(state: RunState, player: Player): void {
  const pool = upgradePool(player);
  if (pool.length === 0) {
    player.offersOwed = 0;
    return;
  }
  const count = Math.min(OFFER_SIZE, pool.length);
  const offer: UpgradeKind[] = [];
  for (let i = 0; i < count; i++) {
    const [kind] = pool.splice(nextInt(state.rng, pool.length), 1);
    if (kind !== undefined) offer.push(kind);
  }
  player.offer = offer;
  player.offersOwed -= 1;
}

/** End of a tick: every player (in id order) with no pending offer and an owed one gets it. */
export function drawOffers(state: RunState): void {
  for (const player of state.players) {
    if (player.offer === null && player.offersOwed > 0) drawOffer(state, player);
  }
}

/**
 * Decision step: each player with a pending offer and a valid `choice` takes that upgrade (Sturdy
 * Frame also heals a living hero), and the next owed offer, if any, is drawn at once. The events are
 * replaced by one `upgrade` per player who chose; returns whether any choice was applied (without
 * one, nothing changes).
 */
export function applyChoices(state: RunState, commands: readonly InputCommand[]): boolean {
  let applied = false;
  for (const player of state.players) {
    const offer = player.offer;
    if (offer === null) continue;
    const choice = commands[player.id]?.choice;
    if (choice === undefined || !Number.isInteger(choice)) continue;
    const kind = offer[choice];
    if (kind === undefined) continue;
    if (!applied) state.events = [];
    applied = true;
    recordEvent(state, 'upgrade', player.id);
    player.upgrades[kind] += 1;
    if (kind === 'vitality' && player.health > 0) player.health += VITALITY_STEP;
    player.offer = null;
    if (player.offersOwed > 0) drawOffer(state, player);
  }
  return applied;
}
