import { describe, expect, it } from 'vitest';
import { BOSS_SPAWN_INTERVAL_FACTOR, REVIVE_RADIUS, REVIVE_TICKS } from '../../src/core/balance';
import { hashState } from '../../src/core/hash';
import { HERO_KINDS } from '../../src/core/heroes';
import { createRun, stepRun } from '../../src/core/run';
import { spawnEnemies } from '../../src/core/spawn';
import { maxHealth } from '../../src/core/stats';
import type { HeroKind, InputCommand, RunState } from '../../src/core/types';
import { WAVES, WAVE_TICKS } from '../../src/core/waves';
import { runWithBoss } from './bossFixtures';

// Reviving, away and wave scaling (specs/022-coop-revive-four FR-001, FR-003, SC-001; research.md
// R1 to R4). All three are inert with one player, so single-player runs play as before
// (tests/core/bench.test.ts `PINNED_BEFORE_022`).

const STILL: InputCommand = { moveX: 0, moveY: 0 };
const GIVE_UP: InputCommand = { moveX: 0, moveY: 0, giveUp: true };
const STILL_ALL = (n: number): InputCommand[] => Array.from({ length: n }, () => STILL);

/** A run whose player `down` starts down next to the others (every hero starts at (0, 0)). */
function withDown(heroes: HeroKind[], down = 1): RunState {
  return createRun({ seed: 3, heroes, invulnerable: false, down: [down] });
}

function count(state: RunState, kind: string, player: number): number {
  return state.events
    .filter((e) => e.kind === kind && e.player === player)
    .reduce((sum, e) => sum + e.count, 0);
}

describe('createRun with down (research.md R12)', () => {
  it('starts the listed heroes down and not away; ignores ids outside the run', () => {
    const state = createRun({
      seed: 1,
      heroes: ['dash', 'orbit', 'brick'],
      invulnerable: false,
      down: [1, 7, -1],
    });
    expect(state.players.map((p) => p.health > 0)).toEqual([true, false, true]);
    expect(state.players.map((p) => [p.revive, p.away])).toEqual([
      [0, false],
      [0, false],
      [0, false],
    ]);
  });

  it('ignores a list that names every player', () => {
    const state = createRun({
      seed: 1,
      heroes: ['dash', 'orbit'],
      invulnerable: false,
      down: [0, 1],
    });
    expect(state.players.every((p) => p.health === maxHealth(p))).toBe(true);
  });
});

describe('reviving (FR-001)', () => {
  it.each(HERO_KINDS)(
    'revives a down %s after exactly 180 ticks within 64 units, at half its max health',
    (hero) => {
      const state = withDown(['dash', hero]);
      const before = state.players[1]!;
      const { level, xp } = before;
      const build = JSON.stringify(before.build);
      for (let i = 1; i < REVIVE_TICKS; i += 1) {
        stepRun(state, STILL_ALL(2));
        expect(state.players[1]!.revive).toBe(i);
        expect(state.players[1]!.health).toBe(0);
      }
      stepRun(state, STILL_ALL(2));
      const revived = state.players[1]!;
      expect(revived.health).toBe(maxHealth(revived) / 2);
      expect(revived.revive).toBe(0);
      expect([revived.level, revived.xp, JSON.stringify(revived.build)]).toEqual([
        level,
        xp,
        build,
      ]);
      expect(count(state, 'revive', 1)).toBe(1);
      expect(state.tick).toBe(REVIVE_TICKS);
    },
  );

  it('counts a friend at exactly 64 units and not one farther', () => {
    const near = withDown(['dash', 'orbit']);
    near.players[1]!.x = REVIVE_RADIUS;
    stepRun(near, STILL_ALL(2));
    expect(near.players[1]!.revive).toBe(1);
    const far = withDown(['dash', 'orbit']);
    far.players[1]!.x = REVIVE_RADIUS + 0.5;
    stepRun(far, STILL_ALL(2));
    expect(far.players[1]!.revive).toBe(0);
  });

  it('falls one per tick out of range, never below 0, and the hero stays down', () => {
    const state = withDown(['dash', 'orbit']);
    for (let i = 0; i < 60; i += 1) stepRun(state, STILL_ALL(2));
    expect(state.players[1]!.revive).toBe(60);
    state.players[0]!.x = 500;
    for (let i = 1; i <= 60; i += 1) {
      stepRun(state, STILL_ALL(2));
      expect(state.players[1]!.revive).toBe(60 - i);
    }
    stepRun(state, STILL_ALL(2));
    expect(state.players[1]!.revive).toBe(0);
    expect(state.players[1]!.health).toBe(0);
  });

  it('revives no faster with two friends in range', () => {
    const state = createRun({
      seed: 3,
      heroes: ['dash', 'orbit', 'brick'],
      invulnerable: false,
      down: [2],
    });
    for (let i = 1; i < REVIVE_TICKS; i += 1) stepRun(state, STILL_ALL(3));
    expect(state.players[2]!.revive).toBe(REVIVE_TICKS - 1);
    expect(state.players[2]!.health).toBe(0);
  });

  it('does not count a reviver killed by contact damage in the same tick', () => {
    const state = withDown(['dash', 'orbit']);
    state.players[1]!.revive = 10;
    state.players[0]!.health = 0.5;
    const { x, y } = state.players[0]!;
    state.enemies.push({ id: state.nextId, kind: 'slab', x, y, px: x, py: y, health: 1e9 });
    state.nextId += 1;
    stepRun(state, STILL_ALL(2));
    expect(state.players[0]!.health).toBe(0);
    expect(state.players[1]!.revive).toBe(9);
    expect(state.phase).toBe('over');
  });

  it('leaves progress as it is during decision steps', () => {
    const state = withDown(['dash', 'orbit']);
    for (let i = 0; i < 30; i += 1) stepRun(state, STILL_ALL(2));
    state.players[0]!.offer = [{ kind: 'breather' } as never];
    for (let i = 0; i < 20; i += 1) stepRun(state, STILL_ALL(2));
    expect(state.players[1]!.revive).toBe(30);
  });

  it('owes a revived hero no offer from a chest opened while it was down', () => {
    const { state } = runWithBoss({ heroes: ['dash', 'orbit'], x: 5000, y: 5000 });
    state.players[1]!.health = 0;
    const { x, y } = state.players[0]!;
    state.chests.push({ id: state.nextId, x, y });
    state.nextId += 1;
    stepRun(state, STILL_ALL(2));
    expect(state.players[0]!.offer).not.toBeNull();
    expect(state.players[1]!.chestsOwed).toBe(0);
    for (let n = 0; n < 2000 && state.players[1]!.health <= 0; n += 1) {
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }, STILL]);
    }
    const revived = state.players[1]!;
    expect(revived.health).toBeGreaterThan(0);
    expect([revived.offer, revived.offersOwed, revived.chestsOwed]).toEqual([null, 0, 0]);
  });

  it('still ends the run as died when every hero is down', () => {
    const state = withDown(['dash', 'orbit']);
    state.players[0]!.health = 0;
    stepRun(state, STILL_ALL(2));
    expect(state.phase).toBe('over');
    expect(state.endReason).toBe('died');
  });
});

