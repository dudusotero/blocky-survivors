import { defeatEnemy, inTargetSquare, overlaps } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import {
  entourageSplash,
  tagalongDamage,
  tagalongRange,
  tagalongSpots,
  tagalongTicks,
  type Holder,
} from './stats';
import type { Enemy, Player, Point, RunState, TagalongVolley, WeaponSlot } from './types';

/**
 * Whether `a` is tougher than `b` for a drone at `spot`: more health left, then the smaller squared
 * distance to the drone, then the lower id (a total order, so the choice never depends on order).
 */
function tougher(a: Enemy, b: Enemy, spot: Point): boolean {
  if (a.health !== b.health) return a.health > b.health;
  const da = (a.x - spot.x) * (a.x - spot.x) + (a.y - spot.y) * (a.y - spot.y);
  const db = (b.x - spot.x) * (b.x - spot.x) + (b.y - spot.y) * (b.y - spot.y);
  if (da !== db) return da < db;
  return a.id < b.id;
}

/** The enemies a drone at `spot` may shoot: inside the holder's target square and within `range`. */
function candidates(state: RunState, player: Player, spot: Point, range: number): Enemy[] {
  const result: Enemy[] = [];
  for (const enemy of state.enemies) {
    if (!inTargetSquare(player, enemy.x, enemy.y)) continue;
    const dx = enemy.x - spot.x;
    const dy = enemy.y - spot.y;
    if (dx * dx + dy * dy <= range * range) result.push(enemy);
  }
  return result;
}

/** The toughest of `list` for a drone at `spot`; undefined when `list` is empty. */
function toughest(list: readonly Enemy[], spot: Point): Enemy | undefined {
  let best: Enemy | undefined;
  for (const enemy of list) if (best === undefined || tougher(enemy, best, spot)) best = enemy;
  return best;
}

/**
 * Tagalong (specs/012-new-weapons-2 research.md R5). The timer counts down like Bolt's; at 0 the
 * weapon fires only when at least one drone has a candidate (an enemy inside the holder's target
 * square within range of the drone's centre), else it waits at 0. Drones shoot one after another in
 * drone order; a drone without a candidate does not shoot. Each takes the toughest of its candidates
 * not already chosen in this volley (most health left, ties to the nearest to the drone, then the
 * lowest id), or the toughest of its candidates again when all were chosen, and hits it at once: a
 * defeated enemy is removed, counted and drops a gem (`defeat`) before the next drone chooses, a
 * survivor records `hit`. One `fire` per volley; each shot keeps the target's id, kind, health just
 * before the shot and centre. Work per volley: at most 4 drones × the enemy cap.
 */
export function fireTagalong(state: RunState, player: Player, slot: WeaponSlot): void {
  if (slot.timer > 0) slot.timer -= 1;
  if (slot.timer > 0) return;
  const spots = tagalongSpots(player, slot);
  const range = tagalongRange(player, slot);
  const lists = spots.map((spot) => candidates(state, player, spot, range));
  if (lists.every((list) => list.length === 0)) return;
  const damage = tagalongDamage(player, slot);
  const splash = entourageSplash(player, slot);
  const chosen = new Set<number>();
  const defeated = new Set<number>();
  const shots: TagalongVolley['shots'][number][] = [];
  spots.forEach((spot, drone) => {
    // Enemies defeated by an earlier drone of this volley are gone.
    const alive = lists[drone]!.filter((enemy) => !defeated.has(enemy.id));
    const target =
      toughest(
        alive.filter((enemy) => !chosen.has(enemy.id)),
        spot,
      ) ?? toughest(alive, spot);
    if (target === undefined) return;
    chosen.add(target.id);
    const splashed: number[] = [];
    shots.push({
      drone,
      target: { id: target.id, kind: target.kind, health: target.health, x: target.x, y: target.y },
      splash: splashed,
    });
    const tx = target.x;
    const ty = target.y;
    target.health -= damage;
    if (target.health <= 0) {
      defeated.add(target.id);
      defeatEnemy(state, state.enemies.indexOf(target), player.id);
    } else {
      recordEvent(state, 'hit', player.id, target.kind);
    }
    if (splash === null) return;
    // Entourage (specs/018-fusions research.md R11): every other enemy overlapping the splash square
    // around the target's centre at the shot takes the splash share, in id order.
    for (let index = 0; index < state.enemies.length;) {
      const enemy = state.enemies[index]!;
      const half = ENEMY_STATS[enemy.kind].half;
      if (enemy.id === target.id || !overlaps(tx, ty, splash.half, enemy.x, enemy.y, half)) {
        index += 1;
        continue;
      }
      splashed.push(enemy.id);
      enemy.health -= damage * splash.share;
      if (enemy.health <= 0) {
        defeated.add(enemy.id);
        defeatEnemy(state, index, player.id);
        continue;
      }
      recordEvent(state, 'hit', player.id, enemy.kind);
      index += 1;
    }
  });
  slot.volley = { tick: state.tick, shots };
  slot.timer = tagalongTicks(player, slot);
  recordEvent(state, 'fire', player.id);
}

/** Tagalong's line of the debug snapshot's `weapons` (specs/012-new-weapons-2 contracts/debug-api.md). */
export interface TagalongSummary {
  readonly kind: 'tagalong';
  readonly cooldown: number;
  readonly range: number;
  readonly damage: number;
  readonly drones: readonly Point[];
  readonly lastVolley: TagalongVolley | null;
  /** Entourage only (specs/018-fusions contracts/debug-api.md): splash square half side and share. */
  readonly splashHalf?: number;
  readonly splash?: number;
}

export function tagalongSummary(
  p: Holder & { readonly x: number; readonly y: number },
  slot: WeaponSlot,
): TagalongSummary {
  const volley = slot.volley;
  const splash = entourageSplash(p, slot);
  const summary: TagalongSummary = {
    kind: 'tagalong',
    cooldown: slot.timer,
    range: tagalongRange(p, slot),
    damage: tagalongDamage(p, slot),
    drones: Object.freeze(tagalongSpots(p, slot).map((spot) => Object.freeze(spot))),
    lastVolley:
      volley === null
        ? null
        : Object.freeze({
            tick: volley.tick,
            shots: Object.freeze(
              volley.shots.map((shot) =>
                Object.freeze({
                  drone: shot.drone,
                  target: Object.freeze({ ...shot.target }),
                  splash: Object.freeze([...shot.splash]),
                }),
              ),
            ),
          }),
  };
  return splash === null ? summary : { ...summary, splashHalf: splash.half, splash: splash.share };
}
