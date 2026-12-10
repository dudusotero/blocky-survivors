import { laneEnd, overlapsWarning } from './areas';
import {
  ANVIL_BASE_HEALTH,
  ANVIL_HEALTH_GROWTH,
  ATTACK_DAMAGE,
  ATTACK_ENEMY_DAMAGE,
  ATTACK_PAUSE_MIN,
  ATTACK_PAUSE_STEP,
  ATTACK_PAUSE_TICKS,
  BOSS_ALARM_TICKS,
  BOSS_INTERVAL_TICKS,
  CHARGE_HALF_WIDTH,
  CHEST_HALF,
  CHARGE_MIN_LENGTH,
  SLAM_RADIUS,
  SPAWN_HALF,
  STRIKE_TICKS,
  TARGET_HALF,
  WARN_TICKS,
} from './balance';
import { defeatEnemy, dropFallenTiles } from './combat';
import { ENEMY_STATS, isBoss } from './enemies';
import { recordEvent } from './events';
import { nextFloat, nextInt } from './rng';
import { contactFactor, heroHalf } from './stats';
import { turnAngle } from './trig';
import type {
  Boss,
  BossKind,
  BossSchedule,
  BossSide,
  Enemy,
  Player,
  Point,
  RunState,
  Warning,
} from './types';

/**
 * Bosses (specs/019-bosses-anvil): the schedule and arrival (research.md R2), Anvil's walk and
 * attacks with their locked warning areas (R5, R6) and its defeat (R8). A boss's body is an enemy
 * of its kind in `state.enemies`; its own data is the record of the same id in `state.bosses`.
 */

/** Sides of the spawn square in the order of the alarm's side draw. */
const SIDES: readonly BossSide[] = ['top', 'right', 'bottom', 'left'];

/** The schedule of the first boss of a run, due at `due`. */
export function firstBoss(due: number): BossSchedule {
  return scheduled(1, due);
}

function scheduled(cycle: number, due: number): BossSchedule {
  return { kind: 'anvil', cycle, due, alarm: null, arrive: null, side: null, offset: null };
}

/** The walking pause before each attack of a boss of cycle `n`. */
export function attackPause(n: number): number {
  return Math.max(ATTACK_PAUSE_MIN, ATTACK_PAUSE_TICKS - ATTACK_PAUSE_STEP * (n - 1));
}

/** Health at arrival of a boss of cycle `n` with `living` living heroes (research.md R4). */
export function bossHealth(_kind: BossKind, n: number, living: number): number {
  return ANVIL_BASE_HEALTH * (1 + ANVIL_HEALTH_GROWTH * (n - 1)) * living;
}

function livingPlayers(state: RunState): Player[] {
  return state.players.filter((player) => player.health > 0);
}

/** The arrival point relative to the anchor for `side` and a point `along` it (−SPAWN_HALF..SPAWN_HALF). */
function sideOffset(side: BossSide, along: number): Point {
  if (side === 'top') return { x: along, y: -SPAWN_HALF };
  if (side === 'right') return { x: SPAWN_HALF, y: along };
  if (side === 'bottom') return { x: along, y: SPAWN_HALF };
  return { x: -SPAWN_HALF, y: along };
}

/**
 * Boss schedule step of a tick (data-model.md "Step order" step 3). With no boss living and no
 * alarm yet, the alarm starts at the first tick at or after `due − BOSS_ALARM_TICKS`: the run's
 * generator draws the side (`nextInt`, 4) and then the point along it (`nextFloat`), and `bossAlarm`
 * is recorded. At its `arrive` tick the boss arrives at that point of the spawn square around the
 * living hero with the lowest id, takes the next id and the next boss is scheduled at
 * `(n + 1) × BOSS_INTERVAL_TICKS`.
 */
