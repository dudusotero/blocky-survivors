import { defeatEnemy, findTargets } from './combat';
import { recordEvent } from './events';
import { hopwireDamage, hopwireHits, hopwireJump, hopwireTicks, type Holder } from './stats';
import type { Enemy, HopwireStrike, Player, Point, RunState, WeaponSlot } from './types';

/**
 * Index in `state.enemies` of the nearest enemy not in `hit` whose centre lies within `jump` of
 * (x, y) by squared distance; enemies are in id order, so a strict `<` keeps ties at the lowest id.
 * -1 when there is none.
 */
function nextLink(state: RunState, hit: ReadonlySet<number>, x: number, y: number, jump: number) {
  let best = -1;
  let bestDistance = jump * jump;
  state.enemies.forEach((enemy, index) => {
    if (hit.has(enemy.id)) return;
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    const distance = dx * dx + dy * dy;
    if (distance > bestDistance || (best !== -1 && distance === bestDistance)) return;
    best = index;
    bestDistance = distance;
  });
  return best;
}

/**
 * Hopwire (specs/011-new-weapons-1 research.md R4): counts down its slot's timer like Bolt and waits
 * at 0 until an enemy's centre is inside the holder's target square. Then it strikes: the first hit
 * is the nearest such enemy (Bolt's rule), each next hit the nearest enemy not yet hit by this
 * strike within `hopwireJump` of the last hit enemy's centre (also when that enemy was defeated), up
 * to `hopwireHits` hits. Each hit takes `hopwireDamage` once; a defeated enemy is removed, counted
 * and drops a gem (`defeat`), a survivor records `hit`. One `fire` per strike; the strike's tick and
 * points (the holder's centre, then each hit enemy's centre) are kept on the slot until the next one.
 */
export function fireHopwire(state: RunState, player: Player, slot: WeaponSlot): void {
  if (slot.timer > 0) slot.timer -= 1;
  if (slot.timer > 0) return;
  const first: Enemy | undefined = findTargets(state, player, 1)[0];
  if (first === undefined) return;
  recordEvent(state, 'fire', player.id);
  const hits = hopwireHits(player, slot);
  const damage = hopwireDamage(player, slot);
  const jump = hopwireJump(player, slot);
  const points: Point[] = [{ x: player.x, y: player.y }];
  const hit = new Set<number>();
  let index = state.enemies.indexOf(first);
  while (index !== -1 && points.length <= hits) {
    const enemy = state.enemies[index]!;
    hit.add(enemy.id);
    points.push({ x: enemy.x, y: enemy.y });
    enemy.health -= damage;
    if (enemy.health <= 0) defeatEnemy(state, index, player.id);
    else recordEvent(state, 'hit', player.id, enemy.kind);
    index = nextLink(state, hit, enemy.x, enemy.y, jump);
  }
  slot.strike = { tick: state.tick, points, from: points.slice(1).map((_, i) => i) };
  slot.timer = hopwireTicks(player, slot);
}

/** Hopwire's line of the debug snapshot's `weapons` (specs/011-new-weapons-1 contracts/debug-api.md). */
export interface HopwireSummary {
  readonly kind: 'hopwire';
  readonly cooldown: number;
  readonly hits: number;
  readonly jump: number;
  readonly damage: number;
  readonly lastStrike: HopwireStrike | null;
}

export function hopwireSummary(p: Holder, slot: WeaponSlot): HopwireSummary {
  const strike = slot.strike;
  return {
    kind: 'hopwire',
    cooldown: slot.timer,
    hits: hopwireHits(p, slot),
    jump: hopwireJump(p, slot),
    damage: hopwireDamage(p, slot),
    lastStrike:
      strike === null
        ? null
        : Object.freeze({
            tick: strike.tick,
            points: Object.freeze(strike.points.map((point) => Object.freeze({ ...point }))),
            from: Object.freeze([...strike.from]),
          }),
  };
}
