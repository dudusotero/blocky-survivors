import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import type { HeroKind, RunState } from '../../src/core/types';
import { REJOIN_LEAD, RELAY_SILENCE_MS } from '../../src/net/coop';
import { BATCH_STEPS, GONE_HOLD_MS, INPUT_DELAY } from '../../src/net/session';
import {
  browserOf,
  createAndJoin,
  createHarness,
  dropConnection,
  FRAME_MS,
  leave,
  pause,
  runFrames,
  runSteps,
  startRun,
  type Browser,
  type Harness,
  type Who,
} from './harness';

// The wait for the last player standing between pages (specs/031-coop-wait-reconnect SC-002, SC-003),
// through coop services, the pure relay and one core per browser (tests/net/harness.ts).

const HEROES: readonly HeroKind[] = ['dash', 'orbit', 'brick', 'dash'];

/**
 * A run of `count` with the heroes of `down` down and the others hurt, `steps` steps in. Nobody is
 * close enough to revive anybody: the standing players walk away first.
 */
function hurtRun(count: number, down: readonly number[], steps = 90): Harness {
  const h = createHarness(count);
  createAndJoin(h);
  const setup = { seed: 7, down: [...down], invulnerable: true };
  expect(startRun(h, HEROES.slice(0, count), setup)).toBe(true);
  // The same change on every page keeps them equal.
  for (const b of h.browsers) {
    for (const player of b.state!.players) if (player.health > 0) player.health = 37 + player.id;
  }
  h.browsers.forEach((b, id) => {
    if (!down.includes(id)) b.axes = { moveX: 127, moveY: 0 };
  });
  runSteps(h, steps);
  return h;
}

/** What a wait must leave as it is: the run's tick and hash and where every hero stands. */
function picture(state: RunState) {
  return {
    tick: state.tick,
    hash: hashState(state),
    heroes: state.players.map(({ x, y, health, away }) => ({ x, y, health, away })),
  };
}

function waitOf(b: Browser) {
  return b.coop.sessionView()!.waitingForGone;
}

/** Runs frames until browser `who` waits for the last player standing; returns what it shows then. */
function untilWait(h: Harness, who: Who) {
  for (let n = 0; n < 60; n += 1) {
    if (waitOf(browserOf(h, who)) !== null) return picture(browserOf(h, who).state!);
    runFrames(h, 1);
  }
  throw new Error('the run never waited');
}

/** Runs frames until browser `who` has the run again (its core made, no step run yet). */
function untilBack(h: Harness, who: Who): void {
  const { runs } = browserOf(h, who).coop.view();
  for (let n = 0; n < 400; n += 1) {
    if (browserOf(h, who).runs > runs) return;
    runFrames(h, 1);
  }
  throw new Error('the player never came back');
}

/** The next three compared ticks of every page in the run show equal hashes, at the same tick. */
function threeEqualHashes(h: Harness, live: readonly Browser[] = h.browsers): void {
  const ticks = new Set<number>();
  for (let n = 0; n < 600 && ticks.size < 3; n += 1) {
    const before = live[0]!.coop.sessionView()!.hashCheck?.tick;
    runFrames(h, 1);
    for (const b of live) expect(b.coop.sessionView()).toMatchObject({ desync: null, ended: null });
    const check = live[0]!.coop.sessionView()!.hashCheck;
    if (check === null || check.tick === before) continue;
    expect(check.remote).toHaveLength(live.length - 1);
    for (const { hash } of check.remote) expect(hash).toBe(check.local);
    ticks.add(check.tick);
  }
  expect(ticks.size).toBe(3);
  // A page that had to catch up stays some steps behind, so the states are compared by tick.
  const hashes = new Map<number, number[]>();
  for (let n = 0; n < 60; n += 1) {
    for (const { state } of live) {
      hashes.set(state!.tick, [...(hashes.get(state!.tick) ?? []), hashState(state!)]);
    }
    runFrames(h, 1);
  }
  const common = [...hashes.values()].filter((list) => list.length === live.length);
  expect(common.length).toBeGreaterThan(0);
  for (const list of common) expect(new Set(list).size).toBe(1);
}

/** `who` came back from the wait `before` showed: the same run, its hero as it stood, never away. */
function backFrom(h: Harness, who: Who, before: ReturnType<typeof picture>): void {
  const { rejoin, connection } = browserOf(h, who).coop.view();
  expect(connection).toBe('open');
  expect(rejoin).toMatchObject({ matched: true, hash: before.hash });
}

