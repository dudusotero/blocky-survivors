import { laneEnd, overlapsPath, overlapsWarning, pathPoints } from './areas';
import {
  ATTACK_DAMAGE,
  ATTACK_ENEMY_DAMAGE,
  ATTACK_PAUSE_MIN,
  ATTACK_PAUSE_STEP,
  ATTACK_PAUSE_TICKS,
  BOSS_ALARM_TICKS,
  BOSS_BASE_HEALTH,
  BOSS_HEALTH_GROWTH,
  BEAM_HALF_WIDTH,
  BEAM_MIN_LENGTH,
  BOSS_INTERVAL_TICKS,
  BURN_DAMAGE,
  BURN_ENEMY_DAMAGE,
  CHARGE_HALF_WIDTH,
  CHEST_HALF,
  CHARGE_MIN_LENGTH,
  GLYPH_FAR,
  GLYPH_NEAR,
  GLYPH_RETARGET,
  RUNES_RADIUS,
  RUNES_SPREAD,
  SLAM_RADIUS,
  SPAWN_HALF,
  STREAK_BURN_TICKS,
  STREAK_DASH_TICKS,
  STREAK_FAR,
  STREAK_NEAR,
  STREAK_PATH_HALF_WIDTH,
  STREAK_PATH_OVERSHOOT,
  STREAK_WARN_TICKS,
  STRIKE_TICKS,
  TARGET_HALF,
  WARN_TICKS,
} from './balance';
import { defeatEnemy, dropFallenTiles } from './combat';
import { ENEMY_STATS, isBoss } from './enemies';
import { recordEvent } from './events';
import { nextFloat, nextInt } from './rng';
import { bulwarkOn } from './skills';
import { endSkillEffect } from './skillStep';
import { contactFactor, heroHalf } from './stats';
import { TURN, turnAngle, turnCosSin } from './trig';
import type {
  Boss,
  BossAttack,
  BossKind,
  BossMove,
  BossSchedule,
  BossSide,
  Enemy,
  Player,
  Point,
  RunConfig,
  RunState,
  Warning,
} from './types';

/**
 * Bosses (specs/019-bosses-anvil, specs/024-bosses-streak-glyph): the schedule by kind and round
 * (024 research.md R1, R2), the walks and attacks with their locked warning areas (019 R5, R6; 024
 * R3 to R6), the landing that hits once per attack (024 R4), Streak's dash and burning paths (024
 * R6, R7) and the defeat (019 R8). A boss's body is an enemy of its kind in `state.enemies`; its
 * own data is the record of the same id in `state.bosses`.
 */

/** Sides of the spawn square in the order of the alarm's side draw. */
const SIDES: readonly BossSide[] = ['top', 'right', 'bottom', 'left'];

/** The kind of the n-th boss is `BOSS_ORDER[(n − 1) mod 3]` (024 research.md R1). */
export const BOSS_ORDER: readonly BossKind[] = Object.freeze(['anvil', 'streak', 'glyph']);

/** Turn offsets from θ of the three outer Runes circles: 60°, 180° and 300° (024 research.md R9). */
const RUNES_OFFSETS: readonly number[] = Object.freeze([TURN / 6, TURN / 2, (TURN * 5) / 6]);

/** The round of the n-th boss: ⌈n / 3⌉. */
export function roundOf(n: number): number {
  return Math.floor((n + 2) / 3);
}

/** The kind of the n-th boss by `BOSS_ORDER`. */
export function kindOf(n: number): BossKind {
  return BOSS_ORDER[(n - 1) % BOSS_ORDER.length] ?? 'anvil';
}

/**
 * The schedule of the first boss of a run: due at `BOSS_INTERVAL_TICKS` by the order, or in test
 * mode (`config.firstBoss`) at its tick, of its kind and in its round; n stays 1 either way.
 */
export function firstBoss(config: Pick<RunConfig, 'firstBoss'>): BossSchedule {
  const test = config.firstBoss;
  if (test === undefined) return scheduled(1, BOSS_INTERVAL_TICKS);
  return scheduled(1, test.due, test.kind, test.round);
}

function scheduled(
  cycle: number,
  due: number,
  kind: BossKind = kindOf(cycle),
  round: number = roundOf(cycle),
): BossSchedule {
  return { kind, cycle, round, due, alarm: null, arrive: null, side: null, offset: null };
}

/** The walking pause before each attack of a boss in `round`: 120, 20 fewer per round, at least 60. */
export function attackPause(round: number): number {
  return Math.max(ATTACK_PAUSE_MIN, ATTACK_PAUSE_TICKS - ATTACK_PAUSE_STEP * (round - 1));
}

