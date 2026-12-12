import { BOLT_RANGE, BOLT_SPEED, SPREAD_TURNS, TARGET_HALF } from './balance';
import { touches } from './collision';
import { defeatBoss } from './bosses';
import { ENEMY_STATS, isBoss } from './enemies';
import { recordEvent } from './events';
import { fireEmberstep } from './emberstep';
import { dropGem } from './gems';
import { contactGrowth } from './growth';
import { fireHopwire } from './hopwire';
import { baseWeapon } from './items';
import { bulwarkOn } from './skills';
import { endSkillEffect } from './skillStep';
import { fireSkimmer } from './skimmer';
import { fireTagalong } from './tagalong';
import { fireStamper } from './stamper';
import { fireSwath } from './swath';
import {
  boltDamage,
  boltHalf,
  rivetPierceShare,
  boltsPerShot,
  boltTicks,
  rivetPierce,
  rivetsPerShot,
  contactFactor,
  maxHealth,
  regenPerTick,
} from './stats';
import type { Enemy, Player, RunState, WeaponSlot } from './types';
import { firePulse, fireSatellites } from './weapons';

function isLiving(player: Player): boolean {
  return player.health > 0;
}

/** Nearest living player to (x, y) by squared distance; ties go to the lowest id. */
function nearestLivingPlayer(players: readonly Player[], x: number, y: number): Player | undefined {
  let best: Player | undefined;
  let bestDistance = 0;
  for (const player of players) {
    if (!isLiving(player)) continue;
    const dx = player.x - x;
    const dy = player.y - y;
    const distance = dx * dx + dy * dy;
    if (best === undefined || distance < bestDistance) {
      best = player;
      bestDistance = distance;
    }
  }
  return best;
}

/** Whether (x, y) lies inside the target square centred on `player`. */
export function inTargetSquare(player: Player, x: number, y: number): boolean {
  return Math.abs(x - player.x) <= TARGET_HALF && Math.abs(y - player.y) <= TARGET_HALF;
}

/**
 * Bolt's targets for `player`: up to `count` enemies whose centre is inside the player's target
 * square, nearest first (squared distance; ties go to the lowest id, since enemies are kept in id
 * order).
 */
export function findTargets(state: RunState, player: Player, count: number): Enemy[] {
  const targets: Enemy[] = [];
  const distances: number[] = [];
  for (const enemy of state.enemies) {
    if (!inTargetSquare(player, enemy.x, enemy.y)) continue;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const distance = dx * dx + dy * dy;
    // Insert after every enemy at the same or a smaller distance (keeps the lower id first).
    let at = targets.length;
    while (at > 0 && distances[at - 1]! > distance) at -= 1;
    if (at >= count) continue;
    targets.splice(at, 0, enemy);
    distances.splice(at, 0, distance);
    if (targets.length > count) {
      targets.pop();
      distances.pop();
    }
  }
  return targets;
}

/**
 * Every regular enemy walks its kind's speed toward the nearest living player, at most up to its
 * centre; collisions later in the tick stop it against the hero's body (specs/006-collisions R2).
 * Bosses move in `stepBosses` (specs/019-bosses-anvil research.md R7).
 */
export function moveEnemies(state: RunState): void {
  for (const enemy of state.enemies) {
    if (isBoss(enemy)) continue;
    const target = nearestLivingPlayer(state.players, enemy.x, enemy.y);
    if (target === undefined) return;
    const speed = ENEMY_STATS[enemy.kind].speed;
    const dx = target.x - enemy.x;
    const dy = target.y - enemy.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= speed) {
      enemy.x = target.x;
      enemy.y = target.y;
    } else {
      enemy.x += (dx / distance) * speed;
      enemy.y += (dy / distance) * speed;
    }
  }
}

export function overlaps(
  ax: number,
  ay: number,
  aHalf: number,
  bx: number,
  by: number,
  bHalf: number,
) {
  const reach = aHalf + bHalf;
  return Math.abs(ax - bx) < reach && Math.abs(ay - by) < reach;
}

