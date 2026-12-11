import { describe, expect, it } from 'vitest';
import {
  BOSS_BASE_HEALTH,
  BOSS_HEALTH_GROWTH,
  BOSS_SPAWN_INTERVAL_FACTOR,
  SPAWN_HALF,
} from '../../src/core/balance';
import { attackPause, bossHealth, firstBoss, kindOf, roundOf } from '../../src/core/bosses';
import { resolveCollisions } from '../../src/core/collision';
import { applyContactDamage, defeatEnemy, fireWeapons } from '../../src/core/combat';
import { hashState } from '../../src/core/hash';
import { nextFloat, nextInt } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import type { FirstBoss, InputCommand, RunState } from '../../src/core/types';
import { waveAt } from '../../src/core/waves';
import { runWithBoss } from './bossFixtures';
import { walkToGems } from './scripts';

/** The boss schedule and Anvil's arrival (specs/019-bosses-anvil SC-001, US1 scenario 1). */

const STILL: InputCommand = { moveX: 0, moveY: 0 };
/** Test mode's `?boss=anvil`: Anvil in round 1 due at 0:10. */
const ANVIL_AT_600: FirstBoss = { due: 600, kind: 'anvil', round: 1 };
const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** Steps `state` (no input, every offer answered with card 0) until it has processed tick `tick`. */
function stepThrough(state: RunState, tick: number): void {
  while (state.tick <= tick) {
    const offer = state.players.some((p) => p.offer !== null);
    stepRun(
      state,
      state.players.map(() => (offer ? { ...STILL, choice: 0 } : STILL)),
    );
  }
}

function anvilIndex(state: RunState): number {
  return state.enemies.findIndex((e) => e.kind === 'anvil');
}

describe('schedule and arrival (FR-001)', () => {
  it('starts the alarm at tick 10500 and brings Anvil at 10800 on the side drawn at the alarm', () => {
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true });
    // Jump to just before the alarm: the schedule reads only the tick and the living bosses.
    state.tick = 10499;
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    stepRun(state, [STILL]);
    expect(state.bossNext.alarm).toBeNull();

    const rng = { ...state.rng };
    const side = SIDES[nextInt(rng, 4)]!;
    const along = nextFloat(rng) * 2 * SPAWN_HALF - SPAWN_HALF;
    stepRun(state, [STILL]);
    expect(state.bossNext).toMatchObject({
      cycle: 1,
      due: 10800,
      alarm: 10500,
      arrive: 10800,
      side,
    });
    expect(state.events.map((e) => e.kind)).toContain('bossAlarm');

    stepThrough(state, 10799);
    expect(state.bosses).toEqual([]);
    const player = state.players[0]!;
    stepRun(state, [STILL]);
    const offset = {
      top: { x: along, y: -SPAWN_HALF },
      right: { x: SPAWN_HALF, y: along },
      bottom: { x: along, y: SPAWN_HALF },
      left: { x: -SPAWN_HALF, y: along },
    }[side];
    const body = state.enemies[anvilIndex(state)]!;
    // Anvil walked one step toward the hero in its arrival tick.
    expect(Math.abs(body.px - (player.x + offset.x))).toBeLessThan(1e-9);
    expect(Math.abs(body.x - body.px) + Math.abs(body.y - body.py)).toBeLessThanOrEqual(2);
    expect(state.bosses).toMatchObject([
      {
        id: body.id,
        kind: 'anvil',
        cycle: 1,
        phase: 'walk',
        phaseEnd: 10800 + 120,
        attack: 'charge',
      },
    ]);
    expect(state.bossNext).toMatchObject({ cycle: 2, due: 21600, alarm: null, side: null });
  });

  it('holds the second alarm while the first boss lives and starts it on the step after its defeat', () => {
    const state = createRun({
      seed: 3,
      heroes: ['dash'],
      invulnerable: true,
      firstBoss: ANVIL_AT_600,
    });
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    stepThrough(state, 600);
    expect(state.bosses).toHaveLength(1);
    state.enemies[anvilIndex(state)]!.health = 1e12;
    state.tick = 21000;
    stepThrough(state, 21400);
    expect(state.bossNext).toMatchObject({ cycle: 2, due: 21600, alarm: null });
    defeatEnemy(state, anvilIndex(state), 0);
    const tick = state.tick;
    stepRun(state, [STILL]);
    expect(state.bossNext).toMatchObject({ alarm: tick, arrive: tick + 300 });
  });

  it('keeps the first boss due at the test mode tick and later bosses on the schedule', () => {
    const state = createRun({
      seed: 3,
      heroes: ['dash'],
      invulnerable: true,
      firstBoss: ANVIL_AT_600,
    });
    expect(state.bossNext).toMatchObject({ cycle: 1, due: 600 });
    stepThrough(state, 600);
    expect(state.bosses).toHaveLength(1);
    expect(state.bossNext).toMatchObject({ cycle: 2, due: 21600 });
  });
});

