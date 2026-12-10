import { describe, expect, it } from 'vitest';
import {
  ANVIL_BASE_HEALTH,
  ANVIL_HEALTH_GROWTH,
  BOSS_SPAWN_INTERVAL_FACTOR,
  SPAWN_HALF,
} from '../../src/core/balance';
import { attackPause, bossHealth } from '../../src/core/bosses';
import { defeatEnemy } from '../../src/core/combat';
import { hashState } from '../../src/core/hash';
import { nextFloat, nextInt } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand, RunState } from '../../src/core/types';
import { waveAt } from '../../src/core/waves';
import { walkToGems } from './scripts';

/** The boss schedule and Anvil's arrival (specs/019-bosses-anvil SC-001, US1 scenario 1). */

const STILL: InputCommand = { moveX: 0, moveY: 0 };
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
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true, firstBossDue: 600 });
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
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: true, firstBossDue: 600 });
    expect(state.bossNext).toMatchObject({ cycle: 1, due: 600 });
    stepThrough(state, 600);
    expect(state.bosses).toHaveLength(1);
    expect(state.bossNext).toMatchObject({ cycle: 2, due: 21600 });
  });
});

describe('health and pause (FR-002, FR-003)', () => {
  it('gives Anvil base × (1 + growth × (n − 1)) × living heroes at arrival', () => {
    const state = createRun({
      seed: 5,
      heroes: ['dash', 'brick'],
      invulnerable: true,
      firstBossDue: 600,
    });
    stepThrough(state, 600);
    expect(state.bosses[0]!.maxHealth).toBe(ANVIL_BASE_HEALTH * 2);
    for (const n of [1, 2]) {
      expect(bossHealth('anvil', n, 2)).toBe(
        ANVIL_BASE_HEALTH * (1 + ANVIL_HEALTH_GROWTH * (n - 1)) * 2,
      );
    }
    expect(bossHealth('anvil', 2, 1)).toBe((ANVIL_BASE_HEALTH * 3) / 2);
  });

  it('pauses 120, 100, 80, 60 and 60 ticks at cycles 1 to 5', () => {
    expect([1, 2, 3, 4, 5].map(attackPause)).toEqual([120, 100, 80, 60, 60]);
  });
});

describe('regular enemies while a boss lives (FR-001)', () => {
  it('spawns at half rate: two spawns are twice the wave interval apart', () => {
    const state = createRun({ seed: 9, heroes: ['dash'], invulnerable: true, firstBossDue: 600 });
    stepThrough(state, 600);
    expect(state.bosses).toHaveLength(1);
    const spawns: number[] = [];
    let last = state.nextSpawnTick;
    while (spawns.length < 3) {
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
    const state = createRun({ seed: 9, heroes: ['dash'], invulnerable: true, firstBossDue: 600 });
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

describe('determinism with a boss fight (FR-006)', () => {
  it('gives the same state hash every tick for the same seed, heroes and commands', () => {
    const run = (): { hashes: number[]; events: Set<string> } => {
      const state = createRun({
        seed: 77,
        heroes: ['brick'],
        invulnerable: false,
        firstBossDue: 600,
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
});
