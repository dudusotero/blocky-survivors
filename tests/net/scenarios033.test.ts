import { describe, expect, it } from 'vitest';
import {
  browserOf,
  createAndJoin,
  createHarness,
  dropConnection,
  FRAME_MS,
  type Harness,
  pause,
  runFrames,
  runSteps,
  startRun,
} from './harness';

// Open rooms between pages (specs/033-open-rooms), through coop services, the pure relay and one
// core per browser (tests/net/harness.ts).

/** Runs frames until `s` seconds of the clock have passed. */
function seconds(h: Harness, s: number): void {
  runFrames(h, Math.round((s * 1000) / FRAME_MS));
}

/** The first `pages` pages in one open room, the host in it alone by default; returns its code. */
function openRoom(h: Harness, pages = 1): string {
  const code = createAndJoin(h, undefined, pages)!;
  h.host.coop.setOpen(true);
  h.pump();
  return code;
}

/** Within 15 s, the time of SC-001 and SC-002, page `who` lists `rooms`. */
function listsWithin15s(h: Harness, who: number, rooms: readonly object[]): void {
  seconds(h, 15);
  expect(browserOf(h, who).coop.view().rooms).toEqual(rooms);
}

describe('US1 find a room and join it', () => {
  it('AS1: lists a room opened to everyone, and a join puts both pages in it', () => {
    const h = createHarness(2);
    h.guest.coop.browse(true);
    const code = openRoom(h);
    listsWithin15s(h, 1, [{ code, players: 1 }]);
    h.guest.coop.joinRoom(code);
    h.pump();
    for (const { coop } of h.browsers) {
      expect(coop.view().code).toBe(code);
      expect(coop.view().players.filter((p) => p.present)).toHaveLength(2);
    }
  });

  it('AS2: never lists a room with the switch off, whose code still works', () => {
    const h = createHarness(2);
    h.guest.coop.browse(true);
    const code = createAndJoin(h, undefined, 1)!;
    for (let s = 0; s < 15; s += 1) {
      seconds(h, 1);
      expect(h.guest.coop.view().rooms).toEqual([]);
    }
    h.guest.coop.joinRoom(code);
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ role: 'guest', code, notice: null });
  });

  it.each([
    {
      change: 'fills',
      act: (h: Harness, code: string) => [2, 3].forEach((i) => browserOf(h, i).coop.joinRoom(code)),
      refused: 'full',
    },
    { change: 'starts its run', act: (h: Harness) => void startRun(h), refused: 'started' },
    {
      change: 'becomes private',
      act: (h: Harness) => h.host.coop.setOpen(false),
      refused: null,
    },
    {
      change: 'loses its host',
      act: (h: Harness) => dropConnection(h, 'host'),
      refused: 'notFound',
    },
  ])('AS3: a room that $change leaves the list', ({ act, refused }) => {
    const h = createHarness(5);
    const watcher = browserOf(h, 4).coop;
    const code = openRoom(h, 2);
    watcher.browse(true);
    h.pump();
    expect(watcher.view().rooms).toEqual([{ code, players: 2 }]);
    act(h, code);
    h.pump();
    if (refused !== null) {
      // The watcher still shows the row it had: its join stays on the menu and says why.
      expect(watcher.view().rooms).toHaveLength(1);
      watcher.joinRoom(code);
      h.pump();
      expect(watcher.view()).toMatchObject({ role: null, notice: refused });
    }
    listsWithin15s(h, 4, []);
  });

  it('AS4: an empty list is known to be empty', () => {
    const h = createHarness(1);
    h.host.coop.browse(true);
    expect(h.host.coop.view().rooms).toBeNull();
    h.pump();
    expect(h.host.coop.view()).toMatchObject({ rooms: [], knowsOpen: true });
  });

  it('AS5: lists and joins a room whose host was hidden and quiet for 100 s, alone on the relay', () => {
    // The relay Worker beats only when a frame arrives: here none does for 100 s.
    const h = createHarness(2, { hub: true });
    const code = openRoom(h);
    h.host.hidden = true;
    h.host.coop.setPageHidden(true);
    h.now += 100_000;
    h.guest.coop.browse(true);
    h.pump();
    listsWithin15s(h, 1, [{ code, players: 1 }]);
    h.guest.coop.joinRoom(code);
    seconds(h, 10);
    for (const { coop } of h.browsers) {
      expect(coop.view()).toMatchObject({ code, connection: 'open', notice: null });
      expect(coop.view().players.filter((p) => p.present)).toHaveLength(2);
    }
  });
});

