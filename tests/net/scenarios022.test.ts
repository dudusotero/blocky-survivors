import { describe, expect, it } from 'vitest';
import { REVIVE_TICKS } from '../../src/core/balance';
import { hashState } from '../../src/core/hash';
import { maxHealth } from '../../src/core/stats';
import type { HeroKind } from '../../src/core/types';
import { REJOIN_MS } from '../../src/net/coop';
import {
  createAndJoin,
  createHarness,
  dropConnection,
  runFrames,
  runSteps,
  startRun,
  type Browser,
  type Harness,
} from './harness';

// One test per acceptance scenario of specs/022-coop-revive-four (tasks T015, T021, T036),
// through coop services, the pure relay and one core per browser (tests/net/harness.ts).

/** Runs frames until every browser has run the same number of steps. */
function align(h: Harness): void {
  for (let n = 0; n < 100; n += 1) {
    const steps = h.browsers.map((b) => b.coop.session!.nextStep);
    if (steps.every((s) => s === steps[0])) return;
    runFrames(h, 1);
  }
  throw new Error('the browsers never ran the same number of steps');
}

/** Every browser's core has the same hash. */
function sameHashes(h: Harness): void {
  const hashes = h.browsers.map((b) => hashState(b.state!));
  expect(new Set(hashes).size).toBe(1);
}

/** A two-player room started with the guest's hero down (`?down=1` on the host). */
function downRun(): Harness {
  const h = createHarness();
  createAndJoin(h);
  expect(startRun(h, ['dash', 'orbit'], { seed: 7, down: [1] })).toBe(true);
  return h;
}

describe('US1 revive a downed friend (specs/022-coop-revive-four)', () => {
  it('AS1: the host standing still next to the down guest revives it on both browsers after 180 ticks', () => {
    const h = downRun();
    expect(h.browsers.map((b) => b.state!.players[1]!.health)).toEqual([0, 0]);
    runSteps(h, REVIVE_TICKS - 1);
    align(h);
    for (const b of h.browsers) {
      expect(b.state!.players[1]).toMatchObject({ health: 0, revive: REVIVE_TICKS - 1 });
    }
    runSteps(h, 1);
    align(h);
    for (const b of h.browsers) {
      const guest = b.state!.players[1]!;
      expect(guest.health).toBe(maxHealth(guest) / 2);
      expect(guest.revive).toBe(0);
      expect(b.state!.events.some((e) => e.kind === 'revive' && e.player === 1)).toBe(true);
    }
    sameHashes(h);
  });

  it('AS2: the host stepping out of range drains the ring and the hero stays down on both', () => {
    const h = downRun();
    runSteps(h, 90);
    align(h);
    const before = h.host.state!.players[1]!.revive;
    expect(before).toBeGreaterThan(60);
    h.host.axes = { moveX: 127, moveY: 0 };
    runSteps(h, 120);
    align(h);
    for (const b of h.browsers) {
      const guest = b.state!.players[1]!;
      expect(guest.health).toBe(0);
      expect(guest.revive).toBeLessThan(before);
    }
    sameHashes(h);
  });

  it('AS3: every hero down ends the run as died on both browsers', () => {
    const h = downRun();
    // The host walks away from the guest so nobody revives it, with one health point left on both
    // cores (the same change on both keeps them equal) so the first contact downs it.
    h.host.axes = { moveX: 127, moveY: 0 };
    runSteps(h, 30);
    align(h);
    for (const b of h.browsers) b.state!.players[0]!.health = 1;
    for (let n = 0; n < 200 && h.browsers.some((b) => b.state!.phase === 'running'); n += 1) {
      runSteps(h, 60);
    }
    for (const b of h.browsers) {
      expect(b.state!).toMatchObject({ phase: 'over', endReason: 'died' });
    }
    sameHashes(h);
  });
});