describe('health and pause by round (024 FR-001, US3 scenario 1, SC-001)', () => {
  it('gives base × (1 + 1.5 × (r − 1)) × living heroes at arrival', () => {
    const state = createRun({
      seed: 5,
      heroes: ['dash', 'brick'],
      invulnerable: true,
      firstBoss: ANVIL_AT_600,
    });
    stepThrough(state, 600);
    expect(state.bosses[0]!.maxHealth).toBe(BOSS_BASE_HEALTH.anvil * 2);
    for (const kind of ['anvil', 'streak', 'glyph'] as const) {
      for (const round of [1, 2, 3]) {
        expect(bossHealth(kind, round, 2)).toBe(
          BOSS_BASE_HEALTH[kind] * (1 + BOSS_HEALTH_GROWTH * (round - 1)) * 2,
        );
      }
    }
    // The 12:00 Anvil (n = 4, round 2) keeps today's 225 with one hero.
    expect(roundOf(4)).toBe(2);
    expect(bossHealth('anvil', roundOf(4), 1)).toBe(225);
  });

  it('pauses 120, 100, 80, 60 and 60 ticks in rounds 1 to 5', () => {
    expect([1, 2, 3, 4, 5].map(attackPause)).toEqual([120, 100, 80, 60, 60]);
  });

  it('gives rounds 1, 1, 1, 2, 2, 2, 3 to bosses 1 to 7 and Streak to the 6:00 boss', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(roundOf)).toEqual([1, 1, 1, 2, 2, 2, 3]);
    expect([kindOf(1), kindOf(2), kindOf(4), kindOf(5)]).toEqual([
      'anvil',
      'streak',
      'anvil',
      'streak',
    ]);
  });

  it('brings Anvil, Streak, Glyph, Anvil at 10800, 21600, 32400, 43200 in rounds 1, 1, 1, 2', () => {
    const state = createRun({ seed: 5, heroes: ['dash'], invulnerable: true });
    const arrivals: [string, number, number][] = [];
    while (arrivals.length < 4) {
      if (state.tick > 43300)
        throw new Error(`only ${arrivals.length} bosses by tick ${state.tick}`);
      state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
      stepRun(state, [STILL]);
      const boss = state.bosses[0];
      if (boss === undefined) continue;
      arrivals.push([boss.kind, boss.round, state.tick - 1]);
      defeatEnemy(
        state,
        state.enemies.findIndex((e) => e.id === boss.id),
        0,
      );
    }
    expect(arrivals).toEqual([
      ['anvil', 1, 10800],
      ['streak', 1, 21600],
      ['glyph', 1, 32400],
      ['anvil', 2, 43200],
    ]);
  }, 30_000);

  it('makes only the first boss the test kind and round: boss 2 is Streak in round 1 at 21600', () => {
    expect(firstBoss({ firstBoss: { due: 600, kind: 'glyph', round: 2 } })).toMatchObject({
      kind: 'glyph',
      cycle: 1,
      round: 2,
      due: 600,
    });
    const state = createRun({
      seed: 3,
      heroes: ['dash'],
      invulnerable: true,
      firstBoss: { due: 600, kind: 'anvil', round: 2 },
    });
    stepThrough(state, 600);
    expect(state.bosses[0]).toMatchObject({ kind: 'anvil', cycle: 1, round: 2 });
    expect(state.bosses[0]!.maxHealth).toBe(225);
    expect(state.bossNext).toMatchObject({ kind: 'streak', cycle: 2, round: 1, due: 21600 });
  });
});

