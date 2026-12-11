import { GEM_CAP, GEM_HALF, GEM_REST_TICKS, GEM_SPEED, MERGE_RADIUS } from './balance';
import { recordEvent } from './events';
import type { Gem, Player, RunState } from './types';
import { heroHalf, pickupRadius, xpPerGem, xpToNext } from './stats';

/**
 * Drops a gem of value 1 at (x, y). At `GEM_CAP` gems two gems first merge into one (`capMerge`), so
 * the field never holds more than `GEM_CAP` gems and no experience is lost
 * (specs/015-merging-gems FR-004).
 */
export function dropGem(state: RunState, x: number, y: number): void {
  if (state.gems.length >= GEM_CAP) capMerge(state);
  state.gems.push({ id: state.nextId, x, y, px: x, py: y, target: -1, value: 1, waited: 0 });
  state.nextId += 1;
}

/** Adds `absorbed`'s value to `into` and records the merge; the caller removes `absorbed`. */
function absorb(state: RunState, into: Gem, absorbed: Gem): void {
  into.value += absorbed.value;
  state.merges.push({ id: absorbed.id, x: absorbed.x, y: absorbed.y, into: into.id });
}

/**
 * Frees one slot at the cap: the oldest waiting gem merges into the waiting gem nearest to it
 * (squared distance, ties to the lowest id); with fewer than two waiting gems the second-oldest gem
 * merges into the oldest, whether they wait or fly (research.md R4).
 */
function capMerge(state: RunState): void {
  const gems = state.gems;
  const oldest = gems.findIndex((gem) => gem.target === -1);
  let nearest = -1;
  let best = 0;
  if (oldest >= 0) {
    const from = gems[oldest]!;
    for (let i = 0; i < gems.length; i += 1) {
      const gem = gems[i]!;
      if (i === oldest || gem.target !== -1) continue;
      const dx = gem.x - from.x;
      const dy = gem.y - from.y;
      const distance = dx * dx + dy * dy;
      if (nearest === -1 || distance < best) {
        nearest = i;
        best = distance;
      }
    }
  }
  const absorbedIndex = nearest >= 0 ? oldest : 1;
  const intoIndex = nearest >= 0 ? nearest : 0;
  absorb(state, gems[intoIndex]!, gems[absorbedIndex]!);
  gems.splice(absorbedIndex, 1);
}

/**
 * Merge pass (FR-003): the ripe waiting gems (`waited >= GEM_REST_TICKS`) in id order; each one not
 * yet absorbed absorbs every later ripe gem not yet absorbed within `MERGE_RADIUS` (inclusive,
 * squared). The absorbing gem keeps its id, position and waiting time; there is no chaining.
 */
export function mergeGems(state: RunState): void {
  const ripe = state.gems.filter((gem) => gem.target === -1 && gem.waited >= GEM_REST_TICKS);
  if (ripe.length < 2) return;
  const radius = MERGE_RADIUS * MERGE_RADIUS;
  const absorbed = new Set<number>();
  for (let i = 0; i < ripe.length; i += 1) {
    const into = ripe[i]!;
    if (absorbed.has(into.id)) continue;
    for (let j = i + 1; j < ripe.length; j += 1) {
      const other = ripe[j]!;
      if (absorbed.has(other.id)) continue;
      const dx = other.x - into.x;
      const dy = other.y - into.y;
      if (dx * dx + dy * dy > radius) continue;
      absorb(state, into, other);
      absorbed.add(other.id);
    }
  }
  if (absorbed.size > 0) state.gems = state.gems.filter((gem) => !absorbed.has(gem.id));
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
 * (`GEM_SPEED + heroHalf + GEM_HALF`); a gem of value v gives one gem's experience v times and
 * records one `gem` event. A gem that ends the tick waiting adds 1 to `waited`; one that starts
 * flying resets it to 0. Test mode's `invulnerable` disables pickup entirely, but gems still wait.
 */
export function updateGems(state: RunState): void {
  if (state.invulnerable) {
    for (const gem of state.gems) gem.waited += 1;
    return;
  }
  const remaining = [];
  for (const gem of state.gems) {
    const wasWaiting = gem.target === -1;
    let target = gem.target >= 0 ? state.players[gem.target] : undefined;
    if (target !== undefined && target.health <= 0) target = undefined;
    if (target === undefined) target = nearestPuller(state.players, gem.x, gem.y);
    gem.target = target?.id ?? -1;
    if (target === undefined) {
      gem.waited += 1;
      remaining.push(gem);
      continue;
    }
    if (wasWaiting) gem.waited = 0;
    const dx = target.x - gem.x;
    const dy = target.y - gem.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= GEM_SPEED + heroHalf(target) + GEM_HALF) {
      recordEvent(state, 'gem', target.id);
      if (state.players.length > 1) {
        // Shared experience (specs/021-online-coop research.md R8): every living hero gains it.
        for (const player of state.players) {
          if (player.health <= 0) continue;
          for (let i = 0; i < gem.value; i += 1) gainXp(state, player);
        }
      } else {
        for (let i = 0; i < gem.value; i += 1) gainXp(state, target);
      }
      continue;
    }
    gem.x += (dx / distance) * GEM_SPEED;
    gem.y += (dy / distance) * GEM_SPEED;
    remaining.push(gem);
  }
  state.gems = remaining;
}