describe('US2 four players in one run (specs/022-coop-revive-four)', () => {
  const FOUR: HeroKind[] = ['dash', 'orbit', 'brick', 'dash'];

  it('AS1: four browsers join, pick and start one run, with equal hashes at every compared tick', () => {
    const h = createHarness(4);
    createAndJoin(h);
    expect(startRun(h, FOUR, { seed: 7, invulnerable: true })).toBe(true);
    for (const b of h.browsers) expect(b.state!.players.map((p) => p.hero)).toEqual(FOUR);
    h.browsers[1]!.axes = { moveX: 127, moveY: 0 };
    h.browsers[2]!.axes = { moveX: 0, moveY: -127 };
    h.browsers[3]!.axes = { moveX: -90, moveY: 90 };
    let compared = 0;
    for (let round = 0; round < 6; round += 1) {
      runSteps(h, 60);
      for (const b of h.browsers) {
        const view = b.coop.sessionView()!;
        expect(view.desync).toBeNull();
        if (view.hashCheck === null) continue;
        compared += view.hashCheck.remote.length;
        for (const remote of view.hashCheck.remote) expect(remote.hash).toBe(view.hashCheck.local);
      }
    }
    expect(compared).toBeGreaterThan(0);
    align(h);
    sameHashes(h);
  });

  it('AS2: a fifth browser joining the room of four gets Room is full', () => {
    const h = createHarness(5);
    h.host.coop.createRoom();
    h.pump();
    const code = h.host.coop.view().code!;
    for (const b of h.browsers.slice(1)) {
      b.coop.joinRoom(code);
      h.pump();
    }
    expect(h.browsers.slice(0, 4).map((b) => b.coop.view().local)).toEqual([0, 1, 2, 3]);
    expect(h.browsers[4]!.coop.view()).toMatchObject({ role: null, notice: 'full' });
  });

  it('AS3: with the same seed, more enemies come in 1200 ticks with four players than with two', () => {
    const spawned = (count: number): number => {
      const h = createHarness(count);
      createAndJoin(h);
      startRun(h, FOUR.slice(0, count), { seed: 7, invulnerable: true });
      runSteps(h, 1200);
      align(h);
      const state = h.host.state!;
      return state.kills + state.enemies.length;
    };
    expect(spawned(4)).toBeGreaterThan(spawned(2));
  });
});