describe('regular enemies while a boss lives (FR-001)', () => {
  it('spawns at half rate: two spawns are twice the wave interval apart', () => {
    const state = createRun({
      seed: 9,
      heroes: ['dash'],
      invulnerable: true,
      firstBoss: ANVIL_AT_600,
    });
    stepThrough(state, 600);
    expect(state.bosses).toHaveLength(1);
    const spawns: number[] = [];
    let last = state.nextSpawnTick;
    while (spawns.length < 3) {
      if (state.tick > 100000)
        throw new Error(`only ${spawns.length} spawns by tick ${state.tick}`);
      const tick = state.tick;
      stepRun(state, [STILL]);
      if (state.nextSpawnTick !== last) {
        spawns.push(tick);
        last = state.nextSpawnTick;
      }
    }
    const interval = waveAt(spawns[1]!).interval * BOSS_SPAWN_INTERVAL_FACTOR;
    expect(spawns[2]! - spawns[1]!).toBe(interval);
  });

  it('recycles a boss beyond 1400 units to the spawn square, keeping its health', () => {
    const state = createRun({
      seed: 9,
      heroes: ['dash'],
      invulnerable: true,
      firstBoss: ANVIL_AT_600,
    });
    stepThrough(state, 600);
    const body = state.enemies[anvilIndex(state)]!;
    body.health = 321;
    body.x = 5000;
    body.y = 0;
    stepRun(state, [STILL]);
    const player = state.players[0]!;
    const far = Math.max(Math.abs(body.x - player.x), Math.abs(body.y - player.y));
    expect(far).toBeLessThanOrEqual(SPAWN_HALF + 2);
    expect(body.health).toBe(321);
    expect(state.bosses).toHaveLength(1);
  });
});

describe("Streak's walk and body (024 FR-002, research.md R6, SC-001)", () => {
  /** A Streak at (x, 0) that will not attack, and Dash standing at the origin. */
  function streakAt(x: number, hero: 'dash' | 'brick' = 'dash') {
    const run = runWithBoss({ heroes: [hero], kind: 'streak', x, y: 0 });
    run.state.players[0]!.x = 0;
    run.state.players[0]!.y = 0;
    run.boss.phaseEnd = Number.MAX_SAFE_INTEGER;
    return run;
  }

  it('flies 2.4 toward its target from 300, clockwise from 180 and away from 100', () => {
    const moved = (x: number): [number, number] => {
      const { state, body } = streakAt(x);
      stepRun(state, [STILL]);
      return [body.x, body.y];
    };
    expect(moved(300)).toEqual([297.6, 0]);
    // r = (180, 0) from the hero; (−r.y, r.x) / d = (0, 1): screen-clockwise with y downward.
    expect(moved(180)).toEqual([180, 2.4]);
    expect(moved(100)).toEqual([102.4, 0]);
  });

  it('is never moved by a Slab or by a Pulse', () => {
    const slabbed = streakAt(500);
    const slab = { id: 999, kind: 'slab' as const, x: 540, y: 3, px: 540, py: 3, health: 100 };
    slabbed.state.enemies.push(slab);
    resolveCollisions(slabbed.state);
    expect([slabbed.body.x, slabbed.body.y]).toEqual([500, 0]);
    expect(slab.x).toBeGreaterThan(540);

    // Clear of Brick's body (half 20 + 24), so only the Pulse could move it.
    const pulsed = streakAt(54, 'brick');
    const health = pulsed.body.health;
    pulsed.state.players[0]!.build.weapons[0]!.timer = 1;
    fireWeapons(pulsed.state);
    expect(pulsed.body.health).toBeLessThan(health);
    expect([pulsed.body.x, pulsed.body.y]).toEqual([54, 0]);
  });

  it('takes 2 × the contact factor per tick from a hero touching it', () => {
    const dash = streakAt(30);
    const full = dash.state.players[0]!.health;
    applyContactDamage(dash.state);
    expect(full - dash.state.players[0]!.health).toBe(2);
    const brick = streakAt(30, 'brick');
    const before = brick.state.players[0]!.health;
    applyContactDamage(brick.state);
    expect(before - brick.state.players[0]!.health).toBeCloseTo(2 * 0.625, 10);
  });
});

