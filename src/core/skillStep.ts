import { BULWARK_PUSH, ZIP_DISTANCE } from './balance';
import { pushAway, pushFrom, touches } from './collision';
import { isBoss } from './enemies';
import { recordEvent } from './events';
import { bulwarkOn, SKILL_STATS } from './skills';
import { slotInterval } from './stats';
import type { InputCommand, Player, RunState } from './types';

/**
 * The steps of the heroes' skills: what changes the run state (specs/029-hero-skills research.md
 * R2 to R6). The constants and predicates are in `skills.ts`.
 */

/**
 * Uses `player`'s skill if its recharge is over: sets effect and recharge in full and records one
 * event with the skill's name. The caller makes sure the hero lives. Returns whether the skill moved
 * the hero, which then replaces its walk in this tick.
 */
export function useSkill(state: RunState, player: Player, command: InputCommand): boolean {
  if (player.skill !== undefined && player.skill.recharge > 0) return false;
  const { name, effectTicks, rechargeTicks } = SKILL_STATS[player.hero];
  player.skill = { effect: effectTicks, recharge: rechargeTicks };
  recordEvent(state, name, player.id);
  if (name === 'overclock') cutTimers(player);
  if (name !== 'zip') return false;
  zip(player, command);
  return true;
}

/**
 * At the start of Overclock a running weapon timer is cut to at most the weapon's new interval, so
 * the speed-up shows at once (R6); at its end the timers are left alone.
 */
function cutTimers(player: Player): void {
  for (const slot of player.build.weapons) {
    slot.timer = Math.min(slot.timer, slotInterval(player, slot));
  }
}

/**
 * Zip (R4): Dash jumps `ZIP_DISTANCE` along the tick's move, or along its facing without one, at the
 * full distance however far the stick is tilted. Nothing on the way counts; the collisions later in
 * the tick move what stands at the landing place.
 */
function zip(player: Player, { moveX, moveY }: InputCommand): void {
  const { x, y } = moveX === 0 && moveY === 0 ? player.facing : { x: moveX, y: moveY };
  const length = Math.sqrt(x * x + y * y);
  player.x += (x / length) * ZIP_DISTANCE;
  player.y += (y / length) * ZIP_DISTANCE;
}

/**
 * Right after the collisions of a tick: each living Brick under Bulwark, in id order, pushes every
 * regular enemy touching it `BULWARK_PUSH` straight away from its centre, without damage, as a Pulse
 * pushes (R5). A boss is not pushed.
 */
export function pushFromBulwark(state: RunState): void {
  for (const player of state.players) {
    if (!bulwarkOn(player)) continue;
    const pushes = state.enemies
      .filter((enemy) => !isBoss(enemy) && touches(player, enemy))
      .map((enemy) => pushFrom(player, enemy));
    if (pushes.length > 0) pushAway(state, pushes, BULWARK_PUSH);
  }
}

/** Ends the running effect of a hero that falls; its recharge goes on counting (R5). */
export function endSkillEffect(player: Player): void {
  if (player.skill !== undefined) player.skill.effect = 0;
}

/** At the end of an ordinary tick, the one of the use included, every countdown loses one tick (R2). */
export function countSkills(state: RunState): void {
  for (const { skill } of state.players) {
    if (skill === undefined) continue;
    skill.effect = Math.max(0, skill.effect - 1);
    skill.recharge = Math.max(0, skill.recharge - 1);
  }
}