describe('US3 rejoin after a dropped connection (specs/022-coop-revive-four)', () => {
  const FOUR: HeroKind[] = ['dash', 'orbit', 'brick', 'dash'];

  /** Runs frames until the live browsers have run the same number of steps. */
  function alignLive(live: readonly Browser[], h: Harness): void {
    for (let n = 0; n < 200; n += 1) {
      const steps = live.map((b) => b.coop.session!.nextStep);
      if (steps.every((s) => s === steps[0])) return;
      runFrames(h, 1);
    }
    throw new Error('the browsers never ran the same number of steps');
  }

  /** Four players in a run (invulnerable, so only the rejoin downs a hero), 120 steps in. */
  function fourInRun(extra = 0): Harness {
    const h = createHarness(4 + extra);
    h.host.coop.createRoom();
    h.pump();
    const code = h.host.coop.view().code!;
    for (const b of h.browsers.slice(1, 4)) {
      b.coop.joinRoom(code);
      h.pump();
    }
    expect(startRun(h, FOUR, { seed: 11, invulnerable: true })).toBe(true);
    runSteps(h, 120);
    return h;
  }

  it('AS1: a dropped player rejoins the same run, down, with the same hashes, and is revived', () => {
    const h = fourInRun();
    const p3 = h.browsers[2]!;
    dropConnection(h, 2);
    runFrames(h, 60);
    const others = [0, 1, 3].map((i) => h.browsers[i]!);
    for (const b of others) {
      expect(b.coop.sessionView()!.status[2]).toBe('gone');
      expect(b.state!.players[2]).toMatchObject({ health: 0, away: true });
    }
    // The page takes its seat back by itself within seconds and gets the state.
    runFrames(h, 300);
    expect(p3.coop.view()).toMatchObject({ connection: 'open', rejoin: { matched: true } });
    for (const b of others) expect(b.coop.sessionView()!.status[2]).toBe('here');
    // Its hero is down where it fell, in its own copy too.
    expect(p3.state!.players[2]!.health).toBe(0);
    // The same hashes at the next three compared ticks.
    for (let round = 0; round < 3; round += 1) {
      runSteps(h, 60);
      alignLive(h.browsers, h);
      for (const b of h.browsers) expect(b.coop.sessionView()!.desync).toBeNull();
      sameHashes(h);
    }
    for (const b of h.browsers) {
      expect(b.state!.players[2]).toMatchObject({ away: false });
    }
    // Revivable: everyone stands still at the start point, so the ring fills.
    runSteps(h, REVIVE_TICKS + 30);
    alignLive(h.browsers, h);
    for (const b of h.browsers) {
      // Revived at half health (and regenerating since).
      expect(b.state!.players[2]!.health).toBeGreaterThanOrEqual(
        maxHealth(b.state!.players[2]!) / 2,
      );
    }
    sameHashes(h);
  });

  it('AS2: a reloaded page with only the room code takes the held seat back', () => {
    const h = fourInRun(1);
    const code = h.host.coop.view().code!;
    h.browsers[3]!.offline = true;
    dropConnection(h, 3);
    runFrames(h, 30);
    // A fresh page (browser 4) knows only the code, as after a reload of `?room=<code>`.
    const fresh = h.browsers[4]!;
    fresh.coop.joinRoom(code);
    runFrames(h, 200);
    expect(fresh.coop.view()).toMatchObject({
      local: 3,
      connection: 'open',
      rejoin: { matched: true },
    });
    const live = [0, 1, 2, 4].map((i) => h.browsers[i]!);
    runSteps(h, 120);
    alignLive(live, h);
    const hashes = live.map((b) => hashState(b.state!));
    expect(new Set(hashes).size).toBe(1);
  });

  it('keeps Back to room for the guests after the host drops and rejoins during the run', () => {
    const h = fourInRun();
    dropConnection(h, 'host');
    runFrames(h, 60);
    expect(h.guest.coop.view().roomOpen).toBe(false);
    runFrames(h, 300);
    expect(h.host.coop.view()).toMatchObject({ connection: 'open', rejoin: { matched: true } });
    for (const b of h.browsers.slice(1)) expect(b.coop.view().roomOpen).toBe(true);
    // The run ends (results screen on every browser): the room is still there for the guests.
    for (const b of h.browsers) b.coop.endRun();
    h.pump();
    for (const b of h.browsers.slice(1)) expect(b.coop.view().roomOpen).toBe(true);
  });

  it('lets a reloaded host start the next run after the run ends and everyone is back in the room', () => {
    const h = fourInRun(1);
    const code = h.host.coop.view().code!;
    h.host.offline = true;
    dropConnection(h, 'host');
    runFrames(h, 30);
    // A fresh page (browser 4) knows only the code, as after a reload of the host's `?room=<code>`.
    const fresh = h.browsers[4]!;
    fresh.coop.joinRoom(code);
    runFrames(h, 200);
    expect(fresh.coop.view()).toMatchObject({
      local: 0,
      role: 'host',
      connection: 'open',
      rejoin: { matched: true },
    });
    const live = [4, 1, 2, 3].map((i) => h.browsers[i]!);
    for (const b of live) b.coop.endRun();
    h.pump();
    for (const b of live) b.coop.back();
    h.pump();
    expect(fresh.coop.view().players.map((p) => p.hero)).toEqual(FOUR);
    expect(fresh.coop.canStart()).toBe(true);
  });

  it('AS3: after 60 s the others see the player left, the page gets Connection lost, the run goes on', () => {
    const h = fourInRun();
    h.browsers[1]!.offline = true;
    dropConnection(h, 1);
    runFrames(h, Math.ceil(REJOIN_MS / 16) + 120);
    expect(h.browsers[1]!.coop.view()).toMatchObject({ role: null, notice: 'connectionLost' });
    const live = [0, 2, 3].map((i) => h.browsers[i]!);
    for (const b of live) expect(b.coop.sessionView()!.status[1]).toBe('left');
    const tick = h.host.state!.tick;
    runSteps(h, 60);
    expect(h.host.state!.tick).toBeGreaterThan(tick);
    alignLive(live, h);
    expect(new Set(live.map((b) => hashState(b.state!))).size).toBe(1);
  });
});
