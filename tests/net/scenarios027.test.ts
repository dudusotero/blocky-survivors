import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { createAndJoin, createHarness, runFrames, startRun } from './harness';

// specs/027-coop-quick-chat US4 AS2, SC-001 and research.md R15 (task T006): chat never changes a
// run. Two two-player runs from the same seed and commands through coop services, the pure relay
// and one core per browser (tests/net/harness.ts), one with chat every 2 s and one without.

const LAST_TICK = 1200;

/** Each browser's state hash at every 60th tick up to `LAST_TICK`, and the chat each heard. */
function play(chat: boolean): { hashes: Map<number, number>[]; heard: number[] } {
  const h = createHarness();
  createAndJoin(h);
  expect(startRun(h, ['dash', 'orbit'], { seed: 27, invulnerable: true })).toBe(true);
  h.host.axes = { moveX: 127, moveY: 0 };
  h.guest.axes = { moveX: -60, moveY: 90 };
  const heard = h.browsers.map(() => 0);
  h.browsers.forEach((b, i) => b.coop.setChatListener(() => (heard[i]! += 1)));
  const hashes = h.browsers.map(() => new Map<number, number>());
  let lastChat = h.now;
  let msg = 0;
  for (let n = 0; n < LAST_TICK * 4 && h.browsers.some((b) => b.state!.tick < LAST_TICK); n += 1) {
    if (chat && h.now - lastChat >= 2000) {
      lastChat = h.now;
      for (const b of h.browsers) expect(b.coop.sendChat(msg % 8)).toBe(true);
      msg += 1;
      h.pump();
    }
    runFrames(h, 1);
    h.browsers.forEach((b, i) => {
      const { tick } = b.state!;
      if (tick % 60 === 0 && tick <= LAST_TICK) hashes[i]!.set(tick, hashState(b.state!));
    });
  }
  for (const b of h.browsers) {
    expect(b.coop.sessionView()!).toMatchObject({ ended: null, desync: null });
    expect(b.coop.view().connection).toBe('open');
  }
  return { hashes, heard };
}

describe('chat never changes a run (specs/027-coop-quick-chat US4 AS2, SC-001)', () => {
  it('gives every page the same hash at every 60th tick with and without chat', () => {
    const quiet = play(false);
    const chatty = play(true);
    expect(quiet.heard).toEqual([0, 0]);
    expect(chatty.heard.every((count) => count >= 2 * 9)).toBe(true);
    for (let i = 0; i < 2; i += 1) {
      // Ticks 60, 120, … 1200.
      expect(quiet.hashes[i]!.size).toBe(LAST_TICK / 60);
      expect([...chatty.hashes[i]!]).toEqual([...quiet.hashes[i]!]);
    }
    expect([...quiet.hashes[1]!]).toEqual([...quiet.hashes[0]!]);
  });
});
