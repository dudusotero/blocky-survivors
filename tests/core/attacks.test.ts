import { describe, expect, it } from 'vitest';
import { laneEnd, overlapsWarning, pathPoints } from '../../src/core/areas';
import {
  BEAM_HALF_WIDTH,
  BRICK_SPEED,
  CHARGE_HALF_WIDTH,
  CHARGE_MIN_LENGTH,
  FAIR_HALF_DIAGONAL,
  FAIR_REACTION_TICKS,
  RUNES_RADIUS,
  RUNES_SPREAD,
  SLAM_RADIUS,
  STREAK_BURN_TICKS,
  STREAK_DASH_TICKS,
  STREAK_PATH_HALF_WIDTH,
  STREAK_PATH_OVERSHOOT,
  STREAK_WARN_TICKS,
  STRIKE_TICKS,
  TARGET_HALF,
  WARN_MIN_TICKS,
  WARN_TICKS,
} from '../../src/core/balance';
import { moveAt } from '../../src/core/bosses';
import { defeatEnemy } from '../../src/core/combat';
import { stepRun } from '../../src/core/run';
import { TURN, turnCosSin } from '../../src/core/trig';
import type { BossAttack, BossKind, InputCommand, RunState, Warning } from '../../src/core/types';
import { runWithBoss } from './bossFixtures';

/** Boss attacks (specs/019-bosses-anvil SC-002, US1 scenarios 2 and 3). */

const STILL: InputCommand = { moveX: 0, moveY: 0 };

/** FR-004's fairness bound for an area of half width `w`. */
function fairWarnTicks(w: number): number {
  return Math.max(
    WARN_MIN_TICKS,
    Math.ceil((w + FAIR_HALF_DIAGONAL) / BRICK_SPEED) + FAIR_REACTION_TICKS,
  );
}

function count(state: RunState, kind: string, player?: number): number {
  return state.events
    .filter((e) => e.kind === kind && (player === undefined || e.player === player))
    .reduce((sum, e) => sum + e.count, 0);
}

describe('Charge and Slam areas and warning times at rounds 1 to 5 (FR-003, FR-004)', () => {
  for (let round = 1; round <= 5; round++) {
    for (const attack of ['charge', 'slam'] as const) {
      it(`${attack} at round ${round}`, () => {
        const { state } = runWithBoss({ attack, round });
        const brick = state.players[0]!;
        brick.x = 150;
        brick.y = 0;
        stepRun(state, [STILL]);
        const [warning] = state.warnings;
        expect(warning).toBeDefined();
        expect(warning!.land - warning!.start).toBe(WARN_TICKS);
        const w = attack === 'slam' ? warning!.radius! : warning!.halfWidth!;
        expect(fairWarnTicks(w)).toBeLessThanOrEqual(warning!.land - warning!.start);
        if (attack === 'slam') {
          expect(warning).toMatchObject({ shape: 'circle', x: 0, y: 0, radius: SLAM_RADIUS });
          expect(fairWarnTicks(SLAM_RADIUS)).toBe(65);
        } else {
          expect(warning).toMatchObject({
            shape: 'lane',
            x: 0,
            y: 0,
            angle: 0,
            length: 300,
            halfWidth: CHARGE_HALF_WIDTH,
          });
          expect(fairWarnTicks(CHARGE_HALF_WIDTH)).toBe(48);
        }
      });
    }
  }

  it('makes a Charge lane at least 240 long when the target hugs Anvil', () => {
    const { state } = runWithBoss({ attack: 'charge' });
    state.players[0]!.x = 0;
    state.players[0]!.y = 40;
    stepRun(state, [STILL]);
    expect(state.warnings[0]).toMatchObject({ angle: TURN / 4, length: CHARGE_MIN_LENGTH });
  });
});

/**
 * Brick placed at the area's centre (a lane's midpoint) when the warning starts, standing
 * `FAIR_REACTION_TICKS` and then walking straight out at full input; returns the warning and
 * whether Brick overlapped it at the land tick and took its hit.
 */
function escape(
  attack: BossAttack,
  start: { x: number; y: number },
  move: { x: number; y: number },
  round = 1,
): { overlapped: boolean; hit: number } {
  const { state } = runWithBoss({ attack, round });
  const brick = state.players[0]!;
  brick.x = start.x;
  brick.y = start.y;
  stepRun(state, [STILL]);
  const warning: Warning = state.warnings[0]!;
  // The lane's midpoint (or the circle's centre) is where Brick stands.
  expect(warning).toBeDefined();
  let hit = 0;
  let overlapped = false;
  while (state.tick <= warning.land) {
    const walking = state.tick > warning.start + FAIR_REACTION_TICKS;
    stepRun(state, [walking ? { moveX: move.x, moveY: move.y } : STILL]);
    hit += count(state, 'attackHit', 0);
    if (state.tick === warning.land + 1) {
      overlapped = overlapsWarning(warning, brick.x, brick.y, 20);
    }
  }
  return { overlapped, hit };
}