/** Health at arrival of a boss of `kind` in `round` with `living` living heroes (024 research.md R2). */
export function bossHealth(kind: BossKind, round: number, living: number): number {
  return BOSS_BASE_HEALTH[kind] * (1 + BOSS_HEALTH_GROWTH * (round - 1)) * living;
}

/**
 * The move of a boss of `kind` in `round` after `attacks` moves (024 research.md R3): Streak always
 * marks a path; in round 1 Anvil alternates Charge and Slam and Glyph Runes and Beam; from round 2 both
 * cycle A, B, A+B (Charge+Slam, Runes+Beam), indexed by `attacks`.
 */
export function moveAt(kind: BossKind, round: number, attacks: number): BossMove {
  if (kind === 'streak') return 'path';
  const cycle: readonly BossMove[] =
    kind === 'glyph'
      ? round >= 2
        ? ['runes', 'beam', 'runes+beam']
        : ['runes', 'beam']
      : round >= 2
        ? ['charge', 'slam', 'charge+slam']
        : ['charge', 'slam'];
  return cycle[attacks % cycle.length]!;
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
 * living hero with the lowest id, of the schedule's kind and round, takes the next id and the next
 * boss is scheduled at `(n + 1) × BOSS_INTERVAL_TICKS` with its own kind and round.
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
  const health = bossHealth(next.kind, next.round, living.length);
  const id = state.nextId;
  state.nextId += 1;
  state.enemies.push({ id, kind: next.kind, x, y, px: x, py: y, health });
  state.bosses.push({
    id,
    kind: next.kind,
    cycle: next.cycle,
    round: next.round,
    maxHealth: health,
    target: anchor.id,
    attack: moveAt(next.kind, next.round, 0),
    attacks: 0,
    phase: 'walk',
    phaseEnd: state.tick + attackPause(next.round),
    rushTo: null,
    dash: null,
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

/**
 * The hero `boss` walks for this tick: the nearest living one, except that Glyph keeps its current
 * target while that hero lives unless the nearest is nearer by more than `GLYPH_RETARGET` units.
 */
function walkTarget(state: RunState, boss: Boss, body: Enemy): Player | undefined {
  const nearest = nearestLiving(state, body.x, body.y);
  if (boss.kind !== 'glyph' || nearest === undefined || nearest.id === boss.target) return nearest;
  const current = state.players.find((p) => p.id === boss.target && p.health > 0);
  if (current === undefined) return nearest;
  const cx = current.x - body.x;
  const cy = current.y - body.y;
  const nx = nearest.x - body.x;
  const ny = nearest.y - body.y;
  const toCurrent = Math.sqrt(cx * cx + cy * cy);
  const toNearest = Math.sqrt(nx * nx + ny * ny);
  return toCurrent - toNearest > GLYPH_RETARGET ? nearest : current;
}

/** A warning with every shape's fields: the given ones set, the others null. */
function warning(
  boss: Boss,
  attack: BossAttack,
  start: number,
  land: number,
  area: Pick<Warning, 'shape' | 'x' | 'y'> & Partial<Warning>,
): Warning {
  return {
    boss: boss.id,
    attack,
    shape: area.shape,
    x: area.x,
    y: area.y,
    radius: area.radius ?? null,
    angle: area.angle ?? null,
    length: area.length ?? null,
    halfWidth: area.halfWidth ?? null,
    side: area.side ?? null,
    points: area.points ?? null,
    start,
    land,
  };
}

/**
 * The locked areas of `boss`'s current move, aimed from `body` at `target` at tick `start`
 * (019 research.md R5; 024 R5, R9): a Slam's circle, a Charge's lane, Streak's path, Glyph's four
 * Runes circles (one on the target, three at `RUNES_SPREAD` along θ + 60°, 180°, 300°) or its Beam
 * lane (from its centre along θ, twice the distance and at least `BEAM_MIN_LENGTH`).
 */
export function warningsFor(boss: Boss, body: Enemy, target: Player, start: number): Warning[] {
  // A pair shows both attacks' areas with one `start` and one `land` (024 research.md R3).
  if (boss.attack === 'charge+slam') {
    return [
      ...attackWarnings(boss, 'charge', body, target, start),
      ...attackWarnings(boss, 'slam', body, target, start),
    ];
  }
  if (boss.attack === 'runes+beam') {
    return [
      ...attackWarnings(boss, 'runes', body, target, start),
      ...attackWarnings(boss, 'beam', body, target, start),
    ];
  }
  return attackWarnings(boss, boss.attack, body, target, start);
}

/** The locked areas of one `attack` of `boss`, aimed from `body` at `target` at tick `start`. */
function attackWarnings(
  boss: Boss,
  attack: BossAttack,
  body: Enemy,
  target: Player,
  start: number,
): Warning[] {
  const dx = target.x - body.x;
  const dy = target.y - body.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const angle = turnAngle(dx, dy);
  if (attack === 'slam') {
    return [
      warning(boss, 'slam', start, start + WARN_TICKS, {
        shape: 'circle',
        x: body.x,
        y: body.y,
        radius: SLAM_RADIUS,
      }),
    ];
  }
  if (attack === 'charge') {
    return [
      warning(boss, 'charge', start, start + WARN_TICKS, {
        shape: 'lane',
        x: body.x,
        y: body.y,
        angle,
        length: Math.max(CHARGE_MIN_LENGTH, 2 * distance),
        halfWidth: CHARGE_HALF_WIDTH,
      }),
    ];
  }
  if (attack === 'path') {
    // The side alternates with each path, clockwise (screen right) first (024 research.md R5).
    const side = boss.attacks % 2 === 0 ? 1 : -1;
    const length = distance + STREAK_PATH_OVERSHOOT;
    return [
      warning(boss, 'path', start, start + STREAK_WARN_TICKS, {
        shape: 'path',
        x: body.x,
        y: body.y,
        angle,
        length,
        halfWidth: STREAK_PATH_HALF_WIDTH,
        side,
        points: pathPoints(body.x, body.y, angle, length, side),
      }),
    ];
  }
  if (attack === 'runes') {
    const land = start + WARN_TICKS;
    const circles = [
      warning(boss, 'runes', start, land, {
        shape: 'circle',
        x: target.x,
        y: target.y,
        radius: RUNES_RADIUS,
      }),
    ];
    for (const offset of RUNES_OFFSETS) {
      const { cos, sin } = turnCosSin(angle + offset);
      circles.push(
        warning(boss, 'runes', start, land, {
          shape: 'circle',
          x: target.x + cos * RUNES_SPREAD,
          y: target.y + sin * RUNES_SPREAD,
          radius: RUNES_RADIUS,
        }),
      );
    }
    return circles;
  }
  if (attack === 'beam') {
    return [
      warning(boss, 'beam', start, start + WARN_TICKS, {
        shape: 'lane',
        x: body.x,
        y: body.y,
        angle,
        length: Math.max(BEAM_MIN_LENGTH, 2 * distance),
        halfWidth: BEAM_HALF_WIDTH,
      }),
    ];
  }
  return [];
}

/**
 * Lands one attack, made of `areas` (024 research.md R4): each living hero whose body square
 * overlaps any of them loses `ATTACK_DAMAGE` times its contact factor once (nothing when
 * invulnerable or under Bulwark) and records `hurt` and `attackHit`; a hero brought to 0 falls as with contact
 * damage. Each regular enemy overlapping any of them loses `ATTACK_ENEMY_DAMAGE` once and,
 * defeated, drops its gem and counts as a kill of `credit`'s player.
 */
function landAttack(state: RunState, areas: readonly Warning[], credit: number): void {
  const overlapsAny = (x: number, y: number, half: number): boolean =>
    areas.some((area) => overlapsWarning(area, x, y, half));
  if (!state.invulnerable) {
    for (const player of state.players) {
      if (player.health <= 0 || bulwarkOn(player)) continue;
      if (!overlapsAny(player.x, player.y, heroHalf(player))) continue;
      const damage = ATTACK_DAMAGE * contactFactor(player);
      if (damage <= 0) continue;
      player.health = Math.max(0, player.health - damage);
      recordEvent(state, 'hurt', player.id);
      recordEvent(state, 'attackHit', player.id);
      if (player.health <= 0) {
        dropFallenTiles(player);
        endSkillEffect(player);
      }
    }
  }
  for (let index = 0; index < state.enemies.length;) {
    const enemy = state.enemies[index]!;
    if (isBoss(enemy) || !overlapsAny(enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)) {
      index += 1;
      continue;
    }
    enemy.health -= ATTACK_ENEMY_DAMAGE;
    if (enemy.health <= 0) defeatEnemy(state, index, credit);
    else index += 1;
  }
}

/** The point at `distance` along the polyline `points` (its last point beyond its length). */
function alongPolyline(points: readonly Point[], distance: number): Point {
  let left = distance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (left <= length && length > 0) {
      return { x: a.x + (dx * left) / length, y: a.y + (dy * left) / length };
    }
    left -= length;
  }
  const last = points[points.length - 1] ?? { x: 0, y: 0 };
  return { x: last.x, y: last.y };
}

/** The length of the polyline `points`. */
function polylineLength(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i]!.x - points[i - 1]!.x;
    const dy = points[i]!.y - points[i - 1]!.y;
    total += Math.sqrt(dx * dx + dy * dy);
  }
  return total;
}