export function updateBossSchedule(state: RunState): void {
  const next = state.bossNext;
  if (next.alarm === null) {
    if (state.bosses.length > 0 || state.tick < next.due - BOSS_ALARM_TICKS) return;
    const side = SIDES[nextInt(state.rng, SIDES.length)] ?? 'top';
    const along = nextFloat(state.rng) * 2 * SPAWN_HALF - SPAWN_HALF;
    next.alarm = state.tick;
    next.arrive = state.tick + BOSS_ALARM_TICKS;
    next.side = side;
    next.offset = sideOffset(side, along);
    recordEvent(state, 'bossAlarm', -1);
    return;
  }
  if (next.arrive === null || next.offset === null || state.tick < next.arrive) return;
  const living = livingPlayers(state);
  const anchor = living[0];
  if (anchor === undefined) return;
  const x = anchor.x + next.offset.x;
  const y = anchor.y + next.offset.y;
  const health = bossHealth(next.kind, next.cycle, living.length);
  const id = state.nextId;
  state.nextId += 1;
  state.enemies.push({ id, kind: next.kind, x, y, px: x, py: y, health });
  state.bosses.push({
    id,
    kind: next.kind,
    cycle: next.cycle,
    maxHealth: health,
    target: anchor.id,
    attack: 'charge',
    phase: 'walk',
    phaseEnd: state.tick + attackPause(next.cycle),
    rushTo: null,
  });
  state.bossNext = scheduled(next.cycle + 1, (next.cycle + 1) * BOSS_INTERVAL_TICKS);
}

/** Nearest living player to (x, y) by squared centre distance; ties go to the lowest id. */
function nearestLiving(state: RunState, x: number, y: number): Player | undefined {
  let best: Player | undefined;
  let bestDistance = 0;
  for (const player of state.players) {
    if (player.health <= 0) continue;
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

/** The locked area of `boss`'s current attack, aimed from `body` at `target` at tick `start`. */
export function warningFor(boss: Boss, body: Enemy, target: Player, start: number): Warning {
  const land = start + WARN_TICKS;
  if (boss.attack === 'slam') {
    return {
      boss: boss.id,
      attack: 'slam',
      shape: 'circle',
      x: body.x,
      y: body.y,
      radius: SLAM_RADIUS,
      angle: null,
      length: null,
      halfWidth: null,
      start,
      land,
    };
  }
  const dx = target.x - body.x;
  const dy = target.y - body.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return {
    boss: boss.id,
    attack: 'charge',
    shape: 'lane',
    x: body.x,
    y: body.y,
    radius: null,
    angle: turnAngle(dx, dy),
    length: Math.max(CHARGE_MIN_LENGTH, 2 * distance),
    halfWidth: CHARGE_HALF_WIDTH,
    start,
    land,
  };
}

/**
 * Lands `warning` (research.md R6): each living hero whose body square overlaps it loses
 * `ATTACK_DAMAGE` times its contact factor (nothing when invulnerable) and records `hurt` and
 * `attackHit`; a hero brought to 0 falls as with contact damage. Each regular enemy overlapping it
 * loses `ATTACK_ENEMY_DAMAGE` and, defeated, drops its gem and counts as a kill of `credit`'s player.
 */
function landWarning(state: RunState, warning: Warning, credit: number): void {
  if (!state.invulnerable) {
    for (const player of state.players) {
      if (player.health <= 0) continue;
      if (!overlapsWarning(warning, player.x, player.y, heroHalf(player))) continue;
      const damage = ATTACK_DAMAGE * contactFactor(player);
      if (damage <= 0) continue;
      player.health = Math.max(0, player.health - damage);
      recordEvent(state, 'hurt', player.id);
      recordEvent(state, 'attackHit', player.id);
      if (player.health <= 0) dropFallenTiles(player);
    }
  }
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    if (
      isBoss(enemy) ||
      !overlapsWarning(warning, enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)
    ) {
      index += 1;
      continue;
    }
    enemy.health -= ATTACK_ENEMY_DAMAGE;
    if (enemy.health <= 0) defeatEnemy(state, index, credit);
    else index += 1;
  }
  recordEvent(state, 'attackImpact', -1);
}

/** One boss's tick: walk, warn or strike (research.md R5). */
function stepBoss(state: RunState, boss: Boss, body: Enemy): void {
  const tick = state.tick;
  if (boss.phase === 'walk') {
    const target = nearestLiving(state, body.x, body.y);
    if (target === undefined) return;
    boss.target = target.id;
    const dx = target.x - body.x;
    const dy = target.y - body.y;
    if (tick >= boss.phaseEnd && Math.abs(dx) <= TARGET_HALF && Math.abs(dy) <= TARGET_HALF) {
      const warning = warningFor(boss, body, target, tick);
      state.warnings.push(warning);
      recordEvent(state, 'attackWarn', -1);
      boss.phase = 'warn';
      boss.phaseEnd = warning.land;
      return;
    }
    const speed = ENEMY_STATS[body.kind].speed;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= speed) {
      body.x = target.x;
      body.y = target.y;
    } else {
      body.x += (dx / distance) * speed;
      body.y += (dy / distance) * speed;
    }
    return;
  }
  if (boss.phase === 'warn') {
    if (tick < boss.phaseEnd) return;
    const landing = state.warnings.filter((w) => w.boss === boss.id && w.land <= tick);
    state.warnings = state.warnings.filter((w) => !(w.boss === boss.id && w.land <= tick));
    for (const warning of landing) landWarning(state, warning, boss.target);
    const lane = landing.find((w) => w.shape === 'lane');
    boss.rushTo = boss.attack === 'charge' && lane !== undefined ? laneEnd(lane) : null;
    boss.phase = 'strike';
    boss.phaseEnd = tick + STRIKE_TICKS;
    return;
  }
  // Strike: a Charge rushes to the lane's far end, reached exactly at `phaseEnd`; a Slam stands.
  if (boss.rushTo !== null) {
    const left = boss.phaseEnd - tick + 1;
    body.x += (boss.rushTo.x - body.x) / left;
    body.y += (boss.rushTo.y - body.y) / left;
  }
  if (tick < boss.phaseEnd) return;
  boss.phase = 'walk';
  boss.phaseEnd = tick + attackPause(boss.cycle);
  boss.attack = boss.attack === 'charge' ? 'slam' : 'charge';
  boss.rushTo = null;
}