describe('Brick escapes every warning walking out after the reaction margin (SC-002)', () => {
  for (let round = 1; round <= 5; round++) {
    it(`walks sideways out of a Charge lane and away from a Slam's centre at round ${round}`, () => {
      // A lane of 300 from (0, 0) along +x: Brick at (150, 0) is its midpoint; out by −y or +y.
      expect(escape('charge', { x: 150, y: 0 }, { x: 0, y: 127 }, round)).toEqual({
        overlapped: false,
        hit: 0,
      });
      // A diagonal lane: Brick at (150, 150) is its midpoint; out across it.
      expect(escape('charge', { x: 150, y: 150 }, { x: -127, y: 127 }, round)).toEqual({
        overlapped: false,
        hit: 0,
      });
      // A Slam centred on Brick: out along an axis and diagonally.
      expect(escape('slam', { x: 0, y: 0 }, { x: 127, y: 0 }, round)).toEqual({
        overlapped: false,
        hit: 0,
      });
      expect(escape('slam', { x: 0, y: 0 }, { x: -127, y: -127 }, round)).toEqual({
        overlapped: false,
        hit: 0,
      });
    });
  }

  it('hits Brick that stays at the centre', () => {
    expect(escape('slam', { x: 0, y: 0 }, { x: 0, y: 0 })).toEqual({ overlapped: true, hit: 1 });
  });
});

/** A run whose boss stands far away with a hand-made Slam warning at (0, 0) landing this tick. */
function landingSlam(hero: 'dash' | 'brick'): RunState {
  const { state, boss } = runWithBoss({
    heroes: [hero],
    x: 900,
    y: 900,
    attack: 'slam',
    attacks: 1,
  });
  boss.phase = 'warn';
  boss.phaseEnd = state.tick;
  state.warnings.push({
    boss: boss.id,
    attack: 'slam',
    shape: 'circle',
    x: 0,
    y: 0,
    radius: SLAM_RADIUS,
    angle: null,
    length: null,
    halfWidth: null,
    side: null,
    points: null,
    start: state.tick - WARN_TICKS,
    land: state.tick,
  });
  return state;
}

describe('hit rule at the land tick (FR-004, US1 scenario 2)', () => {
  it('takes 120 from Dash overlapping by one unit and nothing from Dash just outside', () => {
    const inside = landingSlam('dash');
    inside.players[0]!.x = SLAM_RADIUS + 12 - 1;
    stepRun(inside, [STILL]);
    expect(inside.players[0]!.health).toBe(600 - 120);
    expect(count(inside, 'attackHit', 0)).toBe(1);
    expect(count(inside, 'hurt', 0)).toBe(1);
    expect(count(inside, 'attackImpact')).toBe(1);
    expect(inside.warnings).toEqual([]);

    const outside = landingSlam('dash');
    outside.players[0]!.x = SLAM_RADIUS + 12;
    stepRun(outside, [STILL]);
    expect(outside.players[0]!.health).toBe(600);
    expect(count(outside, 'attackHit')).toBe(0);
    expect(count(outside, 'attackImpact')).toBe(1);
  });

  it('takes 75 from Brick (its armor) overlapping by one unit', () => {
    const state = landingSlam('brick');
    state.players[0]!.x = SLAM_RADIUS + 20 - 1;
    stepRun(state, [STILL]);
    // Brick regenerates after the hit in the same tick.
    expect(state.players[0]!.health).toBe(900 - 75 + 0.0625);
  });

  it('takes nothing in invulnerable mode', () => {
    const state = landingSlam('dash');
    (state as { invulnerable: boolean }).invulnerable = true;
    stepRun(state, [STILL]);
    expect(state.players[0]!.health).toBe(600);
  });

  it('defeats a Cube inside the area, which drops a gem and counts as a kill', () => {
    const state = landingSlam('dash');
    state.players[0]!.x = 250;
    state.enemies.push({ id: 999, kind: 'cube', x: 0, y: 0, px: 0, py: 0, health: 2 });
    stepRun(state, [STILL]);
    expect(state.enemies.some((e) => e.id === 999)).toBe(false);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
  });

  it('enters the strike after the land and walks again with the other attack', () => {
    const state = landingSlam('dash');
    state.players[0]!.x = 250;
    const boss = state.bosses[0]!;
    const land = state.tick;
    stepRun(state, [STILL]);
    expect([boss.phase, boss.phaseEnd]).toEqual(['strike', land + STRIKE_TICKS]);
    while (state.tick <= land + STRIKE_TICKS) stepRun(state, [STILL]);
    // The slam was move 1 (attacks 1), so the next move (attacks 2) is a Charge.
    expect([boss.phase, boss.attack, boss.phaseEnd]).toEqual(['walk', 'charge', land + 20 + 120]);
  });
});