describe('away (research.md R2)', () => {
  it('a give-up from a down player makes it away: progress 0 and no gain until a command without give-up', () => {
    const state = withDown(['dash', 'orbit']);
    for (let i = 0; i < 40; i += 1) stepRun(state, STILL_ALL(2));
    expect(state.players[1]!.revive).toBe(40);
    for (let i = 0; i < 300; i += 1) stepRun(state, [STILL, GIVE_UP]);
    expect(state.players[1]!).toMatchObject({ away: true, revive: 0, health: 0 });
    stepRun(state, STILL_ALL(2));
    expect(state.players[1]!).toMatchObject({ away: false, revive: 1 });
  });

  it('a give-up from a living player downs it and makes it away', () => {
    const state = createRun({ seed: 3, heroes: ['dash', 'orbit'], invulnerable: false });
    stepRun(state, [STILL, GIVE_UP]);
    expect(state.players[1]!).toMatchObject({ away: true, revive: 0, health: 0 });
  });

  it('never marks a single player away', () => {
    const state = createRun({ seed: 3, heroes: ['dash'], invulnerable: false });
    stepRun(state, [GIVE_UP]);
    expect(state.players[0]!.away).toBe(false);
  });
});

describe('waves scaled by living heroes (FR-003, research.md R3)', () => {
  /** Ticks to the next spawn after one spawn at `tick` with `living` of `heroes` heroes living. */
  function nextGap(heroes: number, living: number, tick: number, boss = false): number {
    const base = boss ? runWithBoss({ heroes: Array(heroes).fill('dash') }).state : null;
    const state =
      base ?? createRun({ seed: 9, heroes: Array(heroes).fill('dash'), invulnerable: false });
    for (let id = living; id < heroes; id += 1) state.players[id]!.health = 0;
    state.tick = tick;
    state.nextSpawnTick = tick;
    spawnEnemies(state);
    return state.nextSpawnTick - tick;
  }

  it('waits interval, ⌊2i/3⌋, ⌊i/2⌋ and ⌊2i/5⌋ ticks with 1 to 4 living heroes, in every wave', () => {
    WAVES.forEach((wave, minute) => {
      const tick = minute * WAVE_TICKS + 30;
      const i = wave.interval;
      expect([1, 2, 3, 4].map((n) => nextGap(4, n, tick))).toEqual([
        i,
        Math.floor((2 * i) / 3),
        Math.floor(i / 2),
        Math.floor((2 * i) / 5),
      ]);
    });
  });

  it('counts living heroes, not players, and scales the boss interval the same way', () => {
    expect(nextGap(4, 1, 30)).toBe(nextGap(1, 1, 30));
    const tick = 1000;
    const b = WAVES[0]!.interval * BOSS_SPAWN_INTERVAL_FACTOR;
    expect([1, 2, 3, 4].map((n) => nextGap(4, n, tick, true))).toEqual([
      b,
      Math.floor((2 * b) / 3),
      Math.floor(b / 2),
      Math.floor((2 * b) / 5),
    ]);
  });
});

describe('four-player determinism (SC-001)', () => {
  /** Four players; player 3 starts down and is revived; player 2 gives up for good at tick 400. */
  function play(): RunState {
    const state = createRun({
      seed: 4242,
      heroes: ['brick', 'dash', 'orbit', 'dash'],
      invulnerable: false,
      down: [3],
    });
    let left = false;
    for (
      let steps = 0;
      steps < 3000 && state.tick < 1200 && state.phase === 'running';
      steps += 1
    ) {
      left ||= state.tick === 400;
      const commands = state.players.map((player): InputCommand => {
        if (player.offer !== null) return { moveX: 0, moveY: 0, choice: 0 };
        if (player.id === 2 && left) return GIVE_UP;
        const t = state.tick + player.id * 50;
        return { moveX: ((t >> 6) % 3) - 1, moveY: ((t >> 7) % 3) - 1 };
      });
      stepRun(state, commands);
    }
    return state;
  }

  it('gives the same hash for the same seed and commands, with a revive and a give-up', () => {
    const first = play();
    const second = play();
    expect(first.players[2]!.away).toBe(true);
    expect(first.players[3]!.health).toBeGreaterThan(0);
    expect(hashState(second)).toBe(hashState(first));
  });
});
