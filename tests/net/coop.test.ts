import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import {
  ANSWER_MS,
  type Coop,
  createCoop,
  REJOIN_MS,
  RELAY_SILENCE_MS,
  RETRY_MS,
  SAVED_SEAT_MS,
  STATE_WAIT_MS,
} from '../../src/net/coop';
import type { LockstepSession } from '../../src/net/session';
import type { Connect, SocketHandlers } from '../../src/net/socket';
import {
  createAndJoin,
  createHarness,
  dropConnection,
  FRAME_MS,
  runFrames,
  runSteps,
  startRun,
  type Harness,
} from './harness';

// specs/021-online-coop data-model.md "Coop service": one create or join at a time.

describe('coop service', () => {
  it('opens one room on a double create, without Connection lost', () => {
    const h = createHarness();
    h.host.coop.createRoom();
    h.host.coop.createRoom();
    h.host.coop.joinRoom('ABCD');
    h.pump();
    const view = h.host.coop.view();
    expect(view.role).toBe('host');
    expect(view.code).not.toBeNull();
    expect(view.notice).toBeNull();
    expect(view.connection).toBe('open');
    h.guest.coop.joinRoom(view.code!);
    h.pump();
    expect(h.guest.coop.view().code).toBe(view.code);
    expect(h.host.coop.view().players[1]!.present).toBe(true);
  });

  it('forgets the room after Connection lost, so a new room can be created (PR #151 review)', () => {
    const h = createHarness();
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 10);
    h.host.offline = true;
    dropConnection(h, 'host');
    // The rejoin attempts all fail: after 60 s the page gives up (specs/022-coop-revive-four R10).
    runFrames(h, Math.ceil(REJOIN_MS / 16) + 2);
    const lost = h.host.coop.view();
    expect(lost).toMatchObject({ code: null, role: null, notice: 'connectionLost' });
    expect(lost.players.map((seat) => seat.present)).toEqual([false, false, false, false]);
    expect(h.host.coop.session).toBeNull();
    h.host.offline = false;
    h.host.coop.clearNotice();
    h.host.coop.createRoom();
    h.pump();
    expect(h.host.coop.view()).toMatchObject({ role: 'host', connection: 'open', notice: null });
    expect(h.host.coop.view().code).not.toBeNull();
  });

  it('lets a guest leave a closed room and join a new one', () => {
    const h = createHarness();
    createAndJoin(h);
    h.host.coop.leave();
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ roomOpen: false, notice: 'closed' });
    h.guest.coop.leave();
    h.host.coop.createRoom();
    h.pump();
    h.guest.coop.joinRoom(h.host.coop.view().code!);
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ role: 'guest', roomOpen: true });
  });

  it("starts the next run only once the friend is back in the room, never over the friend's run (PR #151 review)", () => {
    const h = createHarness();
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 20);
    const setup = {
      seed: 2,
      heroes: ['dash', 'orbit'] as const,
      build: [],
      invulnerable: false,
      down: [],
    };
    h.host.coop.back();
    h.pump();
    expect(h.host.coop.view().inRoom[1]).toBe(false);
    expect(h.host.coop.start({ ...setup, heroes: [...setup.heroes] })).toBe(false);
    expect(h.guest.coop.view().runs).toBe(1);
    h.guest.coop.back();
    h.pump();
    expect(h.host.coop.view().inRoom[1]).toBe(true);
    expect(h.host.coop.start({ ...setup, heroes: [...setup.heroes] })).toBe(true);
    h.pump();
    expect(h.guest.coop.view().runs).toBe(2);
  });

  it('holds the shared pause for a run that starts while the page is hidden (PR #152 review)', () => {
    const h = createHarness();
    createAndJoin(h);
    h.guest.coop.setPageHidden(true);
    startRun(h);
    expect(h.guest.coop.sessionView()!.pausedBy).toEqual([1]);
    // The hidden page runs no frame: the host holds at the pause, never counting the guest gone.
    for (let n = 0; n < 600; n += 1) {
      h.now += 16;
      h.beat();
      const session = h.host.coop.session!;
      h.host.coop.tick();
      if (session.ready(h.now, [0, 1])) session.take();
      h.host.coop.send(session.produce({ moveX: 0, moveY: 0 }));
      h.pump();
    }
    expect(h.host.coop.sessionView()).toMatchObject({ pausedBy: [1], status: ['here', 'here'] });
    h.guest.coop.setPageHidden(false);
    h.guest.coop.resume();
    h.pump();
    runFrames(h, 30);
    expect(h.host.coop.sessionView()!.pausedBy).toEqual([]);
    expect(h.guest.state!.tick).toBeGreaterThan(0);
  });

  it('seats four players with tags, starts only once every present player picked (specs/022-coop-revive-four T013)', () => {
    const h = createHarness(4);
    createAndJoin(h);
    expect(h.browsers.map((b) => b.coop.view().local)).toEqual([0, 1, 2, 3]);
    expect(h.browsers[3]!.coop.view().players.map((p) => [p.tag, p.present])).toEqual([
      ['P1', true],
      ['P2', true],
      ['P3', true],
      ['P4', true],
    ]);
    h.browsers
      .slice(0, 3)
      .forEach((b, i) => b.coop.pick((['dash', 'orbit', 'brick'] as const)[i]!));
    h.pump();
    expect(h.host.coop.canStart()).toBe(false);
    h.browsers[3]!.coop.pick('dash');
    h.pump();
    expect(h.host.coop.canStart()).toBe(true);
    expect(h.browsers[2]!.coop.view().players.map((p) => p.hero)).toEqual([
      'dash',
      'orbit',
      'brick',
      'dash',
    ]);
  });

  it('sends begin before the run and over when it ends: a join is refused only during the run', () => {
    const h = createHarness(3);
    h.host.coop.createRoom();
    h.pump();
    const code = h.host.coop.view().code!;
    h.browsers[1]!.coop.joinRoom(code);
    h.pump();
    startRun(h, ['dash', 'orbit']);
    h.browsers[2]!.coop.joinRoom(code);
    h.pump();
    expect(h.browsers[2]!.coop.view()).toMatchObject({ role: null, notice: 'started' });
    h.browsers[2]!.coop.clearNotice();
    h.host.coop.endRun();
    h.pump();
    h.browsers[2]!.coop.joinRoom(code);
    h.pump();
    expect(h.browsers[2]!.coop.view()).toMatchObject({ role: 'guest', local: 2 });
  });

  it('leaves with Run already started when its join lands just before the begin (no frozen run)', () => {
    const h = createHarness(3);
    h.host.coop.createRoom();
    h.pump();
    const code = h.host.coop.view().code!;
    h.browsers[1]!.coop.joinRoom(code);
    h.browsers[2]!.coop.joinRoom(code === 'ZZZZ' ? 'YYYY' : 'ZZZZ');
    h.pump();
    expect(h.browsers[2]!.coop.view()).toMatchObject({ role: null, notice: 'notFound' });
    h.browsers[2]!.coop.clearNotice();
    h.host.coop.pick('dash');
    h.browsers[1]!.coop.pick('orbit');
    h.pump();
    // Browser 2's socket is open: its join reaches the relay before the host's begin and start.
    h.browsers[2]!.coop.joinRoom(code);
    expect(
      h.host.coop.start({
        seed: 1,
        heroes: ['dash', 'orbit'],
        build: [],
        invulnerable: false,
        down: [],
      }),
    ).toBe(true);
    h.pump();
    expect(h.browsers[2]!.coop.view()).toMatchObject({ role: null, notice: 'started', runs: 0 });
    expect(h.browsers[2]!.coop.session).toBeNull();
    // Its seat is free again, so the host's next run can start.
    expect(h.host.coop.view().players[2]!.present).toBe(false);
    h.host.coop.back();
    h.browsers[1]!.coop.back();
    h.pump();
    expect(h.host.coop.canStart()).toBe(true);
  });

  it('sends alive once a second from tick(), which keeps a quiet page present on the relay', () => {
    const h = createHarness();
    createAndJoin(h);
    // Neither page sends anything but its keep-alive for 10 s: nobody is gone.
    for (let n = 0; n < 40; n += 1) {
      h.now += 250;
      for (const b of h.browsers) b.coop.tick();
      h.tickRelay(0);
    }
    expect(h.host.coop.view().players[1]!.present).toBe(true);
    // The guest's page is dead: within 7 s the relay counts it gone and the host sees it leave.
    h.guest.frozen = true;
    for (let n = 0; n < 28; n += 1) {
      h.now += 250;
      h.host.coop.tick();
      h.tickRelay(0);
    }
    expect(h.host.coop.view().players[1]!.present).toBe(false);
  });

  it("routes each forwarded message by its sender's id", () => {
    const h = createHarness(3);
    createAndJoin(h);
    h.browsers[2]!.coop.pick('brick');
    h.pump();
    expect(h.host.coop.view().players[2]!.hero).toBe('brick');
    expect(h.browsers[1]!.coop.view().players[2]!.hero).toBe('brick');
    expect(h.browsers[1]!.coop.view().players[0]!.hero).toBeNull();
  });
});

