import { describe, expect, it } from 'vitest';
import {
  ANVIL_CONTACT_DAMAGE,
  BRICK_DAMAGE_TAKEN,
  CUBE_CONTACT_DAMAGE,
  ENEMY_CAP,
  GROWTH_BY_LIVING,
} from '../../src/core/balance';
import { applyContactDamage } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { contactGrowth, growthMinute, healthGrowth } from '../../src/core/growth';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import { maxHealth } from '../../src/core/stats';
import type { EnemyKind, HeroKind, InputCommand, RunState } from '../../src/core/types';
import { WAVE_TICKS } from '../../src/core/waves';
import { stepUntil } from '../bounded';
import { runWithBoss } from './bossFixtures';

// Growth of enemy health and contact damage (specs/030-harder-runs FR-001 to FR-004, SC-005). The
// numbers of rows 2 to 4 are tuned as data only, so these tests read them from the table.

const ROWS = GROWTH_BY_LIVING.map((row, index) => ({ living: index + 1, ...row }));

describe('growth multipliers (FR-001, FR-004)', () => {
  it.each(ROWS)(
    'start at the start with $living living heroes and grow a minute later',
    ({ living, startTick, healthFactor: g }) => {
      const at = (tick: number) => [healthGrowth(tick, living), contactGrowth(tick, living)];
      expect(at(startTick - 1)).toEqual([1, 1]);
      expect(at(startTick)).toEqual([1 + 2 * g, 2]);
      expect(at(startTick + WAVE_TICKS - 1)).toEqual([1 + 2 * g, 2]);
      expect(at(startTick + WAVE_TICKS)).toEqual([1 + 6 * g, 3]);
    },
  );

  it.each(ROWS)(
    'rise every minute up to 60:00 with $living living heroes (US1 scenario 3)',
    ({ living, startTick }) => {
      for (let tick = startTick; tick <= 60 * WAVE_TICKS; tick += WAVE_TICKS) {
        const before = tick - WAVE_TICKS;
        expect(healthGrowth(tick, living)).toBeGreaterThan(healthGrowth(before, living));
        expect(contactGrowth(tick, living)).toBeGreaterThan(contactGrowth(before, living));
      }
    },
  );

  it('start at 10:00 with factor 1 for a solo run (FR-002)', () => {
    expect(GROWTH_BY_LIVING[0]).toEqual({ startTick: 10 * WAVE_TICKS, healthFactor: 1 });
  });

  it('are 1 with no living hero', () => {
    const tick = 60 * WAVE_TICKS;
    expect([healthGrowth(tick, 0), contactGrowth(tick, 0)]).toEqual([1, 1]);
  });

  it('never get weaker with one more living hero, nor start before 4:00 (FR-003)', () => {
    expect(ROWS).toHaveLength(4);
    for (const [index, row] of ROWS.entries()) {
      expect(Number.isInteger(row.startTick) && Number.isInteger(row.healthFactor)).toBe(true);
      expect(row.healthFactor).toBeGreaterThanOrEqual(1);
      const previous = ROWS[index - 1];
      if (previous === undefined) continue;
      expect(row.startTick).toBeGreaterThanOrEqual(4 * WAVE_TICKS);
      expect(row.startTick).toBeLessThanOrEqual(previous.startTick);
      expect(row.healthFactor).toBeGreaterThanOrEqual(previous.healthFactor);
    }
  });
});

const SOLO_START = GROWTH_BY_LIVING[0]!.startTick;

/** A run at `tick` with no spawn or boss to come. */
function runAt(tick: number, heroes: HeroKind[]): RunState {
  const state = createRun({ seed: 30, heroes, invulnerable: false });
  state.tick = tick;
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  state.bossNext = { ...state.bossNext, due: Number.MAX_SAFE_INTEGER };
  return state;
}

function addEnemy(state: RunState, kind: EnemyKind, x: number): void {
  state.enemies.push({ id: state.nextId, kind, x, y: 0, px: x, py: 0, health: 1e9 });
  state.nextId += 1;
}