/**
 * Boss step of a tick (data-model.md "Step order" step 6), after the regular enemies moved: each
 * living boss, in id order, walks toward the nearest living hero and, after its pause and with that
 * hero within `TARGET_HALF` on both axes, starts its next attack's locked warning; at the land tick
 * the warning hits and the boss strikes for `STRIKE_TICKS`, then walks again with the other attack.
 */
export function stepBosses(state: RunState): void {
  for (const boss of [...state.bosses]) {
    const body = state.enemies.find((enemy) => enemy.id === boss.id);
    if (body !== undefined) stepBoss(state, boss, body);
  }
}

/**
 * A boss's body was defeated (research.md R5, R8; called by `defeatEnemy`, which counted the kill
 * and recorded `defeat`): records `bossDefeat`, removes its record and its warnings, so nothing
 * lands, counts it in `bossesDefeated` and drops a chest where it fell instead of a gem.
 */
export function defeatBoss(state: RunState, body: Enemy): void {
  state.bosses = state.bosses.filter((boss) => boss.id !== body.id);
  state.warnings = state.warnings.filter((warning) => warning.boss !== body.id);
  state.bossesDefeated += 1;
  recordEvent(state, 'bossDefeat', -1);
  state.chests.push({ id: state.nextId, x: body.x, y: body.y });
  state.nextId += 1;
}

/**
 * Chest pickup (research.md R8; data-model.md "Step order" step 13, after the gems): a chest whose
 * square overlaps a living hero's body square (strictly) is picked up by the first such hero in id
 * order, which records `chest`; every living hero then owes one more chest offer. Invulnerable
 * heroes pick chests up too. Chests never move.
 */
export function updateChests(state: RunState): void {
  if (state.chests.length === 0) return;
  const remaining = [];
  for (const chest of state.chests) {
    const picker = state.players.find((player) => {
      if (player.health <= 0) return false;
      const reach = heroHalf(player) + CHEST_HALF;
      return Math.abs(player.x - chest.x) < reach && Math.abs(player.y - chest.y) < reach;
    });
    if (picker === undefined) {
      remaining.push(chest);
      continue;
    }
    recordEvent(state, 'chest', picker.id);
    for (const player of state.players) {
      if (player.health > 0) player.chestsOwed += 1;
    }
  }
  state.chests = remaining;
}

/** The boss record of the enemy `id`, if that enemy is a boss. */
export function bossOf(state: RunState, id: number): Boss | undefined {
  return state.bosses.find((boss) => boss.id === id);
}
