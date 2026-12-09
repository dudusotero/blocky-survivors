import { GEM_CAP, GEM_HALF, GEM_SPEED, GEM_XP, ORBIT_XP_MULTIPLIER } from './balance';
import { recordEvent } from './events';
import type { Player, RunState } from './types';
import { heroHalf, pickupRadius, xpToNext } from './upgrades';

/** Drops a gem at (x, y); beyond `GEM_CAP` gems the oldest one is removed. */
export function dropGem(state: RunState, x: number, y: number): void {
  if (state.gems.length >= GEM_CAP) state.gems.shift();
  state.gems.push({ id: state.nextId, x, y, px: x, py: y, target: -1 });
  state.nextId += 1;
}

/** Experience `p` gains per gem: Orbit's passive multiplies it by 1.5 (exact in binary). */
export function xpPerGem(p: Pick<Player, 'hero'>): number {
  return p.hero === 'orbit' ? GEM_XP * ORBIT_XP_MULTIPLIER : GEM_XP;
}

/**
 * Adds `xpPerGem` to `player`; every requirement crossed raises the level, owes one offer and
 * records `levelUp`.
 */
function gainXp(state: RunState, player: Player): void {
  player.xp += xpPerGem(player);
  while (player.xp >= xpToNext(player.level)) {
    player.xp -= xpToNext(player.level);
    player.level += 1;
    player.offersOwed += 1;
    recordEvent(state, 'levelUp', player.id);
  }
}

/** Nearest living player whose pickup radius contains (x, y); ties go to the lowest id. */
function nearestPuller(players: readonly Player[], x: number, y: number): Player | undefined {
  let best: Player | undefined;
  let bestDistance = 0;
  for (const player of players) {
    if (player.health <= 0) continue;
    const dx = player.x - x;
    const dy = player.y - y;
    const distance = dx * dx + dy * dy;
    const radius = pickupRadius(player);
    if (distance > radius * radius) continue;
    if (best === undefined || distance < bestDistance) {
      best = player;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * A waiting gem starts flying to the nearest living player whose pickup radius contains it and keeps
 * that target until collected (or until the player dies, then it waits again). A flying gem moves
 * `GEM_SPEED` per tick and is collected once within one flight step of touching its hero's body
 * (`GEM_SPEED + heroHalf + GEM_HALF`). Test mode's
 * `invulnerable` disables pickup entirely.
 */
export function updateGems(state: RunState): void {
  if (state.invulnerable) return;
  const remaining = [];
  for (const gem of state.gems) {
    let target = gem.target >= 0 ? state.players[gem.target] : undefined;
    if (target !== undefined && target.health <= 0) target = undefined;
    if (target === undefined) target = nearestPuller(state.players, gem.x, gem.y);
    gem.target = target?.id ?? -1;
    if (target === undefined) {
      remaining.push(gem);
      continue;
    }
    const dx = target.x - gem.x;
    const dy = target.y - gem.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= GEM_SPEED + heroHalf(target) + GEM_HALF) {
      recordEvent(state, 'gem', target.id);
      gainXp(state, target);
      continue;
    }
    gem.x += (dx / distance) * GEM_SPEED;
    gem.y += (dy / distance) * GEM_SPEED;
    remaining.push(gem);
  }
  state.gems = remaining;
}