/**
 * One walking tick of `body` toward or around `target` (024 research.md R6): Anvil walks straight
 * at it; Streak flies toward it beyond `STREAK_FAR`, away inside `STREAK_NEAR` and clockwise on
 * screen (y downward) along `(−r.y, r.x) / d` inside the band, where r runs from the target to
 * Streak; Glyph floats away inside `GLYPH_NEAR`, toward beyond `GLYPH_FAR` and stands between (R8).
 */
function walk(body: Enemy, target: Player): void {
  const speed = ENEMY_STATS[body.kind].speed;
  const rx = body.x - target.x;
  const ry = body.y - target.y;
  const distance = Math.sqrt(rx * rx + ry * ry);
  if (body.kind === 'streak') {
    if (distance === 0) {
      body.x += speed;
      return;
    }
    if (distance > STREAK_FAR) {
      body.x -= (rx / distance) * speed;
      body.y -= (ry / distance) * speed;
    } else if (distance < STREAK_NEAR) {
      body.x += (rx / distance) * speed;
      body.y += (ry / distance) * speed;
    } else {
      body.x += (-ry / distance) * speed;
      body.y += (rx / distance) * speed;
    }
    return;
  }
  if (body.kind === 'glyph') {
    if (distance === 0) {
      body.x += speed;
    } else if (distance < GLYPH_NEAR) {
      body.x += (rx / distance) * speed;
      body.y += (ry / distance) * speed;
    } else if (distance > GLYPH_FAR) {
      body.x -= (rx / distance) * speed;
      body.y -= (ry / distance) * speed;
    }
    return;
  }
  if (distance <= speed) {
    body.x = target.x;
    body.y = target.y;
  } else {
    body.x -= (rx / distance) * speed;
    body.y -= (ry / distance) * speed;
  }
}