describe('the warning is locked and dies with its boss (R5)', () => {
  it('never moves while the target walks away', () => {
    const { state } = runWithBoss({ heroes: ['dash'], attack: 'charge' });
    state.players[0]!.x = 150;
    stepRun(state, [STILL]);
    const locked = JSON.stringify(state.warnings);
    for (let i = 0; i < WARN_TICKS - 1; i++) {
      stepRun(state, [{ moveX: 0, moveY: 127 }]);
      expect(JSON.stringify(state.warnings)).toBe(locked);
    }
  });

  it('rushes a Charge to the lane end in the strike', () => {
    const { state, body } = runWithBoss({ heroes: ['dash'], attack: 'charge' });
    state.players[0]!.x = 150;
    state.players[0]!.y = 200;
    stepRun(state, [STILL]);
    const warning = state.warnings[0]!;
    // Step clear of the lane, then let it land and rush.
    while (state.tick <= warning.land + STRIKE_TICKS) stepRun(state, [{ moveX: -127, moveY: 0 }]);
    // The lane's far end: twice the target's distance along the integer angle nearest it.
    const end = laneEnd(warning);
    expect(body.x).toBeCloseTo(end.x, 6);
    expect(body.y).toBeCloseTo(end.y, 6);
    expect(Math.abs(end.x - 300) + Math.abs(end.y - 400)).toBeLessThan(1);
  });

  it('removes the warning when the boss is defeated during it, and nothing lands', () => {
    const { state } = runWithBoss({ heroes: ['dash'], attack: 'slam' });
    stepRun(state, [STILL]);
    const warning = state.warnings[0]!;
    const index = state.enemies.findIndex((e) => e.kind === 'anvil');
    const kills = state.kills;
    defeatEnemy(state, index, 0);
    expect(state.warnings).toEqual([]);
    expect(state.bosses).toEqual([]);
    expect([state.kills, state.bossesDefeated, state.gems.length]).toEqual([kills + 1, 1, 0]);
    expect(count(state, 'bossDefeat')).toBe(1);
    const health = state.players[0]!.health;
    let impacts = 0;
    while (state.tick <= warning.land) {
      stepRun(state, [STILL]);
      impacts += count(state, 'attackImpact');
    }
    expect(impacts).toBe(0);
    expect(state.players[0]!.health).toBe(health);
  });
});

/** Streak's path, dash and burn (specs/024-bosses-streak-glyph SC-002, US1 scenarios 1 to 3). */

/**
 * A Streak at the origin that locks its path at once at the hero, placed at `target` (Streak in
 * `walk` with `attacks` moves made); returns the run after the tick that locked the warning.
 */
function lockedPath(
  options: {
    heroes?: ['dash'] | ['brick'];
    target?: { x: number; y: number };
    attacks?: number;
    round?: number;
    invulnerable?: boolean;
  } = {},
) {
  const run = runWithBoss({
    heroes: options.heroes ?? ['dash'],
    kind: 'streak',
    attacks: options.attacks ?? 0,
    round: options.round ?? 1,
    invulnerable: options.invulnerable ?? false,
  });
  const hero = run.state.players[0]!;
  hero.x = hero.px = options.target?.x ?? 120;
  hero.y = hero.py = options.target?.y ?? 0;
  stepRun(run.state, [STILL]);
  const warning = run.state.warnings[0]!;
  expect(warning).toBeDefined();
  return { ...run, hero, warning };
}

/** Places the hero at (x, y) standing still there. */
function placeHero(state: RunState, x: number, y: number): void {
  const hero = state.players[0]!;
  hero.x = hero.px = x;
  hero.y = hero.py = y;
}

/**
 * Steps `state` standing still until it has processed tick `tick`; fails instead of hanging when
 * the run stops advancing (a fallen hero) before then.
 */
function stillThrough(state: RunState, tick: number): void {
  for (let i = 0; state.tick <= tick; i++) {
    if (i >= 5000) throw new Error(`the run stopped at tick ${state.tick} before tick ${tick}`);
    stepRun(state, [STILL]);
  }
}

