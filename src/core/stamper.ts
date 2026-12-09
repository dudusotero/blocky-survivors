import { STAMPER_FALL_TICKS } from './balance';
import { defeatEnemy, inTargetSquare, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import { nextInt } from './rng';
import { stamperBlocks, stamperDamage, stamperHalf, stamperTicks, type Holder } from './stats';
import type { FallingBlock, Player, RunState, WeaponSlot } from './types';

/**
 * Lands one block on its mark: every enemy overlapping its impact square (in id order) takes the
 * damage once; a defeated enemy is removed, counted and drops a gem (`defeat`), a survivor records
 * `hit`.
 */
function land(state: RunState, player: Player, block: FallingBlock, half: number, damage: number) {
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    if (!overlaps(block.x, block.y, half, enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)) {
      index += 1;
      continue;
    }
    enemy.health -= damage;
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
    const falling: FallingBlock[] = [];
    for (const block of slot.blocks) {
      block.landsIn -= 1;
      if (block.landsIn > 0) falling.push(block);
      else land(state, player, block, half, damage);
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
}

export function stamperSummary(p: Holder, slot: WeaponSlot): StamperSummary {
  return {
    kind: 'stamper',
    cooldown: slot.timer,
    blocks: stamperBlocks(p, slot),
    half: stamperHalf(p, slot),
    damage: stamperDamage(p, slot),
    falling: Object.freeze(slot.blocks.map((block) => Object.freeze({ ...block }))),
  };
}
