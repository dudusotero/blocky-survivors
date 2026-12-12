import { MERGE_INTERVAL, MOVE_AXIS_MAX, SPAWN_FIRST_TICK } from './balance';
import { firstBoss, stepBosses, stepBurns, updateBossSchedule, updateChests } from './bosses';
import {
  applyContactDamage,
  applyRegeneration,
  dropFallenTiles,
  fireWeapons,
  moveEnemies,
  updateBolts,
} from './combat';
import { crowdFactor, resolveCollisions } from './collision';
import { recordEvent, resetStepData } from './events';
import { mergeGems, updateGems } from './gems';
import { HERO_STATS } from './heroes';
import { applyChoices, drawOffers, giveItem, startBuild } from './offers';
import { createRng } from './rng';
import { updateReviving } from './revive';
import { countSkills, endSkillEffect, pushFromBulwark, useSkill } from './skillStep';
import { recycleEnemies, spawnEnemies } from './spawn';
import {
  EMPTY_COMMAND,
  type InputCommand,
  type Player,
  type RunConfig,
  type RunState,
} from './types';
import { heroSpeed, maxHealth } from './stats';
import { topLevel } from './items';

/**
 * A fresh run: one player per entry of `config.heroes` (id = index) at (0, 0) at level 1, its build
 * holding the hero's own weapon at level 1 in weapon slot 1 and then `config.startItems` (an item
 * already held gets the given level; a level outside 1..top or a full slot kind is skipped), with
 * full health; no enemies, tick 0. Every player has the same fields whatever its hero. Test mode's
 * `config.down` starts those players down (health 0, not away), unless it lists every player
 * (specs/022-coop-revive-four research.md R12).
 */
export function createRun(config: RunConfig): RunState {
  const count = config.heroes.length;
  const down = new Set(
    (config.down ?? []).filter((id) => Number.isInteger(id) && id >= 0 && id < count),
  );
  const startsDown = down.size < count ? down : new Set<number>();
  const players: Player[] = config.heroes.map((hero, id) => {
    const build = startBuild(hero, HERO_STATS[hero].weapon);
    for (const { item, level } of config.startItems ?? []) {
      if (Number.isInteger(level) && level >= 1 && level <= topLevel(item)) {
        giveItem({ hero, build }, item, level);
      }
    }
    return {
      id,
      hero,
      x: 0,
      y: 0,
      px: 0,
      py: 0,
      crowd: 1,
      facing: { x: 1, y: 0 },
      health: startsDown.has(id) ? 0 : maxHealth({ hero, build }),
      level: 1,
      xp: 0,
      build,
      offersOwed: 0,
      offer: null,
      autoBreather: false,
      chestsOwed: 0,
      offerSource: null,
      revive: 0,
      away: false,
    };
  });
  return {
    tick: 0,
    phase: 'running',
    endReason: null,
    seed: config.seed >>> 0,
    invulnerable: config.invulnerable,
    rng: createRng(config.seed),
    nextId: 1,
    nextSpawnTick: SPAWN_FIRST_TICK,
    players,
    enemies: [],
    bolts: [],
    gems: [],
    kills: 0,
    events: [],
    merges: [],
    bosses: [],
    warnings: [],
    burns: [],
    bossNext: firstBoss(config),
    chests: [],
    bossesDefeated: 0,
  };
}

/**
 * Moves living players by their command; every direction shares the player's top `heroSpeed`,
 * scaled by the crowd speed factor counted before the move and kept as `player.crowd` (1 for a
 * still or fallen player; specs/006-collisions/research.md R5). A non-zero move also becomes the
 * player's `facing` (specs/011-new-weapons-1 research.md R6). A command with `skill: true` first
 * uses the hero's skill, if it is ready; a Zip replaces the walk and leaves `crowd` at 1
 * (specs/029-hero-skills research.md R2).
 */
function movePlayers(state: RunState, commands: readonly InputCommand[]): void {
  for (const player of state.players) {
    player.crowd = 1;
    if (player.health <= 0) continue;
    const command = commands[player.id] ?? EMPTY_COMMAND;
    const jumped = command.skill === true && useSkill(state, player, command);
    const { moveX, moveY } = command;
    if (moveX === 0 && moveY === 0) continue;
    player.facing = { x: moveX, y: moveY };
    if (jumped) continue;
    player.crowd = crowdFactor(state, player, moveX, moveY);
    const length = Math.sqrt(moveX * moveX + moveY * moveY);
    const scale = (heroSpeed(player) * player.crowd) / Math.max(MOVE_AXIS_MAX, length);
    player.x += moveX * scale;
    player.y += moveY * scale;
  }
}