describe('US1 the run waits and goes on (SC-002)', () => {
  it.each([
    ['the host', 0, 1],
    ['the guest', 1, 0],
  ])("AS1, AS2: %s's drop stops the run until they are back, standing", (_name, gone, waiting) => {
    const h = hurtRun(2, [waiting]);
    dropConnection(h, gone);
    const before = untilWait(h, waiting);
    expect(waitOf(browserOf(h, waiting))).toEqual({ players: [gone], seconds: 60 });
    runFrames(h, 60);
    expect(waitOf(browserOf(h, waiting))).toEqual({ players: [gone], seconds: 59 });
    const { tick, hash, heroes } = before;
    expect(heroes[gone]).toMatchObject({ health: 37 + gone, away: false });
    untilBack(h, gone);
    expect(picture(browserOf(h, waiting).state!)).toEqual({ tick, hash, heroes });
    backFrom(h, gone, before);
    expect(waitOf(browserOf(h, waiting))).toBeNull();
    runSteps(h, 1);
    for (const b of h.browsers) {
      expect(b.state!.tick).toBeGreaterThan(tick);
      expect(b.state!.players[gone]).toMatchObject({ away: false });
      expect(b.state!.players[gone]!.health).toBeGreaterThanOrEqual(37 + gone);
    }
    threeEqualHashes(h);
  });

  it('AS3: the guest reloads and is back down, then the host reloads and is back standing', () => {
    const h = hurtRun(2, []);
    h.reload('guest');
    untilBack(h, 'guest');
    runSteps(h, REJOIN_LEAD);
    expect(h.guest.state!.players[1]!.health).toBe(0);
    const coming = h.reload('host');
    coming.axes = { moveX: 0, moveY: 127 };
    const before = untilWait(h, 'guest');
    expect(before.heroes[0]!.health).toBeGreaterThanOrEqual(37);
    untilBack(h, 'host');
    expect(picture(h.guest.state!)).toEqual(before);
    backFrom(h, 'host', before);
    expect(h.host.coop.view()).toMatchObject({ role: 'host', local: 0 });
    runSteps(h, 5);
    for (const b of h.browsers) {
      expect(b.state!.players[0]!.away).toBe(false);
      expect(b.state!.players[0]!.health).toBeGreaterThanOrEqual(37);
    }
    threeEqualHashes(h);
  });

  it('AS4: in a run of three where another hero stands, the run goes on without waiting', () => {
    const h = hurtRun(3, [1]);
    dropConnection(h, 2);
    h.browsers[2]!.offline = true;
    const { tick } = h.host.state!;
    for (let n = 0; n < 120; n += 1) {
      runFrames(h, 1);
      expect(waitOf(h.host)).toBeNull();
      expect(waitOf(h.guest)).toBeNull();
    }
    expect(h.host.state!.tick).toBeGreaterThan(tick + 100);
    expect(h.host.state!.players[2]).toMatchObject({ health: 0, away: true });
  });

  it('waits again at a second drop, with a new 60 s', () => {
    const h = hurtRun(2, [1]);
    dropConnection(h, 'host');
    const first = untilWait(h, 'guest');
    untilBack(h, 'host');
    runSteps(h, 60);
    dropConnection(h, 'host');
    const second = untilWait(h, 'guest');
    expect(second.tick).toBeGreaterThan(first.tick);
    expect(waitOf(h.guest)).toEqual({ players: [0], seconds: 60 });
    untilBack(h, 'host');
    expect(picture(h.guest.state!)).toEqual(second);
    backFrom(h, 'host', second);
    threeEqualHashes(h);
  });

  it('keeps a pending offer of the gone player, who finds the same cards', () => {
    const h = hurtRun(2, [1]);
    for (const b of h.browsers) {
      const { x, y } = b.state!.players[0]!;
      (b.state as { invulnerable: boolean }).invulnerable = false;
      b.state!.gems.push({ id: 9999, x, y, px: x, py: y, target: -1, value: 5, waited: 0 });
    }
    runSteps(h, 10);
    const { offer } = h.host.state!.players[0]!;
    expect(offer).not.toBeNull();
    dropConnection(h, 'host');
    const before = untilWait(h, 'guest');
    untilBack(h, 'host');
    backFrom(h, 'host', before);
    expect(h.host.state!.players[0]!.offer).toEqual(offer);
    h.host.coop.session!.choose(0, false);
    runSteps(h, 2 * INPUT_DELAY);
    for (const b of h.browsers) {
      expect(b.state!.players[0]!.offer).toBeNull();
      expect(b.state!.tick).toBeGreaterThan(before.tick);
    }
    threeEqualHashes(h);
  });
});