/**
 * Removes the enemy at `index` in `state.enemies`, counts the kill, records `defeat` for `player`
 * and drops a gem where it stood; a boss drops no gem and is handed to `defeatBoss`
 * (specs/019-bosses-anvil research.md R8).
 */
export function defeatEnemy(state: RunState, index: number, player: number): void {
  const [enemy] = state.enemies.splice(index, 1);
  if (enemy === undefined) return;
  state.kills += 1;
  recordEvent(state, 'defeat', player, enemy.kind);
  if (isBoss(enemy)) defeatBoss(state, enemy);
  else dropGem(state, enemy.x, enemy.y);
}

/**
 * A fallen holder's Skimmer tiles in flight (specs/011-new-weapons-1 FR-003) and Emberstep tiles
 * (specs/012-new-weapons-2 research.md R4) are gone; shared by contact damage and boss attacks.
 */
export function dropFallenTiles(player: Player): void {
  for (const slot of player.build.weapons) {
    slot.tiles = [];
    slot.embers = [];
  }
}

/**
 * Bolts fly straight; a Bolt is removed when it reaches `BOLT_RANGE` or leaves its owner's target
 * square. Each tick it hits at most one enemy: the first by id that overlaps it (at its kind's half)
 * and that it has not hit yet, for its owner's Bolt damage at hit time (from the owner's Bolt or
 * Rivetstorm slot); each hit takes one off its `pierce`, and it is removed at 0 (a Bolt after its
 * first hit, a Rivetstorm rivet after `pierce` different enemies, specs/018-fusions research.md R6).
 * An enemy at 0 health is removed, counted as a kill and drops a gem where it stood.
 */
export function updateBolts(state: RunState): void {
  const remaining = [];
  for (const bolt of state.bolts) {
    bolt.x += bolt.dx * BOLT_SPEED;
    bolt.y += bolt.dy * BOLT_SPEED;
    bolt.travelled += BOLT_SPEED;
    const owner = state.players[bolt.owner];
    if (bolt.travelled >= BOLT_RANGE || owner === undefined) continue;
    if (!inTargetSquare(owner, bolt.x, bolt.y)) continue;

    const half = boltHalf(owner);
    const hitIndex = state.enemies.findIndex(
      (enemy) =>
        !bolt.hit.includes(enemy.id) &&
        overlaps(bolt.x, bolt.y, half, enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half),
    );
    const hit = state.enemies[hitIndex];
    if (hit === undefined) {
      remaining.push(bolt);
      continue;
    }
    // A rivet's hits after its first deal Rivetstorm's pierce share (research.md R6).
    const share = bolt.hit.length > 0 ? rivetPierceShare() : 1;
    bolt.hit.push(hit.id);
    bolt.pierce -= 1;
    if (bolt.pierce > 0) remaining.push(bolt);
    hit.health -= boltDamage(owner) * share;
    if (hit.health <= 0) defeatEnemy(state, hitIndex, owner.id);
    else recordEvent(state, 'hit', owner.id, hit.kind);
  }
  state.bolts = remaining;
}

function unitDirection(dx: number, dy: number): { x: number; y: number } {
  const distance = Math.sqrt(dx * dx + dy * dy);
  // An enemy standing exactly on the hero gets a Bolt that starts overlapping it; any direction works.
  return distance > 0 ? { x: dx / distance, y: dy / distance } : { x: 1, y: 0 };
}

/**
 * Bolt: counts down its slot's timer; at 0 it fires, if it has a target, one shot of
 * `boltsPerShot` Bolts and resets the timer to `boltTicks`. Bolt `i` aims at the `i`-th
 * nearest enemy in the target square; Bolts beyond the enemies there aim at the nearest one, turned by
 * the entries of `SPREAD_TURNS` in order. Without a target it waits at 0. Rivetstorm fires the same
 * way `rivetsPerShot` rivets that each pierce `rivetPierce` enemies (specs/018-fusions R6).
 */