describe("Streak's path warning (FR-003, R5)", () => {
  it('locks three lanes from Streak through the target, 60 ticks, turning right then left', () => {
    const first = lockedPath().warning;
    expect(first).toMatchObject({
      attack: 'path',
      shape: 'path',
      x: 0,
      y: 0,
      angle: 0,
      length: 120 + STREAK_PATH_OVERSHOOT,
      halfWidth: STREAK_PATH_HALF_WIDTH,
      side: 1,
      radius: null,
    });
    expect(first.points).toEqual(pathPoints(0, 0, 0, 200, 1));
    expect(first.land - first.start).toBe(STREAK_WARN_TICKS);
    expect(lockedPath({ attacks: 1 }).warning.side).toBe(-1);
    expect(lockedPath({ attacks: 2 }).warning.side).toBe(1);
    expect(fairWarnTicks(STREAK_PATH_HALF_WIDTH)).toBe(45);
    expect(fairWarnTicks(STREAK_PATH_HALF_WIDTH)).toBeLessThanOrEqual(STREAK_WARN_TICKS);
  });
});

describe('Brick walks out of every Streak path after the reaction margin (SC-002, R10)', () => {
  /** The 24 escape directions as integer input axes, every 15°. */
  const DIRECTIONS = Array.from({ length: 24 }, (_, i) => {
    const { cos, sin } = turnCosSin(i * 210);
    return { moveX: Math.round(127 * cos), moveY: Math.round(127 * sin) };
  });

  /** Whether Brick placed at `from` when the path locks escapes it in some direction. */
  function escapes(state: RunState, warning: Warning, from: { x: number; y: number }): boolean {
    return DIRECTIONS.some((move) => {
      const run = structuredClone(state);
      placeHero(run, from.x, from.y);
      let hit = 0;
      while (run.tick <= warning.land) {
        stepRun(run, [run.tick > warning.start + FAIR_REACTION_TICKS ? move : STILL]);
        hit += count(run, 'attackHit', 0);
      }
      const brick = run.players[0]!;
      return hit === 0 && !overlapsWarning(warning, brick.x, brick.y, 20);
    });
  }

  for (let round = 1; round <= 5; round++) {
    it(`escapes from each segment's midpoint at round ${round}`, () => {
      const failures: string[] = [];
      for (let bearing = 0; bearing < TURN; bearing += 420) {
        for (const distance of [160, 260, 400]) {
          const { cos, sin } = turnCosSin(bearing);
          const target = { x: distance * cos, y: distance * sin };
          if (Math.abs(target.x) > TARGET_HALF || Math.abs(target.y) > TARGET_HALF) continue;
          for (const attacks of [0, 1]) {
            const { state, warning } = lockedPath({ heroes: ['brick'], target, attacks, round });
            const points = warning.points!;
            for (let segment = 1; segment <= 3; segment++) {
              const a = points[segment - 1]!;
              const b = points[segment]!;
              const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
              if (!escapes(state, warning, middle)) {
                failures.push(
                  `bearing ${bearing} distance ${distance} side ${warning.side} segment ${segment}`,
                );
              }
            }
          }
        }
      }
      expect(failures).toEqual([]);
    }, 60_000);
  }

  it('hits Brick that stays at a segment midpoint', () => {
    const { state, warning } = lockedPath({ heroes: ['brick'] });
    placeHero(state, 200, 80);
    let hit = 0;
    while (state.tick <= warning.land) {
      stepRun(state, [STILL]);
      hit += count(state, 'attackHit', 0);
    }
    expect(hit).toBe(1);
  });
});