describe('US1 the other ways back (SC-002)', () => {
  it('answers at the stopped step a player back before the run reached it (a quick reload)', () => {
    const h = hurtRun(2, [1]);
    const coming = h.reload('host');
    // Back in the seat while the guest still has steps to run: no wait yet, and no run sent.
    expect(waitOf(h.guest)).toBeNull();
    expect(coming.coop.view()).toMatchObject({ local: 0, awaitingState: true });
    const { nextStep } = h.guest.coop.session!;
    untilBack(h, 'host');
    const step = coming.coop.view().rejoin!.step;
    expect(step).toBeGreaterThan(nextStep);
    expect(step).toBeLessThan(nextStep + INPUT_DELAY + 1);
    expect(coming.coop.view().rejoin!.matched).toBe(true);
    expect(coming.state!.players[0]).toMatchObject({ away: false });
    expect(coming.state!.players[0]!.health).toBeGreaterThanOrEqual(37);
    runSteps(h, 60);
    expect(h.guest.state!.players[0]!.health).toBeGreaterThanOrEqual(37);
    threeEqualHashes(h);
  });

  it('answers a return during a pause after the resume, repeats of another pause included (R5)', () => {
    const h = hurtRun(3, [1, 2]);
    pause(h, 1);
    runFrames(h, 30);
    const held = h.guest.coop.session!.nextStep;
    dropConnection(h, 0);
    for (let n = 0; n < 200 && !h.host.coop.view().awaitingState; n += 1) runFrames(h, 1);
    expect(h.host.coop.view().awaitingState).toBe(true);
    // P3 pauses and resumes, then P2 resumes; the host holds all of it for its new session.
    pause(h, 2);
    runFrames(h, 10);
    pause(h, 2, false);
    runFrames(h, 10);
    expect(h.guest.coop.session!.nextStep).toBe(held);
    expect(h.host.coop.view().awaitingState).toBe(true);
    pause(h, 1, false);
    untilBack(h, 0);
    expect(h.host.coop.view().rejoin).toMatchObject({ matched: true });
    expect(h.host.coop.view().rejoin!.step).toBeGreaterThan(held);
    expect(h.host.coop.sessionView()!.pausedBy).toEqual([]);
    runSteps(h, 60);
    expect(h.host.state!.players[0]).toMatchObject({ away: false });
    expect(h.host.state!.players[0]!.health).toBeGreaterThanOrEqual(37);
    threeEqualHashes(h);
  });

  it('is answered by a page that runs no frame, and then shows its pause (R6)', () => {
    const h = hurtRun(2, [1]);
    dropConnection(h, 'host');
    const before = untilWait(h, 'guest');
    pause(h, 'guest');
    h.guest.hidden = true;
    untilBack(h, 'host');
    backFrom(h, 'host', before);
    runFrames(h, 60);
    const { tick } = h.host.state!;
    expect(tick).toBeGreaterThan(before.tick);
    expect(tick).toBeLessThanOrEqual(before.tick + INPUT_DELAY);
    expect(h.host.coop.sessionView()!.pausedBy).toEqual([1]);
    expect(h.host.state!.players[0]!.health).toBeGreaterThanOrEqual(37);
    h.guest.hidden = false;
    pause(h, 'guest', false);
    threeEqualHashes(h);
  });

  it('is answered by a page that runs no frame since its last step before the stopped one (R6)', () => {
    const h = hurtRun(2, []);
    dropConnection(h, 'host');
    const held = () => h.guest.coop.session!.waitData(h.now).cmds[0]!.length;
    while (held() > 1) runFrames(h, 1);
    // The guest falls in that last step: before it, the host was not the only one standing.
    const state = h.guest.state as { -readonly [K in keyof RunState]: RunState[K] };
    const { x, y } = Object.assign(state.players[1]!, { health: 0.001 });
    expect(state.enemies.length).toBeGreaterThan(0);
    for (const enemy of state.enemies) Object.assign(enemy, { x, y, px: x, py: y });
    state.invulnerable = false;
    runFrames(h, 1);
    state.invulnerable = true;
    expect(held()).toBe(0);
    expect(state.players.map(({ health }) => health > 0)).toEqual([true, false]);
    const before = picture(h.guest.state!);
    pause(h, 'guest');
    h.guest.hidden = true;
    expect(waitOf(h.guest)).toMatchObject({ players: [0] });
    untilBack(h, 'host');
    backFrom(h, 'host', before);
    h.guest.hidden = false;
    pause(h, 'guest', false);
    threeEqualHashes(h);
  });

  it('plays the last commands of a player lost just before the rejoin step (PR #224 review)', () => {
    const h = hurtRun(3, [0, 2]);
    dropConnection(h, 2);
    const coming = h.browsers[2]!;
    for (let n = 0; n < 400 && !coming.coop.view().awaitingState; n += 1) runFrames(h, 1);
    const step = h.host.coop.session!.backAt[2]!;
    while (h.host.coop.session!.nextStep < step - 5) runFrames(h, 1);
    expect(coming.coop.view().awaitingState).toBe(true);
    // P2, the last one standing, is lost before P3 has the run: P3 hears it while it waits.
    dropConnection(h, 1);
    untilBack(h, 2);
    expect(coming.coop.view().rejoin).toMatchObject({ step, matched: true });
    const before = untilWait(h, 0);
    expect(before.tick).toBeGreaterThan(coming.coop.view().rejoin!.step);
    runFrames(h, 5);
    expect(picture(coming.state!)).toEqual(before);
    expect(waitOf(coming)).toMatchObject({ players: [1] });
    untilBack(h, 1);
    backFrom(h, 1, before);
    threeEqualHashes(h);
  });

  it('a player whose first try is refused, the relay still holding the old connection, gets back (R7)', () => {
    const h = hurtRun(2, [1]);
    const lostAt = h.now;
    h.host.cut!();
    // The relay counts the old connection's silence: until then the seat is not held, so every try
    // is refused with `started` and the guest hears nothing.
    while (h.now - lostAt < RELAY_SILENCE_MS - 1000) {
      runFrames(h, 1);
      expect(h.host.coop.view()).toMatchObject({ connection: 'rejoining', awaitingState: false });
      expect(waitOf(h.guest)).toBeNull();
    }
    expect(h.host.conn).not.toBeNull();
    while (waitOf(h.guest) === null && h.now - lostAt < RELAY_SILENCE_MS + 1000) runFrames(h, 1);
    const before = untilWait(h, 'guest');
    untilBack(h, 'host');
    expect(picture(h.guest.state!)).toEqual(before);
    backFrom(h, 'host', before);
    runSteps(h, 5);
    expect(h.host.state!.players[0]).toMatchObject({ away: false });
    expect(h.host.state!.players[0]!.health).toBeGreaterThanOrEqual(37);
    threeEqualHashes(h);
  });

  it('a down player who reloads during the wait is back in their own seat and waits too (R8)', () => {
    const h = hurtRun(3, [1, 2]);
    h.host.offline = true;
    dropConnection(h, 0);
    const before = untilWait(h, 2);
    runFrames(h, 120);
    h.reload(1);
    // Answered at once: the next frame makes its core.
    runFrames(h, 1);
    expect(h.guest.coop.view()).toMatchObject({ role: 'guest', local: 1 });
    backFrom(h, 1, before);
    runFrames(h, 120);
    expect(picture(h.guest.state!)).toEqual(before);
    const waiting = waitOf(h.browsers[2]!);
    expect(waiting).toMatchObject({ players: [0] });
    expect(waiting!.seconds).toBeLessThan(58);
    expect(waitOf(h.guest)).toEqual(waiting);
    h.host.offline = false;
    untilBack(h, 0);
    expect(h.host.coop.view()).toMatchObject({ role: 'host', local: 0 });
    backFrom(h, 0, before);
    threeEqualHashes(h);
    for (const b of h.browsers) {
      expect(b.state!.players.map(({ health }) => health > 0)).toEqual([true, false, false]);
      expect(b.state!.players[0]).toMatchObject({ away: false });
    }
  });

  it('a page that still has commands to send gives the run without them (R3)', () => {
    const h = hurtRun(2, [1]);
    // Batches of 3 steps leave both pages at the same boundary, so nothing is unsent at the stopped
    // step; a pause between two of them moves the host's.
    while (h.host.coop.session!.producedUpTo % BATCH_STEPS === 0) runFrames(h, 1);
    pause(h, 'host');
    runFrames(h, 30);
    pause(h, 'host', false);
    runSteps(h, 30);
    dropConnection(h, 'host');
    const before = untilWait(h, 'guest');
    const { producedUpTo, sentUpTo } = h.guest.coop.session!;
    expect(producedUpTo).toBeGreaterThan(sentUpTo);
    untilBack(h, 'host');
    backFrom(h, 'host', before);
    threeEqualHashes(h);
  });

  it('two of four standing players gone together: one back starts the run, the other falls', () => {
    const h = hurtRun(4, [0, 1]);
    h.browsers[3]!.offline = true;
    h.browsers[2]!.drop!();
    h.browsers[3]!.drop!();
    h.pump();
    const before = untilWait(h, 0);
    expect(picture(h.guest.state!)).toEqual(before);
    for (const id of [0, 1]) {
      expect(waitOf(browserOf(h, id))).toEqual({ players: [2, 3], seconds: 60 });
    }
    untilBack(h, 2);
    backFrom(h, 2, before);
    runSteps(h, 30);
    for (const id of [0, 1, 2]) {
      const { players } = browserOf(h, id).state!;
      expect(players[2]!.health).toBeGreaterThanOrEqual(39);
      expect(players[3]).toMatchObject({ health: 0, away: true });
    }
    h.browsers[3]!.offline = false;
    untilBack(h, 3);
    expect(h.browsers[3]!.coop.view().rejoin).toMatchObject({ matched: true });
    expect(h.browsers[3]!.state!.players[3]!.health).toBe(0);
    threeEqualHashes(h);
    expect(h.browsers[3]!.state!.players[3]).toMatchObject({ health: 0, away: false });
  });
});

