import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import {
  browserOf,
  createAndJoin,
  createHarness,
  dropConnection,
  FRAME_MS,
  runMs,
  startRun,
  type Harness,
} from './harness';

// A second return soon after the first (specs/035-second-return SC-001, SC-002): coop services and
// the real relay rules on a clock of 1 ms, with a fixed line per page (tests/net/harness.ts).

/** How the player who returns loses the page or the connection, in ms after the first loss. */
interface Loss {
  readonly at: number;
  readonly how: 'reload' | 'drop';
}

interface Case {
  readonly name: string;
  readonly count: number;
  /** The player who returns; the lowest other one answers. */
  readonly who: number;
  /** The line of the answering page. */
  readonly line: number;
  /** The losses before the last one. */
  readonly before: readonly Loss[];
  /** The last one, always a reload: from, to and every how many ms after the one before it. */
  readonly last: readonly [from: number, to: number, every: number];
}

const FIRST: Loss = { at: 0, how: 'reload' };

const CASES: readonly Case[] = [
  {
    name: 'two players, the guest twice',
    count: 2,
    who: 1,
    line: 150,
    before: [FIRST],
    last: [0, 2000, 20],
  },
  {
    name: 'two players, the host twice',
    count: 2,
    who: 0,
    line: 150,
    before: [FIRST],
    last: [900, 1400, 20],
  },
  {
    name: 'three players, one guest twice',
    count: 3,
    who: 1,
    line: 150,
    before: [FIRST],
    last: [900, 1400, 20],
  },
  {
    name: 'two players, the guest three times',
    count: 2,
    who: 1,
    line: 150,
    before: [FIRST, { at: 500, how: 'reload' }],
    last: [900, 1400, 20],
  },
  {
    name: 'two players, a dropped connection, then a reload',
    count: 2,
    who: 1,
    line: 150,
    before: [{ at: 0, how: 'drop' }],
    last: [2900, 3400, 20],
  },
  {
    name: 'two players, the guest twice, a very slow line',
    count: 2,
    who: 1,
    line: 500,
    before: [FIRST],
    last: [900, 2200, 50],
  },
];

/** Every other page's line. */
const FAST_LINE = 30;
/** The run is watched this long after the last loss. */
const WATCH_MS = 9000;

interface Result {
  /** From the last loss until the returning page has the run, in ms; null: never. */
  readonly back: number | null;
  /** The longest time a page that was never lost stayed on one step, in ms. */
  readonly stood: number;
  /** What is wrong at the end, empty when everybody plays on together. */
  readonly wrong: readonly string[];
}

/** Plays a run in which player `who` is lost at each of `losses`, the last one a reload. */
function play({ count, who, line }: Case, losses: readonly Loss[]): Result {
  const h: Harness = createHarness(count);
  const code = createAndJoin(h)!;
  expect(startRun(h, undefined, { seed: 7, invulnerable: true })).toBe(true);
  const answering = who === 0 ? 1 : 0;
  h.browsers.forEach((b, id) => (b.line = id === answering ? line : FAST_LINE));
  // The losses fall between two frames, as they do in play.
  runMs(h, 3204);

  const stayed = h.browsers.filter((_, id) => id !== who);
  const since = stayed.map(() => ({ step: -1, at: 0 }));
  let stood = 0;
  /** The hash of each tick run since the last loss, per page. */
  const hashes = h.browsers.map(() => new Map<number, number>());
  let hashing = false;
  let back: number | null = null;
  const wait = (ms: number): void => {
    for (let n = 0; n < ms; n += 1) {
      runMs(h, 1);
      stayed.forEach((b, i) => {
        const step = b.coop.session?.nextStep ?? -1;
        if (step !== since[i]!.step) since[i] = { step, at: h.now };
        else stood = Math.max(stood, h.now - since[i]!.at);
      });
      if (!hashing) continue;
      if (browserOf(h, who).coop.view().rejoin !== null) back ??= h.now - lost;
      h.browsers.forEach(({ state }, id) => {
        if (state !== null && !hashes[id]!.has(state.tick)) {
          hashes[id]!.set(state.tick, hashState(state));
        }
      });
    }
  };

  const start = h.now;
  let lost = start;
  losses.forEach(({ at, how }, i) => {
    wait(start + at - h.now);
    lost = h.now;
    if (how === 'drop') dropConnection(h, who);
    else h.reload(who, { code, id: who });
    hashing = i === losses.length - 1;
  });
  wait(WATCH_MS - 1000);
  const ticks = h.browsers.map((b) => b.state?.tick ?? -1);
  wait(1000);

  const wrong: string[] = [];
  h.browsers.forEach((b, id) => {
    const { connection, rejoin } = b.coop.view();
    const view = b.coop.sessionView();
    if (connection !== 'open' || view === null || view.ended !== null) wrong.push(`${id} is out`);
    if (view !== null && view.desync !== null) wrong.push(`${id} is out of sync`);
    if (b.state === null || b.state.tick <= ticks[id]!) wrong.push(`${id} stands still`);
    if (id === who && rejoin?.matched !== true) wrong.push(`${id} has no run`);
  });
  const [first, ...rest] = hashes;
  const common = [...first!.keys()].filter((tick) => rest.every((map) => map.has(tick)));
  if (common.length === 0) wrong.push('no common tick');
  if (common.some((tick) => rest.some((map) => map.get(tick) !== first!.get(tick)))) {
    wrong.push('hashes differ');
  }
  return { back, stood, wrong };
}

describe.each(CASES)('a second return soon after the first (SC-001, SC-002): $name', (c) => {
  const [from, to, every] = c.last;
  const timings = Array.from({ length: (to - from) / every + 1 }, (_, i) => from + i * every);
  const previous = c.before.at(-1)!.at;
  let single: Result | null = null;

  it.each(timings)('%i ms after', (after) => {
    single ??= play(c, [FIRST]);
    const { back, stood, wrong } = play(c, [...c.before, { at: previous + after, how: 'reload' }]);
    expect(wrong).toEqual([]);
    expect(back).toBeLessThanOrEqual(single.back! + FRAME_MS);
    expect(stood).toBeLessThanOrEqual(single.stood);
  });
});