describe("Streak's path lands once, dashes and burns (FR-003, US1 scenarios 1 to 3)", () => {
  it('takes 120 from Dash overlapping a lane by one unit, once even across two lanes, and nothing just outside', () => {
    const taken = (x: number, y: number, hero: 'dash' | 'brick' = 'dash') => {
      const { state, warning } = lockedPath({ heroes: [hero] });
      placeHero(state, x, y);
      stillThrough(state, warning.land - 1);
      const before = state.players[0]!.health;
      stillThrough(state, warning.land);
      return {
        lost: before - state.players[0]!.health,
        hits: count(state, 'attackHit', 0),
        impacts: count(state, 'attackImpact'),
      };
    };
    // Lane 1 runs along +x from (0, 0) to (200, 0) with half width 24; Dash's half is 12.
    expect(taken(100, 24 + 12 - 1)).toEqual({ lost: 120, hits: 1, impacts: 1 });
    expect(taken(100, 24 + 12)).toEqual({ lost: 0, hits: 0, impacts: 1 });
    // At the first turn Dash overlaps lanes 1 and 2: still one hit.
    expect(taken(200, 0)).toEqual({ lost: 120, hits: 1, impacts: 1 });
    // Brick's armor; it regenerates after the hit in the same tick.
    expect(taken(100, 24 + 20 - 1, 'brick').lost).toBe(75 - 0.0625);
  });

  it('dashes to P3 at land + 30 and burns 2 per tick on a hero until its end, then nothing', () => {
    const { state, warning, body } = lockedPath();
    const points = warning.points!;
    stillThrough(state, warning.land);
    expect(state.burns).toHaveLength(1);
    expect(state.burns[0]).toMatchObject({ boss: body.id, end: warning.land + STREAK_BURN_TICKS });
    stillThrough(state, warning.land + STREAK_DASH_TICKS);
    expect(body.x).toBeCloseTo(points[3]!.x, 6);
    expect(body.y).toBeCloseTo(points[3]!.y, 6);
    // Dash stands on lane 1 after Streak passed.
    placeHero(state, 60, 0);
    const lost: number[] = [];
    let burnHits = 0;
    const until = warning.land + STREAK_BURN_TICKS + 10;
    for (let i = 0; state.tick <= until; i++) {
      // A run that stops advancing (a fallen hero) fails here instead of hanging the test.
      if (i >= 400) throw new Error(`the run stopped at tick ${state.tick} before tick ${until}`);
      const before = state.players[0]!.health;
      stepRun(state, [STILL]);
      lost.push(before - state.players[0]!.health);
      burnHits += count(state, 'burnHit', 0);
    }
    const burning = STREAK_BURN_TICKS - STREAK_DASH_TICKS;
    expect(lost.slice(0, burning)).toEqual(Array.from({ length: burning }, () => 2));
    expect(lost.slice(burning)).toEqual(Array.from({ length: 10 }, () => 0));
    expect(burnHits).toBe(burning);
    expect(state.burns).toEqual([]);
  });

  it('defeats a Cube on the burn within 3 ticks; it drops a gem and counts as a kill', () => {
    const { state, warning } = lockedPath();
    stillThrough(state, warning.land + STREAK_DASH_TICKS);
    const kills = state.kills;
    const gems = state.gems.length;
    state.enemies.push({ id: 999, kind: 'cube', x: 200, y: 80, px: 200, py: 80, health: 6 });
    stillThrough(state, state.tick + 2);
    expect(state.enemies.some((e) => e.id === 999)).toBe(false);
    expect([state.kills, state.gems.length]).toEqual([kills + 1, gems + 1]);
  });

  it('lands its next path at least 150 ticks later, on the other side', () => {
    const { state, warning } = lockedPath({ heroes: ['brick'], invulnerable: true });
    let next: Warning | undefined;
    while (next === undefined && state.tick < warning.land + 1000) {
      stepRun(state, [STILL]);
      next = state.warnings.find((w) => w.land > warning.land);
    }
    expect(next).toBeDefined();
    expect(next!.land - warning.land).toBeGreaterThanOrEqual(STREAK_BURN_TICKS);
    expect([warning.side, next!.side]).toEqual([1, -1]);
  });

  it('removes its path and its burn when defeated, so nothing lands or burns', () => {
    const during = lockedPath();
    defeatEnemy(during.state, during.state.enemies.indexOf(during.body), 0);
    expect(during.state.warnings).toEqual([]);

    const { state, warning, body } = lockedPath();
    stillThrough(state, warning.land + 5);
    expect(state.burns).toHaveLength(1);
    defeatEnemy(state, state.enemies.indexOf(body), 0);
    expect([state.burns, state.warnings, state.bosses]).toEqual([[], [], []]);
    placeHero(state, 60, 0);
    const health = state.players[0]!.health;
    stillThrough(state, state.tick + 10);
    expect(state.players[0]!.health).toBe(health);
  });
});

/** Glyph's Runes and Beam (specs/024-bosses-streak-glyph SC-002, US2 scenarios 1 and 3). */

/**
 * A Glyph at the origin that locks `attack` at once at the hero, placed at `target`; returns the
 * run after the tick that locked the warnings.
 */
function lockedGlyph(
  options: {
    heroes?: ['dash'] | ['brick'];
    attack?: 'runes' | 'beam';
    target?: { x: number; y: number };
    round?: number;
  } = {},
) {
  const run = runWithBoss({
    heroes: options.heroes ?? ['dash'],
    kind: 'glyph',
    attack: options.attack ?? 'runes',
    attacks: options.attack === 'beam' ? 1 : 0,
    round: options.round ?? 1,
  });
  placeHero(run.state, options.target?.x ?? 230, options.target?.y ?? 0);
  stepRun(run.state, [STILL]);
  const warnings = [...run.state.warnings];
  expect(warnings.length).toBeGreaterThan(0);
  return { ...run, warnings };
}