/** Runs frames until `ms` of the clock have passed. */
function runFor(h: Harness, ms: number): void {
  runFrames(h, Math.ceil(ms / 16));
}

describe('rejoin (specs/022-coop-revive-four research.md R8, R10, SC-002)', () => {
  function threeInRun(): Harness {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 30);
    return h;
  }

  it('waits 2 s before the first attempt, then the three sessions agree on the rejoin step', () => {
    const h = threeInRun();
    dropConnection(h, 2);
    expect(h.browsers[2]!.coop.view().connection).toBe('rejoining');
    runFor(h, RETRY_MS - 100);
    expect(h.browsers[2]!.conn).not.toBeNull();
    expect(h.host.coop.sessionView()!.status).toEqual(['here', 'here', 'gone']);
    runFor(h, 200);
    expect(h.host.coop.view().players[2]!.present).toBe(true);
    const back = h.browsers.slice(0, 2).map((b) => b.coop.session!.backAt[2]);
    expect(back[0]).not.toBeNull();
    expect(back[1]).toBe(back[0]);
    runFor(h, 3000);
    const rejoined = h.browsers[2]!.coop.view();
    expect(rejoined.connection).toBe('open');
    expect(rejoined.rejoin).toMatchObject({ step: back[0], matched: true });
    runSteps(h, 120);
    const steps = h.browsers.map((b) => b.coop.session!.nextStep);
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThanOrEqual(6);
  });

  it('refuses a state whose hash differs: Could not rejoin, and its seat is left', () => {
    const h = threeInRun();
    dropConnection(h, 2);
    runFor(h, RETRY_MS + 50);
    const conn = h.browsers[2]!.conn!;
    const send = conn.send.bind(conn);
    conn.send = (text) => send(text.replace(/"hash":\d+/, '"hash":1'));
    runFor(h, 3000);
    expect(h.browsers[2]!.coop.view()).toMatchObject({ role: null, notice: 'couldNotRejoin' });
    expect(h.browsers[2]!.coop.view().rejoin).toMatchObject({ matched: false });
    expect(h.host.coop.sessionView()!.status[2]).toBe('left');
  });

  it('closes and tries again when no state comes within 5 s', () => {
    const h = threeInRun();
    dropConnection(h, 2);
    // The namer (the host) runs no frame: it never reaches the rejoin step to send the state.
    h.host.frozen = true;
    runFor(h, RETRY_MS + 50);
    expect(h.browsers[2]!.coop.view().awaitingState).toBe(true);
    runFor(h, STATE_WAIT_MS);
    expect(h.browsers[2]!.coop.view()).toMatchObject({
      connection: 'rejoining',
      awaitingState: false,
    });
  });

  it('counts a page silent from the relay for 5 s as lost', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h);
    runSteps(h, 10);
    // The host's commands leave in batches of 3 steps: its last frame reaches the guest now (with no
    // unsent command, a batch just left in this frame).
    h.host.coop.send(h.host.coop.session!.flush());
    h.pump();
    // Nothing reaches the guest any more; its own timer runs on, every 250 ms as in main.ts.
    const start = h.now;
    while (h.now - start < RELAY_SILENCE_MS - 250) {
      h.now += 250;
      h.guest.coop.tick();
    }
    expect(h.guest.coop.view().connection).toBe('open');
    h.now += 250;
    h.guest.coop.tick();
    expect(h.guest.coop.view().connection).toBe('rejoining');
  });

  it('refused every time with started, reads Connection lost 60 s after the loss (031 research.md R7)', () => {
    const h = createHarness();
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 30);
    const old = h.host.conn!;
    const lostAt = h.now;
    h.host.cut!();
    // The relay never counts the old connection as silent, so it never holds the seat.
    while (h.host.coop.view().role !== null && h.now - lostAt < 2 * REJOIN_MS) {
      h.rooms.heard(old, h.now);
      runFrames(h, 1);
    }
    expect(h.host.coop.view()).toMatchObject({ role: null, notice: 'connectionLost' });
    expect(h.now - lostAt).toBeGreaterThanOrEqual(REJOIN_MS);
    expect(h.now - lostAt).toBeLessThanOrEqual(REJOIN_MS + 2 * FRAME_MS);
  });

  it('refuses a run whose wait does not fit its players: Could not rejoin (031 peer-messages.md)', () => {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h, undefined, { down: [1, 2], invulnerable: true })).toBe(true);
    runSteps(h, 30);
    const session = h.guest.coop.session as { waitData: LockstepSession['waitData'] };
    const { waitData } = session;
    // One list too few; the run itself and its hash are right.
    session.waitData = (now) => {
      const wait = waitData(now);
      return { ...wait, cmds: wait.cmds.slice(1) };
    };
    dropConnection(h, 'host');
    runFor(h, RETRY_MS + 100);
    expect(h.host.coop.view()).toMatchObject({ role: null, notice: 'couldNotRejoin' });
    expect(h.host.coop.view().rejoin).toMatchObject({ matched: false });
  });

  it('rejoins with the same hash as the others', () => {
    const h = threeInRun();
    dropConnection(h, 1);
    runFor(h, 6000);
    runSteps(h, 200);
    for (let n = 0; n < 50; n += 1) {
      const steps = h.browsers.map((b) => b.coop.session!.nextStep);
      if (steps.every((x) => x === steps[0])) break;
      runFrames(h, 1);
    }
    const hashes = h.browsers.map((b) => hashState(b.state!));
    expect(new Set(hashes).size).toBe(1);
  });
});

