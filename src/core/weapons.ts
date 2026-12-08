import {
  PULSE_COOLDOWN,
  PULSE_PUSH,
  PUSH_FALLBACK,
  SATELLITE_DAMAGE,
  SATELLITE_HALF,
  SATELLITE_RING,
} from './balance';
import { defeatEnemy, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import { TURN, turnCosSin } from './trig';
import type { Player, RunState } from './types';
import { pulseDamage, pulseHalf, rehitInterval, satelliteCount, satelliteSpeed } from './upgrades';

/**
 * Pulse (Brick, research.md R2): counts down the cooldown; at 0 it fires whether or not an enemy
 * is near. Every enemy overlapping the square of half `pulseHalf` around Brick (at its kind's half)
 * takes `pulseDamage` once; a defeated enemy is removed, counted and drops a gem; a survivor of any
 * kind is pushed `PULSE_PUSH` straight
 * away from Brick, or along `PUSH_FALLBACK[id % 8]` when it stands exactly on Brick's centre.
 */
export function firePulse(state: RunState, player: Player): void {
  if (player.cooldown > 0) player.cooldown -= 1;
  if (player.cooldown > 0) return;
  const half = pulseHalf(player);
  const damage = pulseDamage(player);
  recordEvent(state, 'fire', player.id);
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    if (!overlaps(player.x, player.y, half, enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)) {
      index += 1;
      continue;
    }
    enemy.health -= damage;
    if (enemy.health <= 0) {
      defeatEnemy(state, index, player.id);
      continue;
    }
    recordEvent(state, 'hit', player.id, enemy.kind);
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const push =
      distance > 0 ? { x: dx / distance, y: dy / distance } : PUSH_FALLBACK[enemy.id % 8]!;
    enemy.x += push.x * PULSE_PUSH;
    enemy.y += push.y * PULSE_PUSH;
    index += 1;
  }
  player.cooldown = PULSE_COOLDOWN;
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
 * Satellites (Orbit, research.md R4): advance the angle; drop re-hit entries that expired or whose
 * enemy is gone; then each enemy of any kind, in id order, that overlaps any satellite (at its
 * kind's half) and has no entry takes `SATELLITE_DAMAGE` once (one memory shared by all
 * satellites). A defeated enemy is removed, counted
 * and drops a gem; a survivor gets an entry until `tick + rehitInterval`.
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
      satellites.some((s) => overlaps(s.x, s.y, SATELLITE_HALF, enemy.x, enemy.y, half));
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
