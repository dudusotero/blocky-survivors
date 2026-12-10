import { defeatEnemy } from './combat';
import { ENEMY_STATS } from './enemies';
import { recordEvent } from './events';
import { swathDamage, swathReach, swathSwipes, swathTicks, swathWidth, type Holder } from './stats';
import { TURN, turnCosSin } from './trig';
import type { Player, Point, RunState, WeaponSlot } from './types';

/**
 * Unit vectors of a swipe's bars: the first along `facing` (integer axes, never 0, 0), bar `i` of
 * `count` turned by `i × TURN / count` (2 bars: ahead and behind; 3: thirds).
 */
export function swathDirections(facing: Point, count: number): Point[] {
  const length = Math.sqrt(facing.x * facing.x + facing.y * facing.y);
  const ux = facing.x / length;
  const uy = facing.y / length;
  const directions: Point[] = [];
  for (let i = 0; i < count; i += 1) {
    const { cos, sin } = turnCosSin((i * TURN) / count);
    directions.push({ x: ux * cos - uy * sin, y: ux * sin + uy * cos });
  }
  return directions;
}

/**
 * Whether an enemy centred `dx, dy` from the holder's centre, of half size `half`, lies under a bar
 * along unit vector `u`: `−half ≤ along ≤ reach + half` and `|across| ≤ width / 2 + half` (the bar's
 * rectangle grown by the enemy's half size; dot and cross products, no trigonometry).
 */
export function underBar(
  dx: number,
  dy: number,
  half: number,
  u: Point,
  reach: number,
  width: number,
): boolean {
  const along = dx * u.x + dy * u.y;
  const across = dx * u.y - dy * u.x;
  return along >= -half && along <= reach + half && Math.abs(across) <= width / 2 + half;
}

/**
 * Swath (specs/012-new-weapons-2 research.md R3). The timer counts down like Pulse's; at 0 it
 * swipes whether or not an enemy is near: every enemy under any of the `swathSwipes` bars (Crosscut's
 * 4 to 6, specs/018-fusions research.md R11) takes the
 * damage once, in id order; a defeated enemy is removed, counted and drops a gem (`defeat`), a
 * survivor records `hit`. One `fire` per swipe that hits at least one enemy. The swipe (tick, bar
 * directions, ids hit) is kept on the slot until the next one; then the timer resets.
 */
export function fireSwath(state: RunState, player: Player, slot: WeaponSlot): void {
  slot.timer -= 1;
  if (slot.timer > 0) return;
  slot.timer = swathTicks(player, slot);
  const directions = swathDirections(player.facing, swathSwipes(player, slot));
  const reach = swathReach(player);
  const width = swathWidth(player, slot);
  const damage = swathDamage(player, slot);
  const hits: number[] = [];
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    const half = ENEMY_STATS[enemy.kind].half;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    if (!directions.some((u) => underBar(dx, dy, half, u, reach, width))) {
      index += 1;
      continue;
    }
    hits.push(enemy.id);
    enemy.health -= damage;
    if (enemy.health <= 0) {
      defeatEnemy(state, index, player.id);
      continue;
    }
    recordEvent(state, 'hit', player.id, enemy.kind);
    index += 1;
  }
  slot.swipe = { tick: state.tick, directions, hits };
  if (hits.length > 0) recordEvent(state, 'fire', player.id);
}

/** Swath's line of the debug snapshot's `weapons` (specs/012-new-weapons-2 contracts/debug-api.md). */
export interface SwathSummary {
  readonly kind: 'swath';
  readonly cooldown: number;
  readonly swipes: number;
  readonly reach: number;
  readonly width: number;
  readonly damage: number;
  readonly lastSwipe: null | {
    readonly tick: number;
    readonly directions: readonly Point[];
    readonly hits: readonly number[];
  };
}

export function swathSummary(p: Holder, slot: WeaponSlot): SwathSummary {
  const swipe = slot.swipe;
  return {
    kind: 'swath',
    cooldown: slot.timer,
    swipes: swathSwipes(p, slot),
    reach: swathReach(p),
    width: swathWidth(p, slot),
    damage: swathDamage(p, slot),
    lastSwipe:
      swipe === null
        ? null
        : Object.freeze({
            tick: swipe.tick,
            directions: Object.freeze(
              swipe.directions.map((d) => Object.freeze({ x: d.x, y: d.y })),
            ),
            hits: Object.freeze([...swipe.hits]),
          }),
  };
}