describe('health of a new enemy (FR-001, FR-003)', () => {
  it('is its grown health, kept when the minute changes and when a hero falls', () => {
    // Tick 39599, the last one of a minute: the second spawn, one tick later, is in the next minute
    // of every row that starts on a whole minute. No row starts after the solo one, so all have growth.
    const tick = SOLO_START + WAVE_TICKS - 1;
    const state = runAt(tick, ['dash', 'dash', 'dash', 'dash']);
    state.nextSpawnTick = tick;
    stepRun(state, []);
    const first = state.enemies.map(({ id, health }) => ({ id, health }));
    expect(first.length).toBeGreaterThan(0);
    for (const enemy of state.enemies) {
      expect(enemy.health).toBe(ENEMY_STATS[enemy.kind].health * healthGrowth(tick, 4));
    }

    state.players[3]!.health = 0;
    state.nextSpawnTick = state.tick;
    stepRun(state, []);
    const kept = state.enemies.slice(0, first.length);
    expect(kept.map(({ id, health }) => ({ id, health }))).toEqual(first);
    const added = state.enemies.slice(first.length);
    expect(added.length).toBeGreaterThan(0);
    for (const enemy of added) {
      expect(enemy.health).toBe(ENEMY_STATS[enemy.kind].health * healthGrowth(tick + 1, 3));
    }
  });
});

describe('grown contact damage (FR-001, FR-003)', () => {
  it("is dealt by a Cube and by a boss's body, before the hero's armor", () => {
    const tick = SOLO_START + WAVE_TICKS;
    const cube = runAt(tick, ['dash']);
    addEnemy(cube, 'cube', 0);
    const early = runAt(SOLO_START - 1, ['dash']);
    addEnemy(early, 'cube', 0);
    const { state: anvil } = runWithBoss({ heroes: ['brick'], tick });
    for (const [state, damage] of [
      [early, CUBE_CONTACT_DAMAGE],
      [cube, 3 * CUBE_CONTACT_DAMAGE],
      [anvil, 3 * ANVIL_CONTACT_DAMAGE * BRICK_DAMAGE_TAKEN],
    ] as const) {
      const hero = state.players[0]!;
      applyContactDamage(state);
      expect(maxHealth(hero) - hero.health).toBe(damage);
    }
  });

  it('follows those who stand from the tick after a fall', () => {
    // Two living heroes have growth at this tick and one alone has none yet.
    const tick = GROWTH_BY_LIVING[1]!.startTick;
    const state = runAt(tick, ['dash', 'dash']);
    addEnemy(state, 'cube', 0);
    const [falls, stands] = [state.players[0]!, state.players[1]!];
    falls.health = 1;
    const losses = [0, 1].map(() => {
      const before = stands.health;
      applyContactDamage(state);
      state.tick += 1;
      return before - stands.health;
    });
    expect(falls.health).toBe(0);
    expect(losses).toEqual([
      contactGrowth(tick, 2) * CUBE_CONTACT_DAMAGE,
      contactGrowth(tick + 1, 1) * CUBE_CONTACT_DAMAGE,
    ]);
    expect(losses[0]).toBeGreaterThan(losses[1]!);
  });
});

describe('a long run (SC-005, FR-004)', () => {
  const START = 590 * 60;
  const END = 12 * WAVE_TICKS + 60;

  /** From 9:50 past 12:00: heroes circle apart, take their first card and are healed before each step. */
  function longRun(heroes: HeroKind[]) {
    const state = createRun({ seed: 172, heroes, invulnerable: false });
    state.tick = START;
    state.nextSpawnTick = START;
    const directions = [
      [127, 0],
      [0, 127],
      [-127, 0],
      [0, -127],
    ] as const;
    let mostEnemies = 0;
    let falls = 0;
    stepUntil(
      () => state.tick >= END,
      () => {
        const turn = Math.floor(state.tick / 120);
        const commands = state.players.map((player): InputCommand => {
          player.health = maxHealth(player);
          if (player.offer !== null) return { moveX: 0, moveY: 0, choice: 0 };
          const [moveX, moveY] = directions[(turn + player.id) % directions.length]!;
          return { moveX, moveY };
        });
        stepRun(state, commands);
        mostEnemies = Math.max(mostEnemies, state.enemies.length - state.bosses.length);
        falls += state.players.filter((player) => player.health <= 0).length;
      },
      2 * (END - START),
      'the run past 12:00',
    );
    return { hash: hashState(state), tick: state.tick, mostEnemies, falls };
  }

  it.each([
    ['one player', ['dash']],
    ['four players', ['dash', 'brick', 'orbit', 'dash']],
  ] as [string, HeroKind[]][])(
    'gives the same hash twice for %s, with the enemies within the cap',
    (_name, heroes) => {
      const a = longRun(heroes);
      expect(growthMinute(a.tick, heroes.length)).toBeGreaterThanOrEqual(3);
      expect(a.falls).toBe(0);
      expect(a.mostEnemies).toBe(ENEMY_CAP);
      expect(longRun(heroes)).toEqual(a);
    },
    120_000,
  );
});