describe("Glyph's Runes and Beam areas (FR-005, US2 scenario 1, R9)", () => {
  it('locks four circles of 56: one on the target, three 150 away at θ + 60°, 180°, 300°', () => {
    const { warnings } = lockedGlyph({ target: { x: 0, y: 230 } });
    expect(warnings).toHaveLength(4);
    for (const w of warnings) {
      expect(w).toMatchObject({ attack: 'runes', shape: 'circle', radius: RUNES_RADIUS });
      expect(w.land - w.start).toBe(WARN_TICKS);
    }
    // θ = 90° (straight down on screen): the outer centres at 150°, 270° and 30°.
    const expected = [0, 1260 + 840, 1260 + 2520, 1260 + 4200].map((units, i) => {
      if (i === 0) return { x: 0, y: 230 };
      const { cos, sin } = turnCosSin(units);
      return { x: RUNES_SPREAD * cos, y: 230 + RUNES_SPREAD * sin };
    });
    warnings.forEach((w, i) => {
      expect(w.x).toBeCloseTo(expected[i]!.x, 9);
      expect(w.y).toBeCloseTo(expected[i]!.y, 9);
    });
    expect(warnings[2]!.x).toBeCloseTo(0, 9);
    expect(warnings[2]!.y).toBeCloseTo(80, 9);
    expect(fairWarnTicks(RUNES_RADIUS)).toBe(61);
    expect(fairWarnTicks(RUNES_RADIUS)).toBeLessThanOrEqual(WARN_TICKS);
  });

  it('locks a Beam lane of 24 through the target, twice its distance and at least 240', () => {
    const far = lockedGlyph({ attack: 'beam', target: { x: 230, y: 0 } }).warnings;
    expect(far).toEqual([
      expect.objectContaining({
        attack: 'beam',
        shape: 'lane',
        x: 0,
        y: 0,
        angle: 0,
        length: 460,
        halfWidth: BEAM_HALF_WIDTH,
      }),
    ]);
    expect(far[0]!.land - far[0]!.start).toBe(WARN_TICKS);
    expect(lockedGlyph({ attack: 'beam', target: { x: 0, y: 100 } }).warnings[0]).toMatchObject({
      angle: 1260,
      length: 240,
    });
    expect(fairWarnTicks(BEAM_HALF_WIDTH)).toBe(45);
  });

  it('alternates Runes and Beam, starting with Runes', () => {
    const { state, warnings } = lockedGlyph({ heroes: ['brick'] });
    expect(warnings[0]!.attack).toBe('runes');
    let next: Warning | undefined;
    while (next === undefined && state.tick < warnings[0]!.land + 1000) {
      placeHero(state, 230, 0);
      stepRun(state, [STILL]);
      next = state.warnings.find((w) => w.land > warnings[0]!.land);
    }
    expect(next?.attack).toBe('beam');
  });
});

describe('Brick walks out of every Runes circle and Beam (SC-002, R10)', () => {
  const DIRECTIONS = Array.from({ length: 24 }, (_, i) => {
    const { cos, sin } = turnCosSin(i * 210);
    return { moveX: Math.round(127 * cos), moveY: Math.round(127 * sin) };
  });

  /** Whether Brick placed at `from` when the areas lock is outside all of them at `land`. */
  function escapes(state: RunState, warnings: Warning[], from: { x: number; y: number }): boolean {
    const land = warnings[0]!.land;
    const start = warnings[0]!.start;
    return DIRECTIONS.some((move) => {
      const run = structuredClone(state);
      placeHero(run, from.x, from.y);
      let hit = 0;
      for (let steps = 0; run.tick <= land; steps++) {
        if (steps > land - start + 60)
          throw new Error(`run stuck at tick ${run.tick} before ${land}`);
        stepRun(run, [run.tick > start + FAIR_REACTION_TICKS ? move : STILL]);
        hit += count(run, 'attackHit', 0);
      }
      const brick = run.players[0]!;
      return hit === 0 && !warnings.some((w) => overlapsWarning(w, brick.x, brick.y, 20));
    });
  }

  for (let round = 1; round <= 5; round++) {
    it(`escapes from every circle's centre and the beam's midpoint at round ${round}`, () => {
      const failures: string[] = [];
      for (let bearing = 0; bearing < TURN; bearing += 420) {
        for (const distance of [160, 260, 400]) {
          const { cos, sin } = turnCosSin(bearing);
          const target = { x: distance * cos, y: distance * sin };
          if (Math.abs(target.x) > TARGET_HALF || Math.abs(target.y) > TARGET_HALF) continue;
          for (const attack of ['runes', 'beam'] as const) {
            const { state, warnings } = lockedGlyph({ heroes: ['brick'], attack, target, round });
            const centres = warnings.map((w) => {
              if (w.shape === 'circle') return { x: w.x, y: w.y };
              const end = laneEnd(w);
              return { x: (w.x + end.x) / 2, y: (w.y + end.y) / 2 };
            });
            centres.forEach((centre, i) => {
              if (!escapes(state, warnings, centre)) {
                failures.push(`${attack} bearing ${bearing} distance ${distance} area ${i}`);
              }
            });
          }
        }
      }
      expect(failures).toEqual([]);
    }, 120_000);
  }
});