describe('the seat of a run (specs/031-coop-wait-reconnect research.md R8)', () => {
  it('is known during the run and while rejoining, and forgotten after it', () => {
    const h = createHarness();
    createAndJoin(h);
    expect(h.guest.coop.view().runSeat).toBeNull();
    expect(startRun(h)).toBe(true);
    runSteps(h, 30);
    expect(h.host.coop.view().runSeat).toBe(0);
    expect(h.guest.coop.view().runSeat).toBe(1);
    dropConnection(h, 'guest');
    expect(h.guest.coop.view()).toMatchObject({ connection: 'rejoining', runSeat: 1 });
    runFor(h, 6000);
    expect(h.guest.coop.view()).toMatchObject({ connection: 'open', runSeat: 1 });
    h.host.coop.endRun();
    h.guest.coop.leave();
    h.pump();
    expect(h.host.coop.view().runSeat).toBeNull();
    expect(h.guest.coop.view().runSeat).toBeNull();
    h.guest.coop.createRoom();
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ role: 'host', runSeat: null });
  });

  it('is not given to another page while its player is connected', () => {
    const h = createHarness(3);
    h.host.coop.createRoom();
    h.pump();
    const code = h.host.coop.view().code!;
    h.guest.coop.joinRoom(code);
    h.pump();
    expect(startRun(h, ['dash', 'orbit'], { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    const copy = h.browsers[2]!.coop;
    copy.joinRoom(code, 1);
    const { nextStep } = h.host.coop.session!;
    runFor(h, SAVED_SEAT_MS + 100);
    expect(copy.view()).toMatchObject({ notice: 'started', role: null, runSeat: null });
    expect(h.host.coop.session!.nextStep).toBeGreaterThan(nextStep + 400);
    for (const b of [h.host, h.guest]) {
      expect(b.coop.sessionView()).toMatchObject({ status: ['here', 'here'], ended: null });
      expect(b.coop.view().connection).toBe('open');
    }
  });
});

describe('batches and the relay beat (specs/023-relay-online T004)', () => {
  /** Every message `who` sends to the relay from now on, parsed. */
  function record(h: Harness, who: 0 | 1): { kind: string; data?: { kind: string } }[] {
    const sent: { kind: string; data?: { kind: string } }[] = [];
    const rooms = h.rooms as { receive: Harness['rooms']['receive'] };
    const receive = rooms.receive.bind(h.rooms);
    rooms.receive = (conn, text, now) => {
      if (conn === h.browsers[who]!.conn) sent.push(JSON.parse(text) as (typeof sent)[number]);
      receive(conn, text, now);
    };
    return sent;
  }

  /** A run with unsent host commands (a batch leaves only every 3 steps). */
  function runWithUnsent(): Harness {
    const h = createHarness();
    createAndJoin(h);
    startRun(h);
    runSteps(h, 10);
    const session = h.host.coop.session!;
    while (session.producedUpTo === session.sentUpTo) runFrames(h, 1);
    return h;
  }

  it('sends the flushed batch before the pause', () => {
    const h = runWithUnsent();
    const session = h.host.coop.session!;
    const unsent = session.producedUpTo - session.sentUpTo;
    const sent = record(h, 0);
    h.host.coop.pause();
    h.pump();
    expect(sent.map((m) => m.data?.kind)).toEqual(['cmds', 'pause']);
    const [cmds, pause] = sent.map((m) => m.data) as unknown as [
      { from: number; list: unknown[] },
      { step: number },
    ];
    expect(cmds.list).toHaveLength(unsent);
    expect(pause.step).toBe(cmds.from + unsent);
    expect(h.guest.coop.session!.view(h.now).pausedBy).toEqual([0]);
  });

  it('sends the flushed batch before over', () => {
    const h = runWithUnsent();
    const sent = record(h, 0);
    h.host.coop.endRun();
    h.pump();
    expect(sent.map((m) => (m.kind === 'fwd' ? m.data!.kind : m.kind))).toEqual(['cmds', 'over']);
  });

  it("answers the relay's alive when its own is at least 1 s old, and not otherwise", () => {
    const h = createHarness();
    createAndJoin(h);
    h.now = 5000;
    h.host.coop.tick();
    h.pump();
    const sent = record(h, 0);
    // The page's own alive left 500 ms ago: no answer.
    h.now = 5500;
    h.beat();
    expect(sent.filter((m) => m.kind === 'alive')).toHaveLength(0);
    // 1600 ms after its own (no clock tick in between, as in a hidden tab): one answer.
    h.now = 6600;
    h.beat();
    expect(sent.filter((m) => m.kind === 'alive')).toHaveLength(1);
  });

  it("does not answer the relay's alive on the friend menu after a refused join", () => {
    const h = createHarness();
    h.host.coop.createRoom();
    h.pump();
    const code = h.host.coop.view().code!;
    h.guest.coop.joinRoom(code === 'ZZZZ' ? 'YYYY' : 'ZZZZ');
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({
      role: null,
      notice: 'notFound',
      connection: 'open',
    });
    const sent = record(h, 1);
    for (let n = 0; n < 10; n += 1) {
      h.now += 1600;
      h.beat();
    }
    expect(sent.filter((m) => m.kind === 'alive')).toHaveLength(0);
  });
});

describe('chat routing (specs/027-coop-quick-chat T005, research.md R1, R2)', () => {
  /** Listens to chat on every browser; returns what each heard as [player, msg]. */
  function listen(h: Harness): [number, number][][] {
    return h.browsers.map((b) => {
      const heard: [number, number][] = [];
      b.coop.setChatListener((player, msg) => heard.push([player, msg]));
      return heard;
    });
  }

  function twoInRun(): Harness {
    const h = createHarness();
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 10);
    return h;
  }

  it('reaches the other page and the sender itself, and one more within 1 s reaches nobody', () => {
    const h = twoInRun();
    const heard = listen(h);
    expect(h.host.coop.sendChat(1)).toBe(true);
    h.pump();
    expect(heard).toEqual([[[0, 1]], [[0, 1]]]);
    h.now += 900;
    expect(h.host.coop.sendChat(2)).toBe(false);
    h.pump();
    expect(heard).toEqual([[[0, 1]], [[0, 1]]]);
    h.now += 100;
    expect(h.guest.coop.sendChat(7)).toBe(true);
    h.pump();
    expect(heard[0]).toEqual([
      [0, 1],
      [1, 7],
    ]);
    runSteps(h, 60);
    for (const b of h.browsers) {
      expect(b.coop.sessionView()!.ended).toBeNull();
      expect(b.coop.view().connection).toBe('open');
    }
  });

  it('is refused outside a room and dropped by a page with no listener', () => {
    const h = createHarness();
    expect(h.host.coop.sendChat(0)).toBe(false);
    createAndJoin(h);
    const heard: [number, number][] = [];
    h.host.coop.setChatListener((player, msg) => heard.push([player, msg]));
    expect(h.guest.coop.sendChat(3)).toBe(true);
    h.pump();
    expect(heard).toEqual([[1, 3]]);
    h.host.coop.setChatListener(null);
    h.now += 1000;
    expect(h.guest.coop.sendChat(4)).toBe(true);
    h.pump();
    expect(heard).toEqual([[1, 3]]);
    expect(h.host.coop.view()).toMatchObject({ connection: 'open', notice: null });
  });

  it('never delivers or replays a chat that reaches a page waiting for its run state', () => {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 30);
    const heard = listen(h);
    dropConnection(h, 2);
    runFor(h, RETRY_MS + 50);
    expect(h.browsers[2]!.coop.view().awaitingState).toBe(true);
    // The waiting page itself sends nothing.
    expect(h.browsers[2]!.coop.sendChat(6)).toBe(false);
    expect(h.host.coop.sendChat(5)).toBe(true);
    h.pump();
    expect(heard[1]).toEqual([[0, 5]]);
    runFor(h, 3000);
    expect(h.browsers[2]!.coop.view()).toMatchObject({ connection: 'open', awaitingState: false });
    expect(h.browsers[2]!.coop.view().rejoin).toMatchObject({ matched: true });
    expect(heard[2]).toEqual([]);
    runSteps(h, 60);
    for (const b of h.browsers) expect(b.coop.sessionView()!.ended).toBeNull();
  });

  it('refuses an id outside 0 to 7 without using the second (PR #196 review)', () => {
    const h = twoInRun();
    const heard = listen(h);
    for (const msg of [8, -1, 1.5, Number.NaN]) expect(h.host.coop.sendChat(msg)).toBe(false);
    h.pump();
    expect(heard).toEqual([[], []]);
    expect(h.host.coop.sendChat(0)).toBe(true);
    for (const b of h.browsers) expect(b.coop.sessionView()!.ended).toBeNull();
  });

  it('lets a page chat in a new room at once after leaving one (PR #196 review)', () => {
    const h = createHarness();
    createAndJoin(h);
    expect(h.host.coop.sendChat(0)).toBe(true);
    h.host.coop.leave();
    h.guest.coop.leave();
    h.pump();
    h.now += 500;
    createAndJoin(h);
    expect(h.host.coop.sendChat(1)).toBe(true);
  });
});

