import {
  PULSE_INTERVAL,
  PULSE_PUSH,
  PULSE_PUSH_STEPS,
  PUSH_FALLBACK,
  SATELLITE_DAMAGE,
  SATELLITE_HALF,
  SATELLITE_RING,
} from './balance';
import { resolveCollisions } from './collision';
import { defeatEnemy, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { HERO_STATS } from './heroes';
import { recordEvent } from './events';
import { TURN, turnCosSin } from './trig';
import type { Enemy, Player, RunState } from './types';
import { pulseDamage, pulseHalf, rehitInterval, satelliteCount, satelliteSpeed } from './upgrades';

/**
 * Pulse (Brick, specs/008-balance-lab data-model.md): counts down `Player.cooldown`; at 0 it pulses
 * and resets it to `PULSE_INTERVAL`, whether or not an enemy is inside, so pulses fall on ticks 15,
 * 30, 45 and so on. Every enemy overlapping the square of half `pulseHalf` around Brick (at its
 * kind's half) takes `pulseDamage` once; a defeated enemy is removed, counted and drops a gem. Every
 * survivor of any kind is then pushed `PULSE_PUSH` straight away from Brick, or along
 * `PUSH_FALLBACK[id % 8]` when it stands exactly on Brick's centre, in `PULSE_PUSH_STEPS` equal
 * steps with one collision pass after each, so pushed enemies pass it on to the ones behind them
 * and never jump over a neighbour. A pulse that hits at least one enemy records one `pulse` event;
 * Pulse records no `fire` or `hit`.
 */
export function firePulse(state: RunState, player: Player): void {
  player.cooldown -= 1;
  if (player.cooldown > 0) return;
  player.cooldown = PULSE_INTERVAL;
  const half = pulseHalf(player);
  const damage = pulseDamage(player);
  let hits = 0;
  const pushed: { enemy: Enemy; x: number; y: number }[] = [];
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    if (!overlaps(player.x, player.y, half, enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)) {
      index += 1;
      continue;
    }
    hits += 1;
    enemy.health -= damage;
    if (enemy.health <= 0) {
      defeatEnemy(state, index, player.id);
      continue;
    }
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const push =
      distance > 0 ? { x: dx / distance, y: dy / distance } : PUSH_FALLBACK[enemy.id % 8]!;
    pushed.push({ enemy, x: push.x, y: push.y });
    index += 1;
  }
  if (hits > 0) recordEvent(state, 'pulse', player.id);
  const step = PULSE_PUSH / PULSE_PUSH_STEPS;
  for (let i = 0; i < PULSE_PUSH_STEPS; i++) {
    for (const { enemy, x, y } of pushed) {
      enemy.x += x * step;
      enemy.y += y * step;
    }
    resolveCollisions(state, 1);
  }
}

/**
 * Centres of `p`'s satellites: `satelliteCount` of them on the ring of radius `SATELLITE_RING`,
 * satellite `i` at the integer angle `orbitAngle + i × TURN / count` (evenly spaced, exact).
 */
export function satellitePositions(p: Player): { x: number; y: number }[] {
  const count = satelliteCount(p);
  const positions = [];
  for (let i = 0; i < count; i++) {
    const { cos, sin } = turnCosSin(p.orbitAngle + (i * TURN) / count);
    positions.push({ x: p.x + SATELLITE_RING * cos, y: p.y + SATELLITE_RING * sin });
  }
  return positions;
}

/**
 * Smallest Chebyshev gap between `p`'s body and a satellite's square at the current angle (at least
 * 12 at every count and angle on the ring of `SATELLITE_RING`); for the snapshot and tests.
 */
export function satelliteGap(p: Player): number {
  const body = HERO_STATS[p.hero].half;
  let gap = Infinity;
  for (const s of satellitePositions(p)) {
    const distance = Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y));
    gap = Math.min(gap, distance - body - SATELLITE_HALF);
  }
  return gap;
}

/**
 * Whether the segment from (ax, ay) to (bx, by) meets the closed square of half `half` around
 * (cx, cy): the segment's parameter range is clipped against the square's x and y slabs with
 * `+ − × /` only.
 */
export function segmentHitsSquare(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  half: number,
): boolean {
  let enter = 0;
  let leave = 1;
  for (const [a, b, c] of [
    [ax, bx, cx],
    [ay, by, cy],
  ] as const) {
    const d = b - a;
    const low = c - half;
    const high = c + half;
    if (d === 0) {
      if (a < low || a > high) return false;
      continue;
    }
    const t0 = (low - a) / d;
    const t1 = (high - a) / d;
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
    if (enter > leave) return false;
  }
  return true;
}

/**
 * Satellites (Orbit, specs/008-balance-lab research.md R6): advance the angle; drop re-hit entries
 * that expired or whose enemy is gone; then each enemy of any kind, in id order, without an entry,
 * that overlaps any satellite (at its kind's half) or whose square meets any tether (the segment from
 * Orbit's centre to a satellite's centre) takes `SATELLITE_DAMAGE` once (one memory shared by all
 * satellites and tethers). A defeated enemy is removed, counted and drops a gem; a survivor gets an
 * entry until `tick + rehitInterval`.
 */
export function fireSatellites(state: RunState, player: Player): void {
  player.orbitAngle = (player.orbitAngle + satelliteSpeed(player)) % TURN;
  const live = new Set(state.enemies.map((enemy) => enemy.id));
  player.rehits = player.rehits.filter(
    (entry) => entry.until > state.tick && live.has(entry.enemy),
  );
  const remembered = new Set(player.rehits.map((entry) => entry.enemy));
  const satellites = satellitePositions(player);
  const until = state.tick + rehitInterval(player);
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    const half = ENEMY_STATS[enemy.kind].half;
    const touched =
      !remembered.has(enemy.id) &&
      satellites.some(
        (s) =>
          overlaps(s.x, s.y, SATELLITE_HALF, enemy.x, enemy.y, half) ||
          segmentHitsSquare(player.x, player.y, s.x, s.y, enemy.x, enemy.y, half),
      );
    if (!touched) {
      index += 1;
      continue;
    }
    enemy.health -= SATELLITE_DAMAGE;
    if (enemy.health <= 0) {
      defeatEnemy(state, index, player.id);
      continue;
    }
    recordEvent(state, 'hit', player.id, enemy.kind);
    player.rehits.push({ enemy: enemy.id, until });
    index += 1;
  }
}