describe('US2 the ends of a wait (SC-003)', () => {
  it('without a return the run is over at 60 s from the loss, at the tick where it stopped', () => {
    const h = hurtRun(2, [1]);
    h.host.offline = true;
    const lostAt = h.now;
    dropConnection(h, 'host');
    const before = untilWait(h, 'guest');
    while (h.guest.state!.phase !== 'over' && h.now < lostAt + 2 * GONE_HOLD_MS) runFrames(h, 1);
    expect(h.now - lostAt).toBeGreaterThanOrEqual(GONE_HOLD_MS);
    expect(h.now - lostAt).toBeLessThanOrEqual(GONE_HOLD_MS + 1000 + 2 * FRAME_MS);
    expect(h.guest.state).toMatchObject({
      phase: 'over',
      endReason: 'gaveUp',
      tick: before.tick,
    });
  });

  it('a returning page that reads "Could not rejoin." ends it at once', () => {
    const h = hurtRun(2, [1]);
    dropConnection(h, 'host');
    const before = untilWait(h, 'guest');
    // The host's copy will not match the hash: the guest's state changes between hash and text.
    const { x } = h.guest.state!.players[0]!;
    let reads = 0;
    Object.defineProperty(h.guest.state!.players[0]!, 'x', {
      enumerable: true,
      configurable: true,
      get: () => (reads++ === 0 ? x : x + 1),
    });
    for (let n = 0; n < 400 && h.host.coop.view().notice === null; n += 1) runFrames(h, 1);
    expect(h.host.coop.view()).toMatchObject({ notice: 'couldNotRejoin', role: null });
    runFrames(h, 2);
    expect(h.guest.state).toMatchObject({ phase: 'over', endReason: 'gaveUp', tick: before.tick });
  });

  it('a waiting player who leaves has no room any more, and a third keeps waiting', () => {
    const h = hurtRun(3, [1, 2]);
    dropConnection(h, 0);
    const before = untilWait(h, 1);
    untilWait(h, 2);
    leave(h, 1);
    expect(h.guest.coop.view()).toMatchObject({ role: null, code: null, connection: 'closed' });
    runFrames(h, 30);
    expect(waitOf(h.browsers[2]!)).toEqual({ players: [0], seconds: 60 });
    expect(picture(h.browsers[2]!.state!)).toEqual(before);
    untilBack(h, 0);
    backFrom(h, 0, before);
    threeEqualHashes(h, [h.browsers[0]!, h.browsers[2]!]);
  });
});