function copyPreviousPositions(state: RunState): void {
  for (const entity of state.players) {
    entity.px = entity.x;
    entity.py = entity.y;
  }
  for (const entity of state.enemies) {
    entity.px = entity.x;
    entity.py = entity.y;
  }
  for (const entity of state.bolts) {
    entity.px = entity.x;
    entity.py = entity.y;
  }
  for (const entity of state.gems) {
    entity.px = entity.x;
    entity.py = entity.y;
  }
}

/**
 * Advances the run by one tick, consuming one command per player (indexed by player id; a missing
 * command counts as no input). Mutates `state`. Steps in this order (specs/010-give-up/data-model.md,
 * step order):
 *
 * 1. Once the run is over nothing changes, choices and give-up requests included.
 * 1b. With more than one player, every step (give-up, decision or ordinary) first marks each
 *    player whose command has `giveUp: true` away (revive progress 0) and every other player not
 *    away (specs/022-coop-revive-four research.md R2).
 * 2. When every living player's command has `giveUp: true` the call is a give-up step: every
 *    pending offer is cleared, the run ends with `endReason = 'gaveUp'` and the only event is
 *    `gameOver`; the tick and every other field stay as they were. With one player this is the
 *    player's own request. A request from a down player is ignored.
 * 2b. When only some living players ask (co-op, specs/021-online-coop data-model.md, step order),
 *    the step's events start empty and each asker is down: health 0, its offers (pending and owed)
 *    and owed chests dropped, its fallen tiles gone. The call then goes on below as a decision step
 *    or an ordinary tick, and returns true.
 * 3. While any player has a pending offer the call is a decision step instead: valid `choice` values
 *    are applied and nothing else changes, the tick included (specs/002-xp-levels data-model.md); a
 *    choice of Breather from a Breather-alone offer with `autoBreather: true` also turns that
 *    player's auto-pick setting on (specs/014-auto-pick-breather data-model.md, step order).
 * 4. Otherwise an ordinary tick; after the tick count rises, a merge pass joins ripe waiting gems
 *    when the count is a multiple of `MERGE_INTERVAL` (specs/015-merging-gems data-model.md, step
 *    order); with more than one player, down heroes gather revive progress after contact damage and
 *    regeneration (`updateReviving`, specs/022-coop-revive-four research.md R1), so a decision step
 *    leaves it as it is; then the countdowns of used skills drop by 1 (`countSkills`,
 *    specs/029-hero-skills research.md R2); when every hero's health reaches zero the run ends with
 *    `endReason = 'died'`.
 *
 * Returns whether this call replaced `state.events` (and `state.merges` with them): true after a tick, a give-up step, a partial
 * give-up or a decision step that applied a choice; false when the run is over or a decision step had no valid choice (the
 * state is then unchanged).
 */
export function stepRun(state: RunState, commands: readonly InputCommand[]): boolean {
  if (state.phase === 'over') return false;
  if (state.players.length > 1) {
    for (const player of state.players) {
      player.away = commands[player.id]?.giveUp === true;
      if (player.away) player.revive = 0;
    }
  }
  const living = state.players.filter((player) => player.health > 0);
  const askers = living.filter((player) => commands[player.id]?.giveUp === true);
  if (askers.length > 0 && askers.length === living.length) {
    resetStepData(state);
    for (const player of state.players) {
      player.offer = null;
      player.offerSource = null;
    }
    state.phase = 'over';
    state.endReason = 'gaveUp';
    recordEvent(state, 'gameOver', -1);
    return true;
  }
  if (askers.length > 0) {
    // Partial give-up (specs/021-online-coop research.md R8): the askers are down and the step goes on.
    resetStepData(state);
    for (const player of askers) {
      player.health = 0;
      player.offer = null;
      player.offerSource = null;
      player.offersOwed = 0;
      player.chestsOwed = 0;
      dropFallenTiles(player);
      endSkillEffect(player);
    }
    if (state.players.some((player) => player.offer !== null)) {
      applyChoices(state, commands);
      return true;
    }
  } else if (state.players.some((player) => player.offer !== null)) {
    return applyChoices(state, commands);
  }
  resetStepData(state);
  copyPreviousPositions(state);
  movePlayers(state, commands);
  updateBossSchedule(state);
  spawnEnemies(state);
  moveEnemies(state);
  stepBosses(state);
  stepBurns(state);
  recycleEnemies(state);
  resolveCollisions(state);
  pushFromBulwark(state);
  updateBolts(state);
  fireWeapons(state);
  applyContactDamage(state);
  applyRegeneration(state);
  updateReviving(state);
  countSkills(state);
  updateGems(state);
  updateChests(state);
  state.tick += 1;
  if (state.tick % MERGE_INTERVAL === 0) mergeGems(state);
  if (state.players.every((player) => player.health <= 0)) {
    state.phase = 'over';
    state.endReason = 'died';
    recordEvent(state, 'gameOver', -1);
  }
  if (state.phase === 'running') drawOffers(state);
  return true;
}