/** One boss's tick: walk, warn or strike (019 research.md R5; 024 R3 to R7). */
function stepBoss(state: RunState, boss: Boss, body: Enemy): void {
  const tick = state.tick;
  if (boss.phase === 'walk') {
    const target = walkTarget(state, boss, body);
    if (target === undefined) return;
    boss.target = target.id;
    const dx = target.x - body.x;
    const dy = target.y - body.y;
    if (tick >= boss.phaseEnd && Math.abs(dx) <= TARGET_HALF && Math.abs(dy) <= TARGET_HALF) {
      const warnings = warningsFor(boss, body, target, tick);
      const first = warnings[0];
      if (first !== undefined) {
        for (const area of warnings) state.warnings.push(area);
        recordEvent(state, 'attackWarn', -1, boss.kind);
        boss.phase = 'warn';
        boss.phaseEnd = first.land;
        return;
      }
    }
    walk(body, target);
    return;
  }
  if (boss.phase === 'warn') {
    if (tick < boss.phaseEnd) return;
    const landing = state.warnings.filter((w) => w.boss === boss.id && w.land <= tick);
    state.warnings = state.warnings.filter((w) => !(w.boss === boss.id && w.land <= tick));
    const attacks: BossAttack[] = [];
    for (const area of landing) if (!attacks.includes(area.attack)) attacks.push(area.attack);
    for (const attack of attacks) {
      landAttack(
        state,
        landing.filter((area) => area.attack === attack),
        boss.target,
      );
    }
    recordEvent(state, 'attackImpact', -1, boss.kind);
    const lane = landing.find((w) => w.shape === 'lane' && w.attack === 'charge');
    boss.rushTo =
      (boss.attack === 'charge' || boss.attack === 'charge+slam') && lane !== undefined
        ? laneEnd(lane)
        : null;
    const path = landing.find((w) => w.shape === 'path');
    boss.phase = 'strike';
    if (path !== undefined && path.points !== null) {
      // Streak dashes along its path; the path burns from the next tick (024 research.md R6, R7).
      boss.dash = path.points.map((point) => ({ x: point.x, y: point.y }));
      boss.phaseEnd = tick + STREAK_DASH_TICKS;
      state.burns.push({
        boss: boss.id,
        angle: path.angle ?? 0,
        side: path.side ?? 1,
        length: path.length ?? 0,
        halfWidth: path.halfWidth ?? 0,
        points: path.points.map((point) => ({ x: point.x, y: point.y })),
        end: tick + STREAK_BURN_TICKS,
      });
    } else {
      boss.phaseEnd = tick + STRIKE_TICKS;
    }
    return;
  }
  // Strike: a Charge rushes to the lane's far end, reached exactly at `phaseEnd`; Streak's dash
  // reaches the path's far end at `phaseEnd`, at distance L × k / 30 on tick land + k; others stand.
  if (boss.rushTo !== null) {
    const left = boss.phaseEnd - tick + 1;
    body.x += (boss.rushTo.x - body.x) / left;
    body.y += (boss.rushTo.y - body.y) / left;
  }
  if (boss.dash !== null) {
    const k = STREAK_DASH_TICKS - (boss.phaseEnd - tick);
    const at = alongPolyline(boss.dash, (polylineLength(boss.dash) * k) / STREAK_DASH_TICKS);
    body.x = at.x;
    body.y = at.y;
  }
  if (tick < boss.phaseEnd) return;
  boss.phase = 'walk';
  boss.phaseEnd = tick + attackPause(boss.round);
  boss.attacks += 1;
  boss.attack = moveAt(boss.kind, boss.round, boss.attacks);
  boss.rushTo = null;
  boss.dash = null;
}