function fireBolt(state: RunState, player: Player, slot: WeaponSlot): void {
  if (slot.timer > 0) slot.timer -= 1;
  if (slot.timer > 0) return;
  const rivet = slot.item === 'rivetstorm';
  const count = rivet ? rivetsPerShot(player, slot) : boltsPerShot(player, slot);
  const pierce = rivetPierce(slot);
  const targets = findTargets(state, player, count);
  const nearest = targets[0];
  if (nearest === undefined) return;
  const main = unitDirection(nearest.x - player.x, nearest.y - player.y);
  for (let i = 0; i < count; i++) {
    const target = targets[i];
    const turn = SPREAD_TURNS[i - targets.length];
    let direction = main;
    if (target !== undefined) {
      direction = unitDirection(target.x - player.x, target.y - player.y);
    } else if (turn !== undefined) {
      direction = {
        x: main.x * turn.cos - main.y * turn.sin,
        y: main.x * turn.sin + main.y * turn.cos,
      };
    }
    state.bolts.push({
      id: state.nextId,
      owner: player.id,
      x: player.x,
      y: player.y,
      px: player.x,
      py: player.y,
      dx: direction.x,
      dy: direction.y,
      travelled: 0,
      pierce,
      hit: [],
      rivet,
    });
    state.nextId += 1;
  }
  slot.timer = boltTicks(player, slot);
  recordEvent(state, 'fire', player.id);
}

/**
 * Each living player, in id order, uses each weapon of its build in slot order, each with its own
 * timer and state (specs/009-build-slots data-model.md, tick order step 6). An enemy one weapon
 * defeats is removed before the next weapon acts.
 */
export function fireWeapons(state: RunState): void {
  for (const player of state.players) {
    if (!isLiving(player)) continue;
    for (const slot of player.build.weapons) {
      // A fused form is stepped by its base weapon's module (specs/018-fusions research.md R1).
      const weapon = baseWeapon(slot.item);
      switch (weapon) {
        case 'bolt':
          fireBolt(state, player, slot);
          break;
        case 'pulse':
          firePulse(state, player, slot);
          break;
        case 'satellites':
          fireSatellites(state, player, slot);
          break;
        case 'hopwire':
          fireHopwire(state, player, slot);
          break;
        case 'stamper':
          fireStamper(state, player, slot);
          break;
        case 'skimmer':
          fireSkimmer(state, player, slot);
          break;
        case 'swath':
          fireSwath(state, player, slot);
          break;
        case 'emberstep':
          fireEmberstep(state, player, slot);
          break;
        case 'tagalong':
          fireTagalong(state, player, slot);
          break;
        default: {
          const unknown: never = weapon;
          throw new Error(`unknown weapon ${String(unknown)}`);
        }
      }
    }
  }
}

/**
 * Each living player loses, for every enemy touching its hero's body (overlapping it or within
 * CONTACT_MARGIN, see `touches`), that kind's contact damage times `contactGrowth` times its
 * hero's contact factor (floored at 0), unless invulnerable or under Bulwark; a hero whose health went
 * down records `hurt` once. The living heroes are counted once, before the loop, so a hero that falls
 * here changes the growth only from the next tick (specs/030-harder-runs FR-001).
 */
export function applyContactDamage(state: RunState): void {
  if (state.invulnerable) return;
  const growth = contactGrowth(state.tick, state.players.filter(isLiving).length);
  for (const player of state.players) {
    if (!isLiving(player) || bulwarkOn(player)) continue;
    const factor = contactFactor(player);
    let damage = 0;
    for (const enemy of state.enemies) {
      if (touches(player, enemy)) {
        damage += ENEMY_STATS[enemy.kind].contactDamage * growth * factor;
      }
    }
    const health = Math.max(0, player.health - damage);
    if (health < player.health) recordEvent(state, 'hurt', player.id);
    player.health = health;
    if (health <= 0) {
      dropFallenTiles(player);
      endSkillEffect(player);
    }
  }
}

/** Every living player with a positive `regenPerTick` (Brick's passive) regains it, up to its maximum health. */
export function applyRegeneration(state: RunState): void {
  for (const player of state.players) {
    const regen = regenPerTick(player);
    if (!isLiving(player) || regen <= 0) continue;
    player.health = Math.min(maxHealth(player), player.health + regen);
  }
}
