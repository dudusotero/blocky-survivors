import { describe, expect, it } from 'vitest';
import { createBot, pickSeed } from '../../lab/bot';
import { buildReport, jobList, parseOptions, type LabOptions } from '../../lab/main';
import { playJob } from '../../lab/worker';
import { CUBE_HALF, REVIVE_RADIUS } from '../../src/core/balance';
import { HERO_STATS } from '../../src/core/heroes';
import { createRng, nextInt } from '../../src/core/rng';
import { createRun } from '../../src/core/run';
import type { Card, RunState } from '../../src/core/types';

/** A room of two Dashes whose hero `down` is down. */
function pair(down?: number): RunState {
  const heroes = ['dash', 'dash'] as const;
  return createRun({
    seed: 1,
    heroes: [...heroes],
    invulnerable: false,
    ...(down === undefined ? {} : { down: [down] }),
  });
}

describe('rooms of the balance lab (specs/030-harder-runs contracts/lab-cli.md)', () => {
  it('gives the same two-player report twice (SC-005)', () => {
    const options = parseOptions(
      ['--players', '2', '--heroes', 'dash', '--seeds', '1-1', '--cap', '5'],
      1,
    ) as LabOptions;
    const report = () => buildReport(options, jobList(options).map(playJob));
    const first = report();
    expect(first).toMatch(
      /\nRooms \(2 players\): dash \d+\.\d\d of solo \d+\.\d\d.*Result: \w+\n$/,
    );
    expect(report()).toBe(first);
  }, 120_000);

  it('walks to a down friend before a closer gem and stands within REVIVE_RADIUS', () => {
    const state = pair(0);
    const friend = state.players[0]!;
    friend.x = -300;
    state.gems.push({ id: 50, x: 30, y: 0, px: 30, py: 0, target: -1, value: 1, waited: 0 });
    const next = () => createBot('dash', 1, 'first', 1).next(state);
    expect(next()).toEqual({ moveX: -127, moveY: 0 });
    friend.x = -REVIVE_RADIUS - 1;
    expect(next()).toEqual({ moveX: -127, moveY: 0 });
    friend.x = -REVIVE_RADIUS;
    expect(next()).toEqual({ moveX: 0, moveY: 0 });
  });

  it('sends neither a move nor a skill while down', () => {
    const state = pair();
    const bot = createBot('dash', 1, 'first', 1);
    state.gems.push({ id: 50, x: 400, y: 0, px: 400, py: 0, target: -1, value: 1, waited: 0 });
    expect(bot.next(state)).toEqual({ moveX: 127, moveY: 0 });
    // Crowded and on a held move: a standing hero would use its skill here.
    const x = HERO_STATS.dash.half + CUBE_HALF;
    for (let id = 60; id < 65; id += 1) {
      state.enemies.push({ id, kind: 'cube', x, y: 0, px: x, py: 0, health: 2 });
    }
    state.tick += 1;
    expect(bot.next(state)).toEqual({ moveX: 127, moveY: 0, skill: true });
    state.players[1]!.health = 0;
    expect(bot.next(state)).toEqual({ moveX: 0, moveY: 0 });
  });

  it('draws the picks of player 0 as the solo bot and those of player 1 from its own seed', () => {
    const offer: Card[] = [
      { item: 'bolt', card: 'level', level: 2 },
      { item: 'pulse', card: 'new', level: 1 },
      { item: 'quickStep', card: 'new', level: 1 },
    ];
    const solo = createRun({ seed: 7, heroes: ['dash'], invulnerable: true });
    const room = pair();
    for (const player of [...solo.players, ...room.players]) player.offer = offer;
    const picks = (state: RunState, id?: number) => {
      const bot = createBot('dash', 7, 'random', id);
      return Array.from({ length: 12 }, () => bot.next(state).choice);
    };
    expect(picks(room, 0)).toEqual(picks(solo));
    const rng = createRng((pickSeed(7) + 0x9e3779b9) >>> 0);
    expect(picks(room, 1)).toEqual(Array.from({ length: 12 }, () => nextInt(rng, 3)));
  });
});
