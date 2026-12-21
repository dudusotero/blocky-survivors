import { describe, expect, it } from 'vitest';
import { hashState } from '../../../src/core/hash';
import {
  browserOf,
  createAndJoin,
  createHarness,
  dropConnection,
  FRAME_MS,
  runMs,
  startRun,
  type Harness,
} from '../harness';

// Two quick returns while the run waits (specs/036-quick-returns-three SC-001 to SC-003, SC-005,
// research.md R2, R3): coop services and the real relay rules on a clock of 1 ms, with a fixed line
// per page (tests/net/harness.ts). The returning player's hero is the only one standing, so its loss
// stops the run (spec 031); it returns twice, the second time `gap` ms after the first.

/** How the returning player is lost first: its connection drops, or its page reloads. */
export type Way = 'drop' | 'reload';

export interface Row {
  readonly count: number;
  readonly way: Way;
  /** The time between a loss and the new page's request for its seat, in ms. */
  readonly load: number;
  /** The relay is the Worker's hub instead of `pnpm relay`'s. */
  readonly hub?: boolean;
  /** Pages send their runs without the count, as pages of `main` and v0.29 do. */
  readonly noCount?: boolean;
}

export interface Result {
  /** From the last loss until the returning page has the run, in ms; null: never. */
  readonly back: number | null;
  /** The longest time a page that was never lost stayed on one step, in ms. */
  readonly stood: number;
  /** What is wrong at the end, empty when everybody plays on together. */
  readonly wrong: readonly string[];
}

/** The returning player; the host (seat 0) answers. */
const WHO = 1;
/** The line of the answering page and of every page but the returning one. */
const SLOW_LINE = 150;
/** The returning page's line. */
const FAST_LINE = 30;
/** In the "drop" way the page reloads this long after its connection dropped. */
const RELOAD_AFTER_DROP = 300;
/** The run is watched this long after the last loss. */
const WATCH_MS = 9000;
/** The second return comes 0 to 1,500 ms after the first, every 10 ms. */
export const GAPS = Array.from({ length: 151 }, (_, i) => i * 10);
const AWAY = { moveX: 127, moveY: 0 } as const;
/** Up to three plays of 12 s of a simulated room each, on a busy machine. */
const PLAY_TIMEOUT = 60_000;

/** Plays one run of `row`: a single return when `gap` is null, else two returns `gap` ms apart. */
export function play(row: Row, gap: number | null): Result {
  const { count, way, load } = row;
  const h: Harness = createHarness(count, row.hub === true ? { hub: true } : {});
  h.browsers.forEach((b) => (b.noCount = row.noCount === true));
  const code = createAndJoin(h)!;
  const down = h.browsers.map((_, id) => id).filter((id) => id !== WHO);
  expect(startRun(h, undefined, { seed: 7, invulnerable: true, down })).toBe(true);
  h.browsers.forEach((b, id) => (b.line = id === WHO ? FAST_LINE : SLOW_LINE));
  // The returning player walks away, so nobody is revived.
  browserOf(h, WHO).axes = AWAY;
  // The losses fall between two frames, as they do in play.
  runMs(h, 3204);

  const stayed = h.browsers.filter((_, id) => id !== WHO);
  const since = stayed.map(() => ({ step: -1, at: 0 }));
  let stood = 0;
  /** The hash of each tick run since the last loss, per page. */
  const hashes = h.browsers.map(() => new Map<number, number>());
  let last = false;
  let lost = h.now;
  let back: number | null = null;
  const wait = (ms: number): void => {
    for (let n = 0; n < ms; n += 1) {
      runMs(h, 1);
      stayed.forEach((b, i) => {
        const step = b.coop.session?.nextStep ?? -1;
        if (step !== since[i]!.step) since[i] = { step, at: h.now };
        else stood = Math.max(stood, h.now - since[i]!.at);
      });
      if (!last) continue;
      if (browserOf(h, WHO).coop.view().rejoin !== null) back ??= h.now - lost;
      h.browsers.forEach(({ state }, id) => {
        if (state !== null && !hashes[id]!.has(state.tick)) {
          hashes[id]!.set(state.tick, hashState(state));
        }
      });
    }
  };
  const reload = (): void => {
    lost = h.now;
    h.reload(WHO, { code, id: WHO }, load).axes = AWAY;
  };

  const start = h.now;
  if (way === 'drop') {
    dropConnection(h, WHO);
    wait(RELOAD_AFTER_DROP);
  }
  const first = h.now - start;
  last = gap === null;
  reload();
  if (gap !== null) {
    wait(start + first + gap - h.now);
    last = true;
    reload();
  }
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
    if (id === WHO && rejoin?.matched !== true) wrong.push(`${id} has no run`);
  });
  const [firstHashes, ...rest] = hashes;
  const common = [...firstHashes!.keys()].filter((tick) => rest.every((map) => map.has(tick)));
  if (common.length === 0) wrong.push('no common tick');
  if (common.some((tick) => rest.some((map) => map.get(tick) !== firstHashes!.get(tick)))) {
    wrong.push('hashes differ');
  }
  return { back, stood, wrong };
}

/** The name of a row in a test title. */
function title({ count, way, load, hub }: Row): string {
  return `${count} players, "${way}", load ${load} ms${hub === true ? ', Worker' : ''}`;
}

/**
 * Every timing of each row: everybody plays on together (SC-001, SC-002), the returning page has the
 * run within 5 s and no more than 16 ms later than the later of a single return and the same play on
 * `main`, and the others stand no longer than a single return's stand plus the gap plus 16 ms
 * (SC-003). `main` is the same play with pages that send no count, whose runs take spec 035's rule
 * unchanged (research.md R2); it is played only when the single return alone does not bound it.
 */
export function sweep(rows: readonly Row[]): void {
  describe.each(rows.map((row) => ({ row, name: title(row) })))(
    'two quick returns while the run waits: $name',
    ({ row }) => {
      let single: Result | null = null;
      it.each(GAPS)(
        '%i ms apart',
        (gap) => {
          single ??= play(row, null);
          expect(single.wrong).toEqual([]);
          const { back, stood, wrong } = play(row, gap);
          expect(wrong).toEqual([]);
          expect(back).not.toBeNull();
          expect(back!).toBeLessThan(5000);
          if (back! > single.back! + FRAME_MS) {
            const main = play({ ...row, noCount: true }, gap).back ?? single.back!;
            expect(back!).toBeLessThanOrEqual(Math.max(single.back!, main) + FRAME_MS);
          }
          expect(stood).toBeLessThanOrEqual(single.stood + gap + FRAME_MS);
        },
        PLAY_TIMEOUT,
      );
    },
  );
}

/** Every timing of `row`, how many fail (SC-005). */
export function failures(row: Row): number {
  return GAPS.filter((gap) => play(row, gap).wrong.length > 0).length;
}
