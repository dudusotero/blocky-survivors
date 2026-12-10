import { STAMPER_FALL_TICKS } from './balance';
import { defeatEnemy, inTargetSquare, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import { nextInt } from './rng';
import {
  quakeShock,
  quakeWideHalf,
  stamperBlocks,
  stamperDamage,
  stamperHalf,
  stamperTicks,
  type Holder,
} from './stats';
import type { FallingBlock, Player, RunState, WeaponSlot } from './types';

/** Quakeblock's wide square (specs/018-fusions research.md R10): its half side and damage share. */
interface Wide {
  readonly half: number;
  readonly shock: number;
}

/**
 * Lands one block on its mark: every enemy overlapping its impact square (in id order) takes the
 * damage once; with `wide` (Quakeblock), every other enemy overlapping the wide square takes `shock`
 * times the damage once. A defeated enemy is removed, counted and drops a gem (`defeat`), a survivor
 * records `hit`.
 */
function land(
  state: RunState,
  player: Player,
  block: FallingBlock,
  half: number,
  damage: number,
  wide: Wide | null,
) {
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    const enemyHalf = ENEMY_STATS[enemy.kind].half;
    let dealt = 0;
    if (overlaps(block.x, block.y, half, enemy.x, enemy.y, enemyHalf)) dealt = damage;
    else if (wide !== null && overlaps(block.x, block.y, wide.half, enemy.x, enemy.y, enemyHalf)) {
      dealt = damage * wide.shock;
    }
    if (dealt === 0) {
      index += 1;
      continue;
    }
    enemy.health -= dealt;
    if (enemy.health <= 0) {
      defeatEnemy(state, index, player.id);
      continue;
    }
    recordEvent(state, 'hit', player.id, enemy.kind);
    index += 1;
  }
}

/**
 * Stamper (specs/011-new-weapons-1 research.md R5). First the falling blocks: each one's `landsIn`
 * drops by 1 and a block at 0 lands on its mark and is removed (it does not follow its enemy and
 * still lands when that enemy is gone). Then the timer counts down like Bolt's and waits at 0 until
 * an enemy's centre is inside the holder's target square; at 0 it drops: `stamperBlocks` different
 * enemies among those (fewer when there are fewer) are drawn with the run's generator by a partial
 * Fisher–Yates over them in id order, each chosen centre becomes a block falling for
 * `STAMPER_FALL_TICKS`, one `fire` is recorded and the timer resets.
 */
export function fireStamper(state: RunState, player: Player, slot: WeaponSlot): void {
  if (slot.blocks.length > 0) {
    const half = stamperHalf(player, slot);
    const damage = stamperDamage(player, slot);
    const wideHalf = quakeWideHalf(player, slot);
    const shock = quakeShock(slot);
    const wide = wideHalf === null || shock === null ? null : { half: wideHalf, shock };
    const falling: FallingBlock[] = [];
    for (const block of slot.blocks) {
      block.landsIn -= 1;
      if (block.landsIn > 0) falling.push(block);
      else land(state, player, block, half, damage, wide);
    }
    slot.blocks = falling;
  }
  if (slot.timer > 0) slot.timer -= 1;
  if (slot.timer > 0) return;
  const candidates = state.enemies.filter((enemy) => inTargetSquare(player, enemy.x, enemy.y));
  if (candidates.length === 0) return;
  const count = Math.min(stamperBlocks(player, slot), candidates.length);
  for (let i = 0; i < count; i += 1) {
    const j = i + nextInt(state.rng, candidates.length - i);
    const chosen = candidates[j]!;
    candidates[j] = candidates[i]!;
    candidates[i] = chosen;
    slot.blocks.push({ x: chosen.x, y: chosen.y, landsIn: STAMPER_FALL_TICKS });
  }
  recordEvent(state, 'fire', player.id);
  slot.timer = stamperTicks(player, slot);
}

/** Stamper's line of the debug snapshot's `weapons` (specs/011-new-weapons-1 contracts/debug-api.md). */
export interface StamperSummary {
  readonly kind: 'stamper';
  readonly cooldown: number;
  readonly blocks: number;
  readonly half: number;
  readonly damage: number;
  readonly falling: readonly FallingBlock[];
  /** Quakeblock only (specs/018-fusions contracts/debug-api.md): half side of the wide square. */
  readonly wideHalf?: number;
  /** Quakeblock only: damage share of a hit in the wide square only. */
  readonly shock?: number;
}

export function stamperSummary(p: Holder, slot: WeaponSlot): StamperSummary {
  const summary: StamperSummary = {
    kind: 'stamper',
    cooldown: slot.timer,
    blocks: stamperBlocks(p, slot),
    half: stamperHalf(p, slot),
    damage: stamperDamage(p, slot),
    falling: Object.freeze(slot.blocks.map((block) => Object.freeze({ ...block }))),
  };
  const wideHalf = quakeWideHalf(p, slot);
  const shock = quakeShock(slot);
  return wideHalf === null || shock === null ? summary : { ...summary, wideHalf, shock };
}