describe('open rooms (specs/033-open-rooms T011 to T014)', () => {
  /** One page with a relay the test plays: what it sent with the time, and the socket's handlers. */
  function scripted() {
    let now = 0;
    const sockets: SocketHandlers[] = [];
    const sent: { at: number; socket: number; kind: string; [field: string]: unknown }[] = [];
    const connect: Connect = (_address, handlers) => {
      const socket = sockets.push(handlers) - 1;
      return {
        send: (text) => sent.push({ at: now, socket, ...(JSON.parse(text) as { kind: string }) }),
        close() {},
      };
    };
    const coop = createCoop('ws://test', '1', () => now, connect, '', 'game.example');
    return {
      coop,
      sockets,
      sent,
      /** Ticks every 250 ms until `to`, as main.ts does; `each` runs after every tick. */
      until(to: number, each = () => {}) {
        while (now < to) {
          now += 250;
          coop.tick();
          each();
        }
      },
      say: (message: object) => sockets.at(-1)!.onMessage(JSON.stringify(message)),
      asked: () => sent.filter((m) => m.kind === 'list').map((m) => m.at),
    };
  }

  const ROOMS = [{ code: 'ABCD', players: 2 }];

  it('takes a relay that leaves open out for one without open rooms, and marks its own messages', () => {
    const page = scripted();
    expect(page.coop.view()).toMatchObject({ knowsOpen: null, open: false, runOpen: false });
    page.coop.createRoom();
    page.sockets[0]!.onOpen();
    page.say({ kind: 'created', code: 'ABCD', player: 0 });
    expect(page.coop.view()).toMatchObject({ role: 'host', knowsOpen: false, open: false });
    page.coop.setOpen(true);
    expect(page.coop.view().open).toBe(false);
    expect(page.sent).toEqual([
      { at: 0, socket: 0, kind: 'create', version: '1', site: 'game.example' },
    ]);
  });

  it("shows the host's switch on every page and keeps it after a run", () => {
    const h = createHarness(3);
    createAndJoin(h);
    const views = () => h.browsers.map((b) => b.coop.view());
    expect(views().map(({ knowsOpen, open }) => [knowsOpen, open])).toEqual(
      Array(3).fill([true, false]),
    );
    h.guest.coop.setOpen(true);
    h.pump();
    expect(views().map(({ open }) => open)).toEqual([false, false, false]);
    h.host.coop.setOpen(true);
    h.pump();
    expect(views().map(({ open }) => open)).toEqual([true, true, true]);
    expect(startRun(h)).toBe(true);
    for (const { coop } of h.browsers) {
      coop.endRun();
      coop.back();
    }
    h.pump();
    expect(views().map(({ open }) => open)).toEqual([true, true, true]);
    h.host.coop.setOpen(false);
    h.pump();
    expect(views().map(({ open }) => open)).toEqual([false, false, false]);
  });

  it.each([true, false])('knows after a reload whether the run began open: %s', (open) => {
    const h = createHarness();
    createAndJoin(h);
    h.host.coop.setOpen(open);
    h.pump();
    expect(startRun(h)).toBe(true);
    runSteps(h, 30);
    const back = h.reload('guest');
    runFor(h, 3000);
    expect(back.coop.view()).toMatchObject({ connection: 'open', runSeat: 1, runOpen: open });
    expect(h.host.coop.view().runOpen).toBe(open);
    h.host.coop.leave();
    expect(h.host.coop.view()).toMatchObject({ open: false, runOpen: false });
  });

  it('asks at once and then every 4 s on one connection, for 60 s', () => {
    const page = scripted();
    page.until(1000);
    expect(page.sockets).toHaveLength(0);
    page.coop.browse(true);
    page.sockets[0]!.onOpen();
    page.say({ kind: 'rooms', list: ROOMS });
    expect(page.coop.view()).toMatchObject({ knowsOpen: true, rooms: ROOMS, busy: false });
    page.until(61_000);
    expect(page.asked()).toEqual(Array.from({ length: 16 }, (_, i) => 1000 + i * 4000));
    expect(page.sockets).toHaveLength(1);
    expect(page.sent[0]).toMatchObject({ kind: 'list', version: '1', site: 'game.example' });
  });

  it('asks nothing while hidden, off the menu or in a room', () => {
    const page = scripted();
    page.coop.browse(true);
    page.sockets[0]!.onOpen();
    page.coop.setPageHidden(true);
    page.until(20_000);
    expect(page.asked()).toEqual([0]);
    page.coop.setPageHidden(false);
    expect(page.asked()).toEqual([0, 20_000]);
    page.coop.browse(false);
    page.until(40_000);
    page.coop.browse(true);
    expect(page.asked()).toEqual([0, 20_000, 40_000]);
    for (let n = 0; n < 3; n += 1) page.say({ kind: 'rooms', list: ROOMS });
    page.coop.createRoom();
    expect(page.coop.view().busy).toBe(true);
    page.until(50_000);
    page.say({ kind: 'created', code: 'ABCD', player: 0, open: false });
    expect(page.coop.view()).toMatchObject({ busy: false, role: 'host' });
    page.until(60_000);
    expect(page.asked()).toEqual([0, 20_000, 40_000]);
    expect(page.sockets).toHaveLength(1);
  });

  it('is quiet about a connection that closes on the menu and asks again after 10 s', () => {
    const page = scripted();
    page.coop.browse(true);
    page.sockets[0]!.onOpen();
    page.say({ kind: 'rooms', list: ROOMS });
    page.until(2000);
    page.sockets[0]!.onClose();
    expect(page.coop.view()).toMatchObject({ notice: null, rooms: ROOMS });
    page.until(11_750);
    expect(page.sockets).toHaveLength(1);
    page.until(12_000);
    expect(page.sockets).toHaveLength(2);
    // The next connection fails, and then one with a join on its way does.
    page.sockets[1]!.onClose();
    expect(page.coop.view().notice).toBeNull();
    page.until(22_000);
    page.coop.joinRoom('ABCD');
    page.sockets[2]!.onClose();
    expect(page.coop.view()).toMatchObject({ notice: 'connectionLost', busy: false });
  });

  it('takes a list off after 15 s', () => {
    const page = scripted();
    page.coop.browse(true);
    page.sockets[0]!.onOpen();
    page.say({ kind: 'rooms', list: ROOMS });
    page.until(15_000);
    expect(page.coop.view().rooms).toEqual(ROOMS);
    page.until(15_250);
    expect(page.coop.view().rooms).toBeNull();
  });

  it('stops asking a relay that does not know the question, and the create after it goes on', () => {
    const page = scripted();
    page.coop.browse(true);
    page.coop.createRoom();
    page.sockets[0]!.onOpen();
    page.say({ kind: 'error', reason: 'bad' });
    expect(page.coop.view()).toMatchObject({ knowsOpen: false, notice: null, busy: true });
    page.say({ kind: 'created', code: 'ABCD', player: 0 });
    expect(page.coop.view().role).toBe('host');
    page.coop.leave();
    page.coop.browse(false);
    page.coop.browse(true);
    page.until(20_000);
    expect(page.asked()).toEqual([0]);
  });

  it('keeps the list when a join on the same connection is refused, and sends no seat', () => {
    const page = scripted();
    page.coop.browse(true);
    page.sockets[0]!.onOpen();
    page.say({ kind: 'rooms', list: ROOMS });
    page.coop.joinRoom('ABCD');
    page.say({ kind: 'error', reason: 'started' });
    expect(page.coop.view()).toMatchObject({ notice: 'started', rooms: ROOMS, busy: false });
    page.until(4000);
    expect(page.sent).toEqual([
      { at: 0, socket: 0, kind: 'list', version: '1', site: 'game.example' },
      { at: 0, socket: 0, kind: 'join', code: 'ABCD', version: '1', site: 'game.example' },
      { at: 4000, socket: 0, kind: 'list', version: '1', site: 'game.example' },
    ]);
  });

  it('asks again for 8 s after started only when the join named a saved seat (PR #232 review)', () => {
    const page = scripted();
    page.coop.joinRoom('ABCD', 1);
    page.sockets[0]!.onOpen();
    const refuse = () => page.say({ kind: 'error', reason: 'started' });
    const joins = () => page.sent.filter((m) => m.kind === 'join');
    refuse();
    let answered = 1;
    page.until(20_000, () => {
      if (joins().length === answered) return;
      answered = joins().length;
      expect(page.coop.view()).toMatchObject({ notice: null, busy: true, retakingSeat: true });
      refuse();
    });
    expect(joins().map(({ at, seat }) => [at, seat])).toEqual(
      [0, 2000, 4000, 6000, 8000].map((at) => [at, 1]),
    );
    expect(page.coop.view()).toMatchObject({ notice: 'started', busy: false, retakingSeat: false });
    page.coop.joinRoom('ABCD');
    expect(page.coop.view()).toMatchObject({ busy: true, retakingSeat: false });
  });

  it('ends a create or join that stays unanswered, and the menu works again (T039)', () => {
    for (const ask of [
      (coop: Coop) => coop.createRoom(),
      (coop: Coop) => coop.joinRoom('ABCD'),
      (coop: Coop) => coop.joinRoom('ABCD', 1),
    ]) {
      const page = scripted();
      ask(page.coop);
      page.sockets[0]!.onOpen();
      page.until(ANSWER_MS - 250);
      expect(page.coop.view()).toMatchObject({ busy: true, notice: null });
      page.until(ANSWER_MS);
      expect(page.coop.view()).toMatchObject({
        busy: false,
        retakingSeat: false,
        connection: 'closed',
        notice: 'connectionLost',
      });
      page.coop.createRoom();
      page.sockets[1]!.onOpen();
      page.say({ kind: 'created', code: 'ABCD', player: 0 });
      expect(page.coop.view()).toMatchObject({ role: 'host', notice: null });
    }
  });

  it('waits for a slow connection: to open, then for the answer, also to a later question (T039)', () => {
    const page = scripted();
    page.coop.joinRoom('ABCD', 1);
    page.until(8000);
    page.sockets[0]!.onOpen();
    page.until(16_000);
    expect(page.coop.view()).toMatchObject({ busy: true, notice: null });
    page.say({ kind: 'joined', code: 'ABCD', player: 1, present: [0, 1], rejoin: true });
    expect(page.coop.view()).toMatchObject({ local: 1, awaitingState: true, notice: null });

    const reload = scripted();
    reload.coop.joinRoom('ABCD', 1);
    reload.sockets[0]!.onOpen();
    reload.until(7000);
    reload.say({ kind: 'error', reason: 'started' });
    reload.until(8000 + ANSWER_MS - 250);
    expect(reload.coop.view()).toMatchObject({ retakingSeat: true, notice: null });
    reload.until(8000 + ANSWER_MS);
    expect(reload.coop.view()).toMatchObject({ busy: false, notice: 'connectionLost' });
  });

  it('closes an attempt to take the seat back that stays unanswered and asks again (T039)', () => {
    const page = scripted();
    page.coop.joinRoom('ABCD', 1);
    page.sockets[0]!.onOpen();
    page.say({ kind: 'joined', code: 'ABCD', player: 1, present: [0, 1], rejoin: true });
    page.until(STATE_WAIT_MS + RETRY_MS);
    expect(page.sockets).toHaveLength(2);
    page.until(STATE_WAIT_MS + 2 * RETRY_MS + ANSWER_MS);
    expect(page.sockets).toHaveLength(3);
    expect(page.coop.view()).toMatchObject({ connection: 'rejoining', notice: null });
  });

  /** An open room of three on the room screen, nobody picked. */
  function openRoom(): Harness {
    const h = createHarness(3);
    createAndJoin(h);
    h.host.coop.setOpen(true);
    h.pump();
    return h;
  }

  /** The room plays a run to its results; every page but `slow` is back on the room screen. */
  function playedOnce(h: Harness, slow: number): void {
    expect(startRun(h)).toBe(true);
    runSteps(h, 20);
    for (const { coop } of h.browsers) coop.endRun();
    h.browsers.forEach(({ coop }, i) => i !== slow && coop.back());
    h.pump();
  }

  /** The pages `ids` play `steps` more steps with equal hashes. */
  function playOn(h: Harness, ids: readonly number[], steps: number): void {
    const pages = ids.map((id) => h.browsers[id]!);
    const from = pages[0]!.coop.session!.nextStep;
    runSteps(h, steps);
    expect(pages[0]!.coop.session!.nextStep).toBeGreaterThanOrEqual(from + steps);
    for (const { coop } of pages) {
      expect(coop.view()).toMatchObject({ connection: 'open', notice: null });
      const { hashCheck, desync } = coop.sessionView()!;
      expect(desync).toBeNull();
      expect(hashCheck!.remote.map(({ hash }) => hash)).toEqual([hashCheck!.local]);
    }
  }

  it('starts with the host and one more who picked; the third reads Run already started (FR-005)', () => {
    const h = openRoom();
    const [host, second, third] = h.browsers.map((b) => b.coop);
    second!.pick('orbit');
    h.pump();
    expect(host!.starters()).toEqual([1]);
    expect(host!.canStart()).toBe(false);
    host!.pick('dash');
    expect(host!.starters()).toEqual([0, 1]);
    expect(host!.canStart()).toBe(true);
    // A private room still waits for everybody.
    host!.setOpen(false);
    expect(host!.starters()).toEqual([0, 1, 2]);
    expect(host!.canStart()).toBe(false);
    host!.setOpen(true);
    h.pump();
    // A first pick and a changed one that reach the host after Start are too late.
    third!.pick('brick');
    second!.pick('brick');
    const setup = { seed: 1, build: [], invulnerable: false, down: [] };
    expect(host!.start({ ...setup, heroes: ['dash', 'orbit'] })).toBe(true);
    h.pump();
    expect(third!.view()).toMatchObject({ role: null, notice: 'started', runs: 0 });
    for (const coop of [host!, second!]) {
      expect(coop.view().setup).toMatchObject({ heroes: ['dash', 'orbit'], present: [0, 1] });
      expect(coop.view().players[2]!.present).toBe(false);
    }
  });

  it('tells a returning page who started, also from a page that was told itself (FR-005, trap 2)', () => {
    const h = openRoom();
    playedOnce(h, 1);
    expect(startRun(h, [null, null, null])).toBe(true);
    runSteps(h, 30);
    const same = () => {
      for (const id of [0, 2]) {
        expect(h.browsers[id]!.coop.view().setup!.present).toEqual([0, 2]);
        expect(h.browsers[id]!.coop.sessionView()!.status).toEqual(['here', 'left', 'here']);
      }
      playOn(h, [0, 2], 120);
    };
    h.reload(2);
    runFor(h, 3000);
    same();
    h.reload(0);
    runFor(h, 3000);
    same();
    dropConnection(h, 2);
    runFor(h, 5000);
    same();
  });
});