describe('Runes land once per hero (FR-006 hit rule, US2 scenario 3)', () => {
  it('takes 120 × the share inside one circle or two, once, and nothing outside every circle', () => {
    const taken = (x: number, y: number, hero: 'dash' | 'brick' = 'dash') => {
      const { state, warnings } = lockedGlyph({ heroes: [hero], target: { x: 230, y: 0 } });
      placeHero(state, x, y);
      stillThrough(state, warnings[0]!.land - 1);
      const before = state.players[0]!.health;
      stillThrough(state, warnings[0]!.land);
      return {
        lost: before - state.players[0]!.health,
        hits: count(state, 'attackHit', 0),
        impacts: count(state, 'attackImpact'),
      };
    };
    expect(taken(230, 0)).toEqual({ lost: 120, hits: 1, impacts: 1 });
    // The circle at θ + 60° is centred 150 from the target; Brick halfway overlaps both, and its
    // armor takes 75 (it regenerates after the hit in the same tick).
    const { cos, sin } = turnCosSin(840);
    expect(taken(230 + 75 * cos, 75 * sin, 'brick')).toEqual({
      lost: 75 - 0.0625,
      hits: 1,
      impacts: 1,
    });
    // Straight up from the target the gap between the 60° and 300° circles is clear of both.
    expect(taken(230, -110)).toEqual({ lost: 0, hits: 0, impacts: 1 });
  });
});

/** Pairs from round 2 (specs/024-bosses-streak-glyph US3 scenarios 2 and 3, SC-002, R3, R10). */

describe('moves and pairs by round (R3)', () => {
  it('never pairs in round 1, nor Streak in any round; pairs every third move from round 2', () => {
    const moves = (kind: BossKind, round: number) =>
      Array.from({ length: 6 }, (_, attacks) => moveAt(kind, round, attacks));
    expect(moves('anvil', 1)).toEqual(['charge', 'slam', 'charge', 'slam', 'charge', 'slam']);
    expect(moves('glyph', 1)).toEqual(['runes', 'beam', 'runes', 'beam', 'runes', 'beam']);
    for (const round of [1, 2, 5])
      expect(new Set(moves('streak', round))).toEqual(new Set(['path']));
    for (const round of [2, 5]) {
      expect(moves('anvil', round)).toEqual([
        'charge',
        'slam',
        'charge+slam',
        'charge',
        'slam',
        'charge+slam',
      ]);
      expect(moves('glyph', round)).toEqual([
        'runes',
        'beam',
        'runes+beam',
        'runes',
        'beam',
        'runes+beam',
      ]);
    }
  });
});

describe('the third attack of a round 2 Anvil and Glyph is a pair (US3 scenario 2)', () => {
  for (const kind of ['anvil', 'glyph'] as const) {
    it(`${kind} shows both attacks' areas with one start and one land`, () => {
      const { state } = runWithBoss({ heroes: ['brick'], kind, round: 2, invulnerable: true });
      const moves: Warning[][] = [];
      while (moves.length < 3 && state.tick < 5000) {
        placeHero(state, 230, 0);
        stepRun(state, [STILL]);
        const fresh = state.warnings.filter((w) => w.start === state.tick - 1);
        if (fresh.length > 0) moves.push(fresh);
      }
      const attacks = moves.map((areas) => [...new Set(areas.map((w) => w.attack))]);
      expect(attacks).toEqual(
        kind === 'anvil'
          ? [['charge'], ['slam'], ['charge', 'slam']]
          : [['runes'], ['beam'], ['runes', 'beam']],
      );
      const pair = moves[2]!;
      expect(pair).toHaveLength(kind === 'anvil' ? 2 : 5);
      for (const w of pair) {
        expect(w.start).toBe(pair[0]!.start);
        expect(w.land).toBe(pair[0]!.start + WARN_TICKS);
      }
      // One alert per move and one impact per landing, the pair included.
      let warns = 0;
      let impacts = 0;
      const { state: again } = runWithBoss({
        heroes: ['brick'],
        kind,
        round: 2,
        invulnerable: true,
      });
      for (let steps = 0; again.tick <= pair[0]!.land; steps++) {
        if (steps > pair[0]!.land + 60)
          throw new Error(`run stuck at tick ${again.tick} before ${pair[0]!.land}`);
        placeHero(again, 230, 0);
        stepRun(again, [STILL]);
        warns += count(again, 'attackWarn');
        impacts += count(again, 'attackImpact');
      }
      expect({ warns, impacts }).toEqual({ warns: 3, impacts: 3 });
    });
  }

  it('rushes Anvil along the lane after a Charge+Slam', () => {
    const { state, body } = runWithBoss({
      attack: 'charge+slam',
      attacks: 2,
      round: 2,
      invulnerable: true,
    });
    placeHero(state, 150, 0);
    stepRun(state, [STILL]);
    const lane = state.warnings.find((w) => w.attack === 'charge')!;
    stillThrough(state, lane.land + STRIKE_TICKS);
    const end = laneEnd(lane);
    expect(body.x).toBeCloseTo(end.x, 9);
    expect(body.y).toBeCloseTo(end.y, 9);
  });
});

