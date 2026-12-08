import {
  BOLT_COOLDOWN,
  BOLT_DAMAGE,
  BOLT_HALF,
  BOLT_RANGE,
  BOLT_SPEED,
  CUBE_CONTACT_DAMAGE,
  CUBE_HALF,
  CUBE_SPEED,
  HERO_HALF,
  TARGET_HALF,
} from './balance';
import type { Cube, Player, RunState } from './types';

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
 * Bolt's target for `player`: the nearest Cube whose centre is inside the player's target square
 * (squared distance; ties go to the lowest id, since Cubes are kept in id order).
 */
export function findTarget(state: RunState, player: Player): Cube | undefined {
  let best: Cube | undefined;
  let bestDistance = 0;
  for (const cube of state.cubes) {
    if (!inTargetSquare(player, cube.x, cube.y)) continue;
    const dx = cube.x - player.x;
    const dy = cube.y - player.y;
    const distance = dx * dx + dy * dy;
    if (best === undefined || distance < bestDistance) {
      best = cube;
      bestDistance = distance;
    }
  }
  return best;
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

function overlaps(ax: number, ay: number, aHalf: number, bx: number, by: number, bHalf: number) {
  const reach = aHalf + bHalf;
  return Math.abs(ax - bx) < reach && Math.abs(ay - by) < reach;
}

/**
 * Bolts fly straight; a Bolt is removed when it reaches `BOLT_RANGE`, leaves its owner's target
 * square, or hits a Cube (the first overlapping one by id). A Cube at 0 health is removed and
 * counted as a kill.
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
    hit.health -= BOLT_DAMAGE;
    if (hit.health <= 0) {
      state.cubes.splice(hitIndex, 1);
      state.kills += 1;
    }
  }
  state.bolts = remaining;
}

/**
 * Each living player's Bolt counts down its cooldown; at 0 it fires at its target, if any, and
 * resets the cooldown. Without a target it waits at 0.
 */
export function fireWeapons(state: RunState): void {
  for (const player of state.players) {
    if (!isLiving(player)) continue;
    if (player.cooldown > 0) player.cooldown -= 1;
    if (player.cooldown > 0) continue;
    const target = findTarget(state, player);
    if (target === undefined) continue;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    // A Cube standing exactly on the hero gets a Bolt that starts overlapping it; any direction works.
    const dirX = distance > 0 ? dx / distance : 1;
    const dirY = distance > 0 ? dy / distance : 0;
    state.bolts.push({
      id: state.nextId,
      owner: player.id,
      x: player.x,
      y: player.y,
      px: player.x,
      py: player.y,
      dx: dirX,
      dy: dirY,
      travelled: 0,
    });
    state.nextId += 1;
    player.cooldown = BOLT_COOLDOWN;
  }
}

/** Each living player loses `CUBE_CONTACT_DAMAGE` per touching Cube (floored at 0), unless invulnerable. */
export function applyContactDamage(state: RunState): void {
  if (state.invulnerable) return;
  for (const player of state.players) {
    if (!isLiving(player)) continue;
    let touching = 0;
    for (const cube of state.cubes) {
      if (overlaps(player.x, player.y, HERO_HALF, cube.x, cube.y, CUBE_HALF)) touching += 1;
    }
    player.health = Math.max(0, player.health - touching * CUBE_CONTACT_DAMAGE);
  }
}