describe('US2 the run starts without waiting for everybody', () => {
  it('AS1: an open room starts with the two who picked; the third is on the menu with the list', () => {
    const h = createHarness(3);
    openRoom(h, 3);
    expect(startRun(h, ['dash', 'orbit', null])).toBe(true);
    runSteps(h, 60);
    expect(h.browsers.map((b) => b.state?.players.length)).toEqual([2, 2, undefined]);
    const third = browserOf(h, 2).coop;
    expect(third.view()).toMatchObject({ role: null, code: null, notice: 'started' });
    third.browse(true);
    h.pump();
    expect(third.view()).toMatchObject({ rooms: [], notice: 'started' });
  });

  it('AS2: a private room does not start while one has not picked', () => {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h, ['dash', 'orbit', null])).toBe(false);
    expect(h.browsers.map((b) => b.coop.view().runs)).toEqual([0, 0, 0]);
  });

  it.each([
    { seat: 2, name: 'the highest seat' },
    { seat: 1, name: 'the middle seat' },
  ])('plays on, also after a reload, with $name left out on the results', ({ seat }) => {
    const h = createHarness(3);
    openRoom(h, 3);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    for (const { coop } of h.browsers) coop.endRun();
    const rest = [0, 1, 2].filter((id) => id !== seat);
    for (const id of rest) browserOf(h, id).coop.back();
    h.pump();
    // The picks of the run before still count; the last commands of `seat` come after the start.
    expect(startRun(h, [null, null, null], { invulnerable: true })).toBe(true);
    expect(browserOf(h, seat).coop.view()).toMatchObject({ role: null, notice: 'started' });

    const same = (steps: number): void => {
      const from = h.host.coop.session!.nextStep;
      runSteps(h, steps);
      expect(h.host.coop.session!.nextStep).toBeGreaterThanOrEqual(from + steps);
      const [a, b] = rest.map((id) => browserOf(h, id).coop);
      for (const coop of [a!, b!]) {
        expect(coop.view()).toMatchObject({ connection: 'open', notice: null });
        const { hashCheck, desync } = coop.sessionView()!;
        expect(desync).toBeNull();
        expect(hashCheck!.remote.map(({ hash }) => hash)).toEqual([hashCheck!.local]);
      }
      expect(a!.view().setup!.present).toEqual(rest);
      expect(b!.view().setup!.present).toEqual(rest);
      expect(b!.sessionView()!.status).toEqual(a!.sessionView()!.status);
    };
    same(300);
    h.reload(rest[1]!);
    seconds(h, 3);
    expect(browserOf(h, rest[1]!).coop.view().rejoin).toMatchObject({ matched: true });
    same(120);
  });
});

