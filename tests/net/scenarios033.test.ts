import { describe, expect, it } from 'vitest';
import {
  browserOf,
  createAndJoin,
  createHarness,
  dropConnection,
  FRAME_MS,
  runFrames,
  runSteps,
  startRun,
} from './harness';

// Open rooms between pages (specs/033-open-rooms), through coop services, the pure relay and one
// core per browser (tests/net/harness.ts).

describe('two players away at overlapping times (research.md R9)', () => {
  it('brings both back when the page that was to answer the first one is lost too', () => {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    const [p1, p2] = [browserOf(h, 0), browserOf(h, 1)];
    const seconds = (s: number) => runFrames(h, Math.round((s * 1000) / FRAME_MS));
    // P1's page is hidden, so it holds the shared pause and runs no frame; P2's network is down.
    p1.hidden = true;
    p1.coop.setPageHidden(true);
    p2.offline = true;
    dropConnection(h, 1);
    seconds(26);
    // P2 has its seat again: P1, the lowest id, is the one to answer and cannot.
    p2.offline = false;
    seconds(4);
    expect(p2.coop.view().awaitingState).toBe(true);
    dropConnection(h, 0);
    p1.hidden = false;
    p1.coop.setPageHidden(false);
    seconds(32);
    expect(h.browsers.map((b) => b.coop.view().notice)).toEqual([null, null, null]);
    for (const b of h.browsers) {
      expect(b.coop.view()).toMatchObject({ connection: 'open' });
      expect(b.coop.sessionView()).toMatchObject({
        status: ['here', 'here', 'here'],
        desync: null,
      });
    }
    const check = h.browsers[2]!.coop.sessionView()!.hashCheck!;
    expect(check.remote.map(({ hash }) => hash)).toEqual([check.local, check.local]);
    const { tick } = browserOf(h, 2).state!;
    runSteps(h, 60);
    expect(browserOf(h, 2).state!.tick).toBeGreaterThan(tick);
  });
});