/**
 * Boss step of a tick (data-model.md "Step order" step 6), after the regular enemies moved: each
 * living boss, in id order, walks (toward, or around, the nearest living hero) and, after its pause
 * and with that hero within `TARGET_HALF` on both axes, starts its next move's locked warnings; at
 * the land tick each attack hits once and the boss strikes, then walks again with its next move.
 */
export function stepBosses(state: RunState): void {
  for (const boss of [...state.bosses]) {
    const body = state.enemies.find((enemy) => enemy.id === boss.id);
    if (body !== undefined) stepBoss(state, boss, body);
  }
}

/**
 * Burning paths of a tick (024 research.md R7; data-model.md "Step order" step 6b, after the
 * bosses): burns whose `end` has passed are removed; each burn burns on ticks `land + 1` to `end`:
 * every living hero whose body overlaps it loses `BURN_DAMAGE` times its contact factor (nothing
 * when invulnerable or under Bulwark) and records `hurt` and `burnHit`, falling as with contact damage at 0; every
 * regular enemy overlapping it loses `BURN_ENEMY_DAMAGE` and, defeated, drops its gem and counts as
 * a kill of the boss's target.
 */
export function stepBurns(state: RunState): void {
  if (state.burns.length === 0) return;
  const tick = state.tick;
  state.burns = state.burns.filter((burn) => burn.end >= tick);
  for (const burn of [...state.burns]) {
    if (tick <= burn.end - STREAK_BURN_TICKS) continue;
    if (!state.invulnerable) {
      for (const player of state.players) {
        if (player.health <= 0 || bulwarkOn(player)) continue;
        if (!overlapsPath(burn, burn.halfWidth, player.x, player.y, heroHalf(player))) continue;
        const damage = BURN_DAMAGE * contactFactor(player);
        if (damage <= 0) continue;
        player.health = Math.max(0, player.health - damage);
        recordEvent(state, 'hurt', player.id);
        recordEvent(state, 'burnHit', player.id, 'streak');
        if (player.health <= 0) {
          dropFallenTiles(player);
          endSkillEffect(player);
        }
      }
    }
    const credit = bossOf(state, burn.boss)?.target ?? 0;
    for (let index = 0; index < state.enemies.length;) {
      const enemy = state.enemies[index]!;
      if (
        isBoss(enemy) ||
        !overlapsPath(burn, burn.halfWidth, enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)
      ) {
        index += 1;
        continue;
      }
      enemy.health -= BURN_ENEMY_DAMAGE;
      if (enemy.health <= 0) defeatEnemy(state, index, credit);
      else index += 1;
    }
  }
}

/**
 * A boss's body was defeated (019 research.md R5, R8; called by `defeatEnemy`, which counted the
 * kill and recorded `defeat`): records `bossDefeat`, removes its record, its warnings and its
 * burning paths, so nothing lands or burns, counts it in `bossesDefeated` and drops a chest where
 * it fell instead of a gem.
 */
export function defeatBoss(state: RunState, body: Enemy): void {
  state.bosses = state.bosses.filter((boss) => boss.id !== body.id);
  state.warnings = state.warnings.filter((warning) => warning.boss !== body.id);
  state.burns = state.burns.filter((burn) => burn.boss !== body.id);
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