/** A boss of `kind` at the origin that locks its pair at once at Brick, placed at `target`. */
function lockedPair(kind: 'anvil' | 'glyph', target: { x: number; y: number }, round: number) {
  const run = runWithBoss({
    heroes: ['brick'],
    kind,
    attack: kind === 'anvil' ? 'charge+slam' : 'runes+beam',
    attacks: 2,
    round,
  });
  placeHero(run.state, target.x, target.y);
  stepRun(run.state, [STILL]);
  return { ...run, warnings: [...run.state.warnings] };
}

describe('Brick walks out of every pair (US3 scenario 3, SC-002, R10)', () => {
  const DIRECTIONS = Array.from({ length: 24 }, (_, i) => {
    const { cos, sin } = turnCosSin(i * 210);
    return { moveX: Math.round(127 * cos), moveY: Math.round(127 * sin) };
  });

  /** Whether Brick placed at `from` when the pair locks is outside every area at `land`. */
  function escapes(state: RunState, warnings: Warning[], from: { x: number; y: number }): boolean {
    const { start, land } = warnings[0]!;
    return DIRECTIONS.some((move) => {
      const run = structuredClone(state);
      placeHero(run, from.x, from.y);
      let hit = 0;
      for (let steps = 0; run.tick <= land; steps++) {
        if (steps > land - start + 60)
          throw new Error(`run stuck at tick ${run.tick} before ${land}`);
        stepRun(run, [run.tick > start + FAIR_REACTION_TICKS ? move : STILL]);
        hit += count(run, 'attackHit', 0);
      }
      const brick = run.players[0]!;
      return hit === 0 && !warnings.some((w) => overlapsWarning(w, brick.x, brick.y, 20));
    });
  }

  for (let round = 2; round <= 5; round++) {
    it(`escapes Charge+Slam and Runes+Beam from every area's centre at round ${round}`, () => {
      const failures: string[] = [];
      for (let bearing = 0; bearing < TURN; bearing += 420) {
        for (const distance of [160, 260, 400]) {
          const { cos, sin } = turnCosSin(bearing);
          const target = { x: distance * cos, y: distance * sin };
          if (Math.abs(target.x) > TARGET_HALF || Math.abs(target.y) > TARGET_HALF) continue;
          for (const kind of ['anvil', 'glyph'] as const) {
            const { state, warnings } = lockedPair(kind, target, round);
            expect(new Set(warnings.map((w) => w.attack)).size).toBe(2);
            for (const w of warnings) {
              expect(fairWarnTicks(w.halfWidth ?? w.radius ?? 0)).toBeLessThanOrEqual(
                w.land - w.start,
              );
            }
            warnings.forEach((w, i) => {
              const end = w.shape === 'lane' ? laneEnd(w) : w;
              const centre = { x: (w.x + end.x) / 2, y: (w.y + end.y) / 2 };
              if (!escapes(state, warnings, centre)) {
                failures.push(`${kind} bearing ${bearing} distance ${distance} area ${i}`);
              }
            });
          }
        }
      }
      expect(failures).toEqual([]);
    }, 240_000);
  }
});

describe('a pair hits once per attack (FR-006 hit rule, US3)', () => {
  it('takes 75 from Brick in both areas of Runes+Beam twice (150) and in one area once (75)', () => {
    const taken = (x: number, y: number) => {
      const { state, warnings } = lockedPair('glyph', { x: 230, y: 0 }, 2);
      placeHero(state, x, y);
      stillThrough(state, warnings[0]!.land - 1);
      const before = state.players[0]!.health;
      stillThrough(state, warnings[0]!.land);
      return { lost: before - state.players[0]!.health, hits: count(state, 'attackHit', 0) };
    };
    // On the target: its Runes circle and the Beam through it.
    expect(taken(230, 0)).toEqual({ lost: 150 - 0.0625, hits: 2 });
    // The Runes circle at θ + 60°, far from the Beam's axis.
    const { cos, sin } = turnCosSin(840);
    expect(taken(230 + RUNES_SPREAD * cos, RUNES_SPREAD * sin)).toEqual({
      lost: 75 - 0.0625,
      hits: 1,
    });
  });
});