describe('the end of the run before, seconds late (T038)', () => {
  it('does not open the running room for a newcomer, nor take the seat of a player who returns', () => {
    const h = createHarness(4);
    const code = openRoom(h, 3);
    expect(startRun(h, ['dash', 'orbit', 'brick', null], { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    // P3's page reaches its results too, but its `over` is still on the way when the host starts.
    const { receive } = h.rooms;
    const late: string[] = [];
    const slow = browserOf(h, 2).conn!;
    h.rooms.receive = (conn, text, now) => {
      if (conn === slow) {
        late.push(text);
        return;
      }
      receive(conn, text, now);
      if (!text.includes('"begin"')) return;
      h.rooms.receive = receive;
      for (const message of late) receive(slow, message, now);
    };
    for (const id of [0, 1, 2]) browserOf(h, id).coop.endRun();
    for (const id of [0, 1]) browserOf(h, id).coop.back();
    h.pump();
    expect(startRun(h, [null, null, null, null], { invulnerable: true })).toBe(true);
    expect(late.at(-1)).toContain('"over"');

    const newcomer = browserOf(h, 3).coop;
    newcomer.joinRoom(code);
    h.pump();
    expect(newcomer.view()).toMatchObject({ role: null, notice: 'started' });
    dropConnection(h, 'guest');
    seconds(h, 5);
    expect(h.guest.coop.view()).toMatchObject({ connection: 'open', notice: null });
    expect(h.guest.coop.view().rejoin).toMatchObject({ matched: true });
  });
});

describe('a pause of more than 60 s (T037)', () => {
  /** A private room of two whose host pauses; the guest drops, or reloads its page, meanwhile. */
  function pausedRoom(away: (h: Harness) => void): Harness {
    const h = createHarness(2);
    createAndJoin(h);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    pause(h, 'host');
    seconds(h, 1);
    away(h);
    return h;
  }

  it.each([
    { how: 'drops', away: (h: Harness) => dropConnection(h, 'guest') },
    { how: 'reloads', away: (h: Harness) => void h.reload('guest') },
  ])('keeps the seat of a page that $how meanwhile, and both play on after it', ({ away }) => {
    const h = pausedRoom(away);
    for (let s = 0; s < 150; s += 1) {
      seconds(h, 1);
      expect(h.guest.coop.view()).toMatchObject({ connection: 'rejoining', notice: null });
      // A reloaded page shows no screen of the room before it has the run (src/scenes/RoomScene.ts).
      if (!h.guest.coop.view().runs) expect(h.guest.coop.view().awaitingState).toBe(true);
    }
    pause(h, 'host', false);
    // At worst the page has just closed its connection to ask again.
    seconds(h, 5);
    expect(h.guest.coop.view().rejoin).toMatchObject({ matched: true });
    const { nextStep } = h.host.coop.session!;
    runSteps(h, 120);
    expect(h.host.coop.session!.nextStep).toBeGreaterThanOrEqual(nextStep + 120);
    for (const { coop } of h.browsers) {
      expect(coop.view()).toMatchObject({ connection: 'open', notice: null });
      const { hashCheck, status, desync } = coop.sessionView()!;
      expect({ status, desync }).toEqual({ status: ['here', 'here'], desync: null });
      expect(hashCheck!.remote.map(({ hash }) => hash)).toEqual([hashCheck!.local]);
    }
  });

  it('keeps both seats of two players whose shared network drops meanwhile', () => {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    pause(h, 2);
    seconds(h, 1);
    // Both come back together, again and again: P1, the lowest id, has no run to send P2.
    dropConnection(h, 0);
    dropConnection(h, 1);
    for (let s = 0; s < 90; s += 1) {
      seconds(h, 1);
      expect(h.browsers.map((b) => b.coop.view().notice)).toEqual([null, null, null]);
    }
    pause(h, 2, false);
    seconds(h, 6);
    for (const { coop } of h.browsers) {
      expect(coop.view()).toMatchObject({ connection: 'open', notice: null });
      const { hashCheck, status, desync } = coop.sessionView()!;
      expect({ status, desync }).toEqual({ status: ['here', 'here', 'here'], desync: null });
      expect(hashCheck!.remote.map(({ hash }) => hash)).toContain(hashCheck!.local);
    }
  });

  it('ends for both within about 60 s when the page that paused loses the run too', () => {
    const h = pausedRoom((room) => dropConnection(room, 'guest'));
    seconds(h, 4);
    expect(h.guest.coop.view().awaitingState).toBe(true);
    h.reload('host');
    seconds(h, 70);
    for (const { coop } of h.browsers) expect(coop.view()).toMatchObject({ role: null });
  });
});

describe('two players away at overlapping times (research.md R9)', () => {
  it('gives each its own seat, also to the one whose old connection the relay still holds', () => {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    // P3 switches network, so the relay counts its old connection for 5 s more; P1 is away meanwhile.
    browserOf(h, 2).cut!();
    h.host.offline = true;
    dropConnection(h, 'host');
    seconds(h, 8);
    h.host.offline = false;
    seconds(h, 8);
    expect(h.browsers.map((b) => b.coop.view().local)).toEqual([0, 1, 2]);
    for (const b of h.browsers) {
      expect(b.coop.view()).toMatchObject({ connection: 'open', notice: null });
      expect(b.coop.sessionView()).toMatchObject({ desync: null, pausedBy: [] });
    }
  });

  it('brings both back when the page that was to answer the first one is lost too', () => {
    const h = createHarness(3);
    createAndJoin(h);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    const [p1, p2] = [browserOf(h, 0), browserOf(h, 1)];
    // P1's page is hidden, so it holds the shared pause and runs no frame; P2's network is down.
    p1.hidden = true;
    p1.coop.setPageHidden(true);
    p2.offline = true;
    dropConnection(h, 1);
    seconds(h, 26);
    // P2 has its seat again: P1, the lowest id, is the one to answer and cannot.
    p2.offline = false;
    seconds(h, 4);
    expect(p2.coop.view().awaitingState).toBe(true);
    dropConnection(h, 0);
    p1.hidden = false;
    p1.coop.setPageHidden(false);
    seconds(h, 32);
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
