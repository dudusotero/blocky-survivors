import { describe, expect, it } from 'vitest';
import { laneEnd, overlapsWarning } from '../../src/core/areas';
import {
  BRICK_SPEED,
  CHARGE_HALF_WIDTH,
  CHARGE_MIN_LENGTH,
  FAIR_HALF_DIAGONAL,
  FAIR_REACTION_TICKS,
  SLAM_RADIUS,
  STRIKE_TICKS,
  WARN_MIN_TICKS,
  WARN_TICKS,
} from '../../src/core/balance';
import { defeatEnemy } from '../../src/core/combat';
import { stepRun } from '../../src/core/run';
import { TURN } from '../../src/core/trig';
import type { BossAttack, InputCommand, RunState, Warning } from '../../src/core/types';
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
  const { state, boss } = runWithBoss({ heroes: [hero], x: 900, y: 900, attack: 'slam', attacks: 1 });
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
