import { MAX_EMBER_TILES } from './balance';
import { defeatEnemy, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import {
  emberstepDamage,
  emberstepHalf,
  emberstepLife,
  emberstepTicks,
  type Holder,
} from './stats';
import type { EmberTile, Player, RunState, WeaponSlot } from './types';

/** Whether a live tile covers the point `x, y` (edges included). */
function covered(embers: readonly EmberTile[], x: number, y: number): boolean {
  return embers.some(
    (tile) => Math.abs(x - tile.x) <= tile.half && Math.abs(y - tile.y) <= tile.half,
  );
}

/**
 * Emberstep (specs/012-new-weapons-2 research.md R4). Each tick, in this order: (1) expire: every
 * tile's `left` drops by 1 and tiles at 0 are removed; (2) lay: when no live tile covers the
 * holder's centre, a tile of the level's half side and lifetime is laid there, and above
 * `MAX_EMBER_TILES` the oldest is removed; (3) burn: the timer counts down like Pulse's; at 0 every
 * enemy overlapping at least one live tile takes the damage once, in id order (a defeated enemy is
 * removed, counted and drops a gem), one `pulse` event is recorded when the burn reached an enemy
 * (no `hit`), and the timer resets. Expire before lay keeps a standing hero on a live tile at every
 * burn, since every lifetime is a multiple of the burn interval. Cinderpath (specs/018-fusions
 * research.md R11) burns at its own interval and lays a tile where each enemy its burn defeated stood.
 */
export function fireEmberstep(state: RunState, player: Player, slot: WeaponSlot): void {
  for (const tile of slot.embers) tile.left -= 1;
  slot.embers = slot.embers.filter((tile) => tile.left > 0);
  if (!covered(slot.embers, player.x, player.y)) {
    slot.embers.push({
      x: player.x,
      y: player.y,
      half: emberstepHalf(player, slot),
      left: emberstepLife(player, slot),
    });
    if (slot.embers.length > MAX_EMBER_TILES) slot.embers.shift();
  }
  slot.timer -= 1;
  if (slot.timer > 0) return;
  slot.timer = emberstepTicks(player, slot);
  const damage = emberstepDamage(player, slot);
  const cinder = slot.item === 'cinderpath';
  const fallen: { x: number; y: number }[] = [];
  let hits = 0;
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    const half = ENEMY_STATS[enemy.kind].half;
    if (!slot.embers.some((tile) => overlaps(tile.x, tile.y, tile.half, enemy.x, enemy.y, half))) {
      index += 1;
      continue;
    }
    hits += 1;
    enemy.health -= damage;
    if (enemy.health <= 0) {
      if (cinder) fallen.push({ x: enemy.x, y: enemy.y });
      defeatEnemy(state, index, player.id);
      continue;
    }
    index += 1;
  }
  // Cinderpath: each enemy the burn defeated leaves a tile where it stood, in id order, under the
  // shared cap (specs/018-fusions research.md R11).
  for (const spot of fallen) {
    slot.embers.push({
      x: spot.x,
      y: spot.y,
      half: emberstepHalf(player, slot),
      left: emberstepLife(player, slot),
    });
    if (slot.embers.length > MAX_EMBER_TILES) slot.embers.shift();
  }
  if (hits > 0) recordEvent(state, 'pulse', player.id);
}

/** Emberstep's line of the debug snapshot's `weapons` (specs/012-new-weapons-2 contracts/debug-api.md). */
export interface EmberstepSummary {
  readonly kind: 'emberstep';
  readonly cooldown: number;
  readonly half: number;
  readonly life: number;
  readonly damage: number;
  readonly tiles: readonly { readonly x: number; readonly y: number; readonly left: number }[];
  /** Cinderpath only (specs/018-fusions contracts/debug-api.md): ticks between burns. */
  readonly interval?: number;
}

export function emberstepSummary(p: Holder, slot: WeaponSlot): EmberstepSummary {
  const summary: EmberstepSummary = {
    kind: 'emberstep',
    cooldown: slot.timer,
    half: emberstepHalf(p, slot),
    life: emberstepLife(p, slot),
    damage: emberstepDamage(p, slot),
    tiles: Object.freeze(
      slot.embers.map((tile) => Object.freeze({ x: tile.x, y: tile.y, left: tile.left })),
    ),
  };
  return slot.item === 'cinderpath' ? { ...summary, interval: emberstepTicks(p, slot) } : summary;
}
