import { PULSE_PUSH, PULSE_PUSH_STEPS, PUSH_FALLBACK, SATELLITE_HALF } from './balance';
import { resolveCollisions } from './collision';
import { defeatEnemy, overlaps } from './combat';
import { ENEMY_STATS, isBoss } from './enemies';
import { type EmberstepSummary, emberstepSummary } from './emberstep';
import { HERO_STATS } from './heroes';
import { type HopwireSummary, hopwireSummary } from './hopwire';
import { type SkimmerSummary, skimmerSummary } from './skimmer';
import { type TagalongSummary, tagalongSummary } from './tagalong';
import { type StamperSummary, stamperSummary } from './stamper';
import { type SwathSummary, swathSummary } from './swath';
import { recordEvent } from './events';
import { baseWeapon } from './items';
import {
  type Holder,
  lodestarOuterRing,
  plateshockHeavy,
  pulseDamage,
  rivetPierce,
  rivetsPerShot,
  pulseHalf,
  pulseTicks,
  rehitTicks,
  satelliteCount,
  satelliteDamage,
  satelliteRing,
  satelliteSpeed,
} from './stats';
import { TURN, turnCosSin } from './trig';
import type { Bolt, Enemy, Player, Point, RunState, SlotWeapon, WeaponSlot } from './types';

/**
 * Pulse (specs/008-balance-lab data-model.md): counts down its slot's timer; at 0 it pulses and
 * resets it to `pulseTicks`, whether or not an enemy is inside, so Brick's pulses fall on ticks 15,
 * 30, 45 and so on. Every enemy overlapping the square of half `pulseHalf` around the holder (at its
 * kind's half) takes `pulseDamage` once; a defeated enemy is removed, counted and drops a gem. Every
 * surviving regular enemy is then pushed `PULSE_PUSH` straight away from Brick, or along
 * `PUSH_FALLBACK[id % 8]` when it stands exactly on Brick's centre, in `PULSE_PUSH_STEPS` equal
 * steps with one collision pass after each, so pushed enemies pass it on to the ones behind them
 * and never jump over a neighbour. A pulse that hits at least one enemy records one `pulse` event;
 * Pulse records no `fire` or `hit`. Plateshock pulses the same way, every `heavyEvery`-th pulse
 * dealing `heavyFactor` times the damage.
 */
