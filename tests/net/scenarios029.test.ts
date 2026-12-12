import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import type { HeroKind } from '../../src/core/types';
import { createAndJoin, createHarness, dropConnection, runFrames, startRun } from './harness';

// specs/029-hero-skills US5 AS1 and research.md R11 (task T009): skills in a room, through coop
// services, the pure relay and one core per browser (tests/net/harness.ts).

/** A two-player room in a run, both heroes walking, with each page's hash at every 60th tick. */
function playRoom(heroes: [HeroKind, HeroKind]) {
  const h = createHarness();
  createAndJoin(h);
  expect(startRun(h, heroes, { seed: 29, invulnerable: true })).toBe(true);
  h.host.axes = { moveX: -60, moveY: 90 };
  h.guest.axes = { moveX: 127, moveY: 0 };
  const hashes = h.browsers.map(() => new Map<number, number>());
  const runUntil = (done: () => boolean): void => {
    for (let n = 0; n < 2000 && !done(); n += 1) {
      runFrames(h, 1);
      h.browsers.forEach((b, i) => {
        if (b.state!.tick % 60 === 0) hashes[i]!.set(b.state!.tick, hashState(b.state!));
      });
    }
    expect(done()).toBe(true);
  };
  /** Runs until both pages reached `tick` and stand at the same one. */
  const runTo = (tick: number): void =>
    runUntil(() => h.host.state!.tick >= tick && h.host.state!.tick === h.guest.state!.tick);
  /** Each page's skill entries, by player id. */
  const skills = () => h.browsers.map((b) => b.state!.players.map((player) => player.skill));
  return { h, hashes, runUntil, runTo, skills };
}

describe('skills in a room (specs/029-hero-skills US5 AS1)', () => {
  it('both pages hold the skills of Brick and Dash and equal hashes', () => {
    const { h, hashes, runTo, skills } = playRoom(['brick', 'dash']);
    runTo(30);
    h.guest.press = true;
    runTo(60);
    h.host.press = true;
    runTo(120);
    const [host, guest] = skills();
    expect(host![0]!.effect).toBeGreaterThan(0);
    expect(host![1]!.recharge).toBeGreaterThan(0);
    expect(guest).toEqual(host);
    // One press is in one command only.
    expect(h.guest.taken.flat().filter((command) => command.skill === true)).toHaveLength(2);
    runTo(600);
    expect(skills()[1]).toEqual(skills()[0]);
    expect([...hashes[0]!.keys()]).toEqual([60, 120, 180, 240, 300, 360, 420, 480, 540, 600]);
    expect([...hashes[1]!]).toEqual([...hashes[0]!]);
  });

  it('a page that drops and rejoins during an effect has the same entries and hash', () => {
    const { h, hashes, runUntil, runTo, skills } = playRoom(['orbit', 'dash']);
    h.guest.press = true;
    runTo(60);
    h.host.press = true;
    runTo(90);
    dropConnection(h, 'guest');
    // The page takes its seat back by itself and starts a new core from the state it gets.
    const { runs } = h.guest;
    runUntil(() => h.guest.runs > runs);
    expect(h.guest.coop.view()).toMatchObject({ connection: 'open', rejoin: { matched: true } });
    const back = h.guest.state!.tick;
    runTo(back + 1);
    expect(skills()[0]![0]!.effect).toBeGreaterThan(0);
    expect(skills()[0]![1]!.recharge).toBeGreaterThan(0);
    expect(skills()[1]).toEqual(skills()[0]);
    expect(hashState(h.guest.state!)).toBe(hashState(h.host.state!));

    runTo(back + 240);
    const later = [...hashes[1]!].filter(([tick]) => tick > back);
    expect(later).toHaveLength(4);
    for (const [tick, hash] of later) expect(hashes[0]!.get(tick), `tick ${tick}`).toBe(hash);
    for (const b of h.browsers) expect(b.coop.sessionView()!.desync).toBeNull();
  });
});
