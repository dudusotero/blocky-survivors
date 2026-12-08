import {
  BOLT_HALF,
  BRICK_DAMAGE_TAKEN,
  BRICK_REGEN,
  BOLT_RANGE,
  BOLT_SPEED,
  CUBE_CONTACT_DAMAGE,
  CUBE_HALF,
  CUBE_SPEED,
  SPREAD_TURNS,
  TARGET_HALF,
} from './balance';
import { dropGem } from './gems';
import { HERO_STATS } from './heroes';
import type { Cube, Player, RunState } from './types';
import { boltCooldown, boltDamage, boltsPerShot, heroHalf, maxHealth } from './upgrades';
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
function inTargetSquare(player: Player, x: number, y: number): boolean {
  return Math.abs(x - player.x) <= TARGET_HALF && Math.abs(y - player.y) <= TARGET_HALF;
}

/**
 * Bolt's targets for `player`: up to `count` Cubes whose centre is inside the player's target square,
 * nearest first (squared distance; ties go to the lowest id, since Cubes are kept in id order).
 */
export function findTargets(state: RunState, player: Player, count: number): Cube[] {
  const targets: Cube[] = [];
  const distances: number[] = [];
  for (const cube of state.cubes) {
    if (!inTargetSquare(player, cube.x, cube.y)) continue;
    const dx = cube.x - player.x;
    const dy = cube.y - player.y;
    const distance = dx * dx + dy * dy;
    // Insert after every Cube at the same or a smaller distance (keeps the lower id first).
    let at = targets.length;
    while (at > 0 && distances[at - 1]! > distance) at -= 1;
    if (at >= count) continue;
    targets.splice(at, 0, cube);
    distances.splice(at, 0, distance);
    if (targets.length > count) {
      targets.pop();
      distances.pop();
    }
  }
  return targets;
}

/** Every Cube walks `CUBE_SPEED` toward the nearest living player, stopping on its centre. */
export function moveCubes(state: RunState): void {
  for (const cube of state.cubes) {
    const target = nearestLivingPlayer(state.players, cube.x, cube.y);
    if (target === undefined) return;
    const dx = target.x - cube.x;
    const dy = target.y - cube.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= CUBE_SPEED) {
      cube.x = target.x;
      cube.y = target.y;
    } else {
      cube.x += (dx / distance) * CUBE_SPEED;
      cube.y += (dy / distance) * CUBE_SPEED;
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

/** Removes the Cube at `index` in `state.cubes`, counts the kill and drops a gem where it stood. */
export function defeatCube(state: RunState, index: number): void {
  const [cube] = state.cubes.splice(index, 1);
  if (cube === undefined) return;
  state.kills += 1;
  dropGem(state, cube.x, cube.y);
}

/**
 * Bolts fly straight; a Bolt is removed when it reaches `BOLT_RANGE`, leaves its owner's target
 * square, or hits a Cube (the first overlapping one by id) for its owner's Bolt damage. A Cube at
 * 0 health is removed, counted as a kill and drops a gem where it stood.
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

    const hitIndex = state.cubes.findIndex((cube) =>
      overlaps(bolt.x, bolt.y, BOLT_HALF, cube.x, cube.y, CUBE_HALF),
    );
    const hit = state.cubes[hitIndex];
    if (hit === undefined) {
      remaining.push(bolt);
      continue;
    }
    hit.health -= boltDamage(owner);
    if (hit.health <= 0) defeatCube(state, hitIndex);
  }
  state.bolts = remaining;
}

function unitDirection(dx: number, dy: number): { x: number; y: number } {
  const distance = Math.sqrt(dx * dx + dy * dy);
  // A Cube standing exactly on the hero gets a Bolt that starts overlapping it; any direction works.
  return distance > 0 ? { x: dx / distance, y: dy / distance } : { x: 1, y: 0 };
}

/**
 * Bolt (Dash): counts down its cooldown; at 0 it fires, if it has a target, one shot
 * of `boltsPerShot` Bolts and resets the cooldown to `boltCooldown`. Bolt `i` aims at the `i`-th
 * nearest Cube in the target square; Bolts beyond the Cubes there aim at the nearest one, turned by
 * the entries of `SPREAD_TURNS` in order. Without a target it waits at 0.
 */
function fireBolt(state: RunState, player: Player): void {
  if (player.cooldown > 0) player.cooldown -= 1;
  if (player.cooldown > 0) return;
  const count = boltsPerShot(player);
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
    });
    state.nextId += 1;
  }
  player.cooldown = boltCooldown(player);
}

/** Each living player, in id order, uses its hero's weapon (data-model.md, tick order step 6). */
export function fireWeapons(state: RunState): void {
  for (const player of state.players) {
    if (!isLiving(player)) continue;
    const weapon = HERO_STATS[player.hero].weapon;
    if (weapon === 'bolt') fireBolt(state, player);
    else if (weapon === 'pulse') firePulse(state, player);
    else fireSatellites(state, player);
  }
}

/** Share of contact damage a hero takes: Brick's armor. */
function contactFactor(player: Player): number {
  return player.hero === 'brick' ? BRICK_DAMAGE_TAKEN : 1;
}

/**
 * Each living player loses `CUBE_CONTACT_DAMAGE` times its hero's contact factor per Cube touching
 * its hero's body (floored at 0), unless invulnerable.
 */
export function applyContactDamage(state: RunState): void {
  if (state.invulnerable) return;
  for (const player of state.players) {
    if (!isLiving(player)) continue;
    const half = heroHalf(player);
    let touching = 0;
    for (const cube of state.cubes) {
      if (overlaps(player.x, player.y, half, cube.x, cube.y, CUBE_HALF)) touching += 1;
    }
    player.health = Math.max(
      0,
      player.health - touching * CUBE_CONTACT_DAMAGE * contactFactor(player),
    );
  }
}

/** Brick's passive: a living Brick regains `BRICK_REGEN` per tick, up to its maximum health. */
export function applyRegeneration(state: RunState): void {
  for (const player of state.players) {
    if (!isLiving(player) || player.hero !== 'brick') continue;
    player.health = Math.min(maxHealth(player), player.health + BRICK_REGEN);
  }
}