export function firePulse(state: RunState, player: Player, slot: WeaponSlot): void {
  slot.timer -= 1;
  if (slot.timer > 0) return;
  slot.timer = pulseTicks(player, slot);
  const half = pulseHalf(player, slot);
  let damage = pulseDamage(player, slot);
  // Plateshock (specs/018-fusions research.md R7): every `every`-th pulse, hit or not, is heavy.
  const heavy = plateshockHeavy(slot);
  if (heavy !== null) {
    slot.beats = (slot.beats + 1) % heavy.every;
    if (slot.beats === 0) damage *= heavy.factor;
  }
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
    // A boss is hit but never pushed (specs/019-bosses-anvil research.md R7).
    if (isBoss(enemy)) {
      index += 1;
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

/** A holder of the Satellites at a position. */
type Placed = Holder & { readonly x: number; readonly y: number };

/**
 * Centres of the satellites of `slot`, held by `p`: `satelliteCount` of them on the ring of radius
 * `satelliteRing(p)`, satellite `i` at the integer angle `angle + i × TURN / count` (evenly spaced,
 * exact).
 */
export function satellitePositions(
  p: Placed,
  slot: Pick<WeaponSlot, 'item' | 'level' | 'angle'>,
): { x: number; y: number }[] {
  const count = satelliteCount(p, slot);
  const ring = satelliteRing(p);
  const positions = [];
  for (let i = 0; i < count; i++) {
    const { cos, sin } = turnCosSin(slot.angle + (i * TURN) / count);
    positions.push({ x: p.x + ring * cos, y: p.y + ring * sin });
  }
  return positions;
}

/**
 * Centres of Lodestar's second ring (specs/018-fusions research.md R8): as many satellites as the
 * first ring on the ring of radius `lodestarOuterRing`, satellite `i` at the angle
 * `(TURN − angle) + i × TURN / count`, so the ring turns the other way with no state of its own.
 * Empty for the Satellites.
 */
export function outerSatellitePositions(
  p: Placed,
  slot: Pick<WeaponSlot, 'item' | 'level' | 'angle'>,
): { x: number; y: number }[] {
  const ring = lodestarOuterRing(p, slot);
  if (ring === null) return [];
  const count = satelliteCount(p, slot);
  const positions = [];
  for (let i = 0; i < count; i++) {
    const { cos, sin } = turnCosSin(TURN - slot.angle + (i * TURN) / count);
    positions.push({ x: p.x + ring * cos, y: p.y + ring * sin });
  }
  return positions;
}

/**
 * Smallest Chebyshev gap between `p`'s body and a satellite's square at the current angle (at least
 * 12 for every hero, count and angle); for the snapshot and tests.
 */
export function satelliteGap(
  p: Placed,
  slot: Pick<WeaponSlot, 'item' | 'level' | 'angle'>,
): number {
  const body = HERO_STATS[p.hero].half;
  let gap = Infinity;
  for (const s of satellitePositions(p, slot)) {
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
 * Satellites (specs/008-balance-lab research.md R6): advance the slot's angle; drop re-hit entries
 * that expired or whose enemy is gone; then each enemy of any kind, in id order, without an entry,
 * that overlaps any satellite (at its kind's half) or whose square meets any tether (the segment from
 * the holder's centre to a satellite's centre) takes `satelliteDamage` once (one memory shared by all
 * satellites and tethers). A defeated enemy is removed, counted and drops a gem; a survivor gets an
 * entry until `tick + rehitTicks`. Lodestar's second ring and its tethers hit the same way, sharing
 * the one memory, so an enemy touched by both rings in one tick takes one hit.
 */
export function fireSatellites(state: RunState, player: Player, slot: WeaponSlot): void {
  slot.angle = (slot.angle + satelliteSpeed(player, slot)) % TURN;
  const live = new Set(state.enemies.map((enemy) => enemy.id));
  slot.rehits = slot.rehits.filter((entry) => entry.until > state.tick && live.has(entry.enemy));
  const remembered = new Set(slot.rehits.map((entry) => entry.enemy));
  const satellites = [
    ...satellitePositions(player, slot),
    ...outerSatellitePositions(player, slot),
  ];
  const damage = satelliteDamage(player, slot);
  const until = state.tick + rehitTicks(player, slot);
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
    enemy.health -= damage;
    if (enemy.health <= 0) {
      defeatEnemy(state, index, player.id);
      continue;
    }
    recordEvent(state, 'hit', player.id, enemy.kind);
    slot.rehits.push({ enemy: enemy.id, until });
    index += 1;
  }
}

/**
 * A summary of one weapon of `p`'s build for the debug snapshot (specs/008-balance-lab and
 * specs/009-build-slots contracts/debug-api.md), computed here so the view never derives these
 * numbers itself.
 */
export type KindSummary =
  | {
      readonly kind: 'bolt';
      readonly cooldown: number;
      /** Rivetstorm only (specs/018-fusions contracts/debug-api.md): rivets per shot. */
      readonly count?: number;
      /** Rivetstorm only: enemies a rivet may hit. */
      readonly pierce?: number;
      /** Rivetstorm only: its rivets in flight, by id. */
      readonly rivets?: readonly {
        readonly id: number;
        readonly x: number;
        readonly y: number;
        readonly pierce: number;
      }[];
    }
  | {
      readonly kind: 'pulse';
      readonly half: number;
      readonly interval: number;
      readonly damage: number;
      readonly push: number;
      readonly nextPulse: number;
      /** Plateshock only: pulses to the next heavy pulse (0: the next pulse is heavy). */
      readonly nextHeavy?: number;
      /** Plateshock only: damage factor of a heavy pulse. */
      readonly heavyFactor?: number;
    }
  | {
      readonly kind: 'satellites';
      readonly count: number;
      readonly ring: number;
      readonly gap: number;
      readonly satellites: readonly { readonly x: number; readonly y: number }[];
      /** Lodestar only: radius of the second ring. */
      readonly outerRing?: number;
      /** Lodestar only: centres of the second ring's satellites, turning the other way. */
      readonly outer?: readonly { readonly x: number; readonly y: number }[];
    }
  | HopwireSummary
  | StamperSummary
  | SkimmerSummary
  | SwathSummary
  | EmberstepSummary
  | TagalongSummary;

/**
 * One weapon slot's summary: the slot's `item` (the base weapon or the fused form, specs/018-fusions
 * contracts/debug-api.md), then its base weapon's `kind` and fields, computed from its row, plus a
 * fused form's own fields.
 */
export type WeaponSummary = { readonly item: SlotWeapon } & KindSummary;

/** `slot`'s summary; `bolts` are the run's Bolts, for Rivetstorm's rivets in flight. */
export function weaponSummary(
  p: Placed & { readonly id?: number; readonly facing: Point },
  slot: WeaponSlot,
  bolts: readonly Bolt[] = [],
): WeaponSummary {
  return { item: slot.item, ...kindSummary(p, slot, bolts) };
}

function kindSummary(
  p: Placed & { readonly id?: number; readonly facing: Point },
  slot: WeaponSlot,
  bolts: readonly Bolt[],
): KindSummary {
  const weapon = baseWeapon(slot.item);
  switch (weapon) {
    case 'bolt':
      if (slot.item !== 'rivetstorm') return { kind: 'bolt', cooldown: slot.timer };
      return {
        kind: 'bolt',
        cooldown: slot.timer,
        count: rivetsPerShot(p, slot),
        pierce: rivetPierce(slot),
        rivets: Object.freeze(
          bolts
            .filter((bolt) => bolt.rivet && bolt.owner === p.id)
            .map((bolt) =>
              Object.freeze({ id: bolt.id, x: bolt.x, y: bolt.y, pierce: bolt.pierce }),
            ),
        ),
      };
    case 'pulse': {
      const summary = {
        kind: 'pulse' as const,
        half: pulseHalf(p, slot),
        interval: pulseTicks(p, slot),
        damage: pulseDamage(p, slot),
        push: PULSE_PUSH,
        nextPulse: slot.timer,
      };
      const heavy = plateshockHeavy(slot);
      if (heavy === null) return summary;
      return {
        ...summary,
        nextHeavy: heavy.every - 1 - slot.beats,
        heavyFactor: heavy.factor,
      };
    }
    case 'satellites': {
      const summary = {
        kind: 'satellites' as const,
        count: satelliteCount(p, slot),
        ring: satelliteRing(p),
        gap: satelliteGap(p, slot),
        satellites: Object.freeze(satellitePositions(p, slot).map((s) => Object.freeze(s))),
      };
      const outerRing = lodestarOuterRing(p, slot);
      if (outerRing === null) return summary;
      return {
        ...summary,
        outerRing,
        outer: Object.freeze(outerSatellitePositions(p, slot).map((s) => Object.freeze(s))),
      };
    }
    case 'hopwire':
      return hopwireSummary(p, slot);
    case 'stamper':
      return stamperSummary(p, slot);
    case 'skimmer':
      return skimmerSummary(p, slot);
    case 'swath':
      return swathSummary(p, slot);
    case 'emberstep':
      return emberstepSummary(p, slot);
    case 'tagalong':
      return tagalongSummary(p, slot);
    default: {
      const unknown: never = weapon;
      throw new Error(`unknown weapon ${String(unknown)}`);
    }
  }
}