describe('a reload while the relay still holds the old connection (PR #232 review)', () => {
  it.each([false, true])('gets its seat back within 8 s (hub: %s)', (hub) => {
    const h = createHarness(2, { hub });
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 30);
    h.guest.cut!();
    const back = h.reload('guest');
    expect(back.coop.view()).toMatchObject({ notice: null, busy: true });
    runFor(h, SAVED_SEAT_MS + 2000);
    expect(back.coop.view()).toMatchObject({
      connection: 'open',
      runSeat: 1,
      notice: null,
      retakingSeat: false,
    });
  });
});

describe('the count sent with a run (specs/036-quick-returns-three data-model.md)', () => {
  it('counts the returned notices for that player on the socket, from 0 on a new one', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h);
    runSteps(h, 10);
    const seen: unknown[] = [];
    const rooms = h.rooms as { receive: Harness['rooms']['receive'] };
    const receive = rooms.receive.bind(h.rooms);
    rooms.receive = (conn, text, now) => {
      const message = JSON.parse(text) as { kind: string; seen?: unknown };
      if (message.kind === 'state') seen.push(message.seen);
      receive(conn, text, now);
    };
    const returnOf = (who: 'host' | 'guest'): void => {
      dropConnection(h, who);
      runFrames(h, Math.ceil(RETRY_MS / FRAME_MS) + 120);
      expect(h[who].coop.view().rejoin?.matched).toBe(true);
    };
    returnOf('guest');
    returnOf('guest');
    // The guest answers the host's return; then the host answers on its new socket, which counts
    // the guest's notices again from 0.
    returnOf('host');
    returnOf('guest');
    expect(seen).toEqual([1, 2, 1, 1]);
  });
});
