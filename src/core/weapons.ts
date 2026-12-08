import {
  CUBE_HALF,
  PULSE_COOLDOWN,
  PULSE_PUSH,
  PUSH_FALLBACK,
  SATELLITE_DAMAGE,
  SATELLITE_HALF,
  SATELLITE_RING,
} from './balance';
import { defeatCube, overlaps } from './combat';
import { TURN, turnCosSin } from './trig';
import type { Player, RunState } from './types';
import { pulseDamage, pulseHalf, rehitInterval, satelliteCount, satelliteSpeed } from './upgrades';

/**
 * Pulse (Brick, research.md R2): counts down the cooldown; at 0 it fires whether or not a Cube is
 * near. Every Cube overlapping the square of half `pulseHalf` around Brick takes `pulseDamage` once;
 * a defeated Cube is removed, counted and drops a gem; a survivor is pushed `PULSE_PUSH` straight
 * away from Brick, or along `PUSH_FALLBACK[id % 8]` when it stands exactly on Brick's centre.
 */
export function firePulse(state: RunState, player: Player): void {
  if (player.cooldown > 0) player.cooldown -= 1;
  if (player.cooldown > 0) return;
  const half = pulseHalf(player);
  const damage = pulseDamage(player);
  for (let index = 0; index < state.cubes.length;) {
    const cube = state.cubes[index]!;
    if (!overlaps(player.x, player.y, half, cube.x, cube.y, CUBE_HALF)) {
      index += 1;
      continue;
    }
    cube.health -= damage;
    if (cube.health <= 0) {
      defeatCube(state, index);
      continue;
    }
    const dx = cube.x - player.x;
    const dy = cube.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const push =
      distance > 0 ? { x: dx / distance, y: dy / distance } : PUSH_FALLBACK[cube.id % 8]!;
    cube.x += push.x * PULSE_PUSH;
    cube.y += push.y * PULSE_PUSH;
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
 * Cube is gone; then each Cube, in id order, that overlaps any satellite and has no entry takes
 * `SATELLITE_DAMAGE` once (one memory shared by all satellites). A defeated Cube is removed, counted
 * and drops a gem; a survivor gets an entry until `tick + rehitInterval`.
 */
export function fireSatellites(state: RunState, player: Player): void {
  player.orbitAngle = (player.orbitAngle + satelliteSpeed(player)) % TURN;
  const live = new Set(state.cubes.map((cube) => cube.id));
  player.rehits = player.rehits.filter((entry) => entry.until > state.tick && live.has(entry.cube));
  const remembered = new Set(player.rehits.map((entry) => entry.cube));
  const satellites = satellitePositions(player);
  const until = state.tick + rehitInterval(player);
  for (let index = 0; index < state.cubes.length;) {
    const cube = state.cubes[index]!;
    const touched =
      !remembered.has(cube.id) &&
      satellites.some((s) => overlaps(s.x, s.y, SATELLITE_HALF, cube.x, cube.y, CUBE_HALF));
    if (!touched) {
      index += 1;
      continue;
    }
    cube.health -= SATELLITE_DAMAGE;
    if (cube.health <= 0) {
      defeatCube(state, index);
      continue;
    }
    player.rehits.push({ cube: cube.id, until });
    index += 1;
  }
}