describe("Glyph's float and body (024 FR-004, research.md R8, US2 scenario 2, SC-001)", () => {
  /** A Glyph at (x, 0) that will not attack, and Dash standing at the origin. */
  function glyphAt(x: number) {
    const run = runWithBoss({ heroes: ['dash'], kind: 'glyph', x, y: 0 });
    run.state.players[0]!.x = 0;
    run.state.players[0]!.y = 0;
    run.boss.phaseEnd = Number.MAX_SAFE_INTEGER;
    return run;
  }

  it('floats 1.2 away inside 200, toward beyond 260 and stands between', () => {
    const moved = (x: number): [number, number] => {
      const { state, body } = glyphAt(x);
      stepRun(state, [STILL]);
      return [body.x, body.y];
    };
    expect(moved(100)).toEqual([101.2, 0]);
    expect(moved(300)).toEqual([298.8, 0]);
    expect(moved(230)).toEqual([230, 0]);
  });

  it('takes no health from a hero overlapping it, records no hurt and is not pushed off it', () => {
    const { state, body } = glyphAt(10);
    const health = state.players[0]!.health;
    let hurt = 0;
    for (let i = 0; i < 30; i++) {
      stepRun(state, [STILL]);
      hurt += state.events.filter((e) => e.kind === 'hurt').length;
    }
    expect(state.players[0]!.health).toBe(health);
    expect(hurt).toBe(0);
    // It floated away at 1.2 per tick only: no push out of Dash's body.
    expect(body.x).toBeCloseTo(10 + 30 * 1.2, 9);
    expect(body.y).toBe(0);
  });

  it('keeps its target between two heroes until the other is nearer by more than 40', () => {
    const { state, boss, body } = runWithBoss({ heroes: ['dash', 'brick'], kind: 'glyph' });
    boss.phaseEnd = Number.MAX_SAFE_INTEGER;
    const [first, second] = state.players;
    first!.x = -140;
    first!.y = 0;
    second!.x = 150;
    second!.y = 0;
    const targets: number[] = [];
    let farthest = body.x;
    for (let i = 0; i < 25; i++) {
      stepRun(state, [STILL, STILL]);
      targets.push(boss.target);
      farthest = Math.max(farthest, body.x);
    }
    // It flees the first hero in a straight line past the midpoint (x = 5) instead of turning back.
    expect(targets.slice(0, 21)).toEqual(Array.from({ length: 21 }, () => first!.id));
    expect(farthest).toBeGreaterThan(25);
    expect(targets.at(-1)).toBe(second!.id);
  });
});

describe('determinism with a boss fight (FR-006)', () => {
  it('gives the same state hash every tick for the same seed, heroes and commands', () => {
    const run = (): { hashes: number[]; events: Set<string> } => {
      const state = createRun({
        seed: 77,
        heroes: ['brick'],
        invulnerable: false,
        firstBoss: ANVIL_AT_600,
        startItems: [{ item: 'bolt', level: 8 }],
      });
      const hashes: number[] = [];
      const events = new Set<string>();
      while (state.tick < 3000 && state.phase === 'running') {
        stepRun(state, walkToGems(state));
        for (const event of state.events) events.add(event.kind);
        hashes.push(hashState(state));
      }
      return { hashes, events };
    };
    const a = run();
    const b = run();
    expect(a.events).toContain('attackWarn');
    expect(a.events).toContain('attackImpact');
    expect(b.hashes).toEqual(a.hashes);
  }, 30_000);

  for (const kind of ['streak', 'glyph'] as const) {
    it(`gives the same state hash every tick over a ${kind} fight (024 FR-007, \`?boss=${kind}\`)`, () => {
      const run = (): { hashes: number[]; events: Set<string>; burned: boolean } => {
        const state = createRun({
          seed: 78,
          heroes: ['brick'],
          invulnerable: false,
          firstBoss: { due: 600, kind, round: 1 },
          startItems: [{ item: 'bolt', level: 8 }],
        });
        const hashes: number[] = [];
        const events = new Set<string>();
        let burned = false;
        while (state.tick < 3000 && state.phase === 'running') {
          stepRun(state, walkToGems(state));
          for (const event of state.events) events.add(event.kind);
          burned ||= state.burns.length > 0;
          hashes.push(hashState(state));
        }
        return { hashes, events, burned };
      };
      const a = run();
      const b = run();
      expect(a.events).toContain('attackWarn');
      expect(a.events).toContain('attackImpact');
      expect(a.burned).toBe(kind === 'streak');
      expect(b.hashes).toEqual(a.hashes);
    }, 30_000);
  }
});
