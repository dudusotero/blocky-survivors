import { describe, expect, it } from 'vitest';
import {
  browserOf,
  createAndJoin,
  createHarness,
  dropConnection,
  FRAME_MS,
  type Harness,
  hide,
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

/** The run of an open room of `pages` pages, after 30 steps; nobody takes damage. */
function openRun(pages: number): Harness {
  const h = createHarness(pages);
  openRoom(h, pages);
  expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
  runSteps(h, 30);
  return h;
}

/** Runs frames until `done`, for at most `limit` seconds; returns the seconds that took. */
function until(h: Harness, limit: number, done: () => boolean): number {
  const from = h.now;
  while (!done() && h.now - from < limit * 1000) runFrames(h, 1);
  expect(done()).toBe(true);
  return (h.now - from) / 1000;
}

/** Every page is in the run with all players here, and no two differ after two more seconds of play. */
function playOnTogether(h: Harness): void {
  const { tick } = h.host.state!;
  runSteps(h, 120);
  expect(h.host.state!.tick).toBeGreaterThan(tick);
  for (const { coop } of h.browsers) {
    expect(coop.view()).toMatchObject({ connection: 'open', notice: null });
    const { hashCheck, status, desync } = coop.sessionView()!;
    expect({ status, desync }).toEqual({ status: h.browsers.map(() => 'here'), desync: null });
    expect(hashCheck!.remote.map(({ hash }) => hash)).toEqual(
      h.browsers.slice(1).map(() => hashCheck!.local),
    );
  }
}

describe('the 30 s clock (T019)', () => {
  const pausedBy = (h: Harness, who = 0) => browserOf(h, who).coop.sessionView()!.pausedBy;

  it('counts 30 s of hold while a third page keeps trying to return, and then all play on', () => {
    const h = openRun(3);
    pause(h, 'host');
    dropConnection(h, 2);
    let returns = 0;
    let waiting = false;
    const took = until(h, 40, () => {
      const now = browserOf(h, 2).coop.view().awaitingState;
      if (now && !waiting) returns += 1;
      waiting = now;
      return pausedBy(h).length === 0;
    });
    expect(returns).toBeGreaterThanOrEqual(4);
    expect(took).toBeGreaterThan(29.5);
    expect(took).toBeLessThan(30.5);
    seconds(h, 6);
    playOnTogether(h);
  });

  it('counts only the time in which the other player of a run of two is connected', () => {
    const h = openRun(2);
    pause(h, 'host');
    dropConnection(h, 'guest');
    let connected = 0;
    until(h, 60, () => {
      if (h.host.coop.view().players[1]!.present) connected += FRAME_MS / 1000;
      return pausedBy(h).length === 0;
    });
    expect(connected).toBeGreaterThan(29.5);
    expect(connected).toBeLessThan(30.5);
    seconds(h, 6);
    playOnTogether(h);
  });

  it('takes two choices in a row together, 30 s after the first was offered', () => {
    const h = openRun(2);
    for (const me of h.browsers) me.state!.players[0]!.offersOwed = 2;
    const { build } = h.host.state!.players[0]!;
    const levels = () =>
      [...build.weapons, ...build.passives].reduce((sum, item) => sum + item.level, 0);
    const before = levels();
    until(h, 2, () => h.guest.state!.players[0]!.offer !== null);
    const { tick } = h.guest.state!;
    const took = until(h, 40, () => h.guest.state!.tick > tick);
    expect(took).toBeGreaterThan(29);
    expect(took).toBeLessThan(32);
    expect(levels()).toBe(before + 2);
    playOnTogether(h);
  });

  it('counts a choice and a pause over it as one hold', () => {
    const h = openRun(2);
    for (const me of h.browsers) me.state!.players[0]!.offersOwed = 1;
    until(h, 2, () => h.guest.state!.players[0]!.offer !== null);
    const { tick } = h.guest.state!;
    seconds(h, 12);
    pause(h, 'host');
    const took = 12 + until(h, 40, () => h.guest.state!.tick > tick);
    expect(took).toBeGreaterThan(29);
    expect(took).toBeLessThan(32);
    expect(pausedBy(h)).toEqual([]);
    playOnTogether(h);
  });

  it('tells the 30 s used up on a tick, whose next hold ends at once, until the run moves on', () => {
    const h = openRun(2);
    const usedUp = () => h.host.coop.hold().usedUp(0);
    for (const me of h.browsers) me.state!.players[0]!.offersOwed = 1;
    until(h, 2, () => h.host.state!.players[0]!.offer !== null);
    seconds(h, 20);
    pause(h, 'guest');
    seconds(h, 9);
    expect([h.host.coop.sessionView()!.chosen, usedUp()]).toEqual([false, false]);
    seconds(h, 5);
    // P1's card is taken, but P2's pause still keeps the run on the same tick.
    expect([h.host.coop.sessionView()!.chosen, usedUp()]).toEqual([true, true]);
    pause(h, 'host');
    expect(pausedBy(h)).toEqual([0, 1]);
    runFrames(h, 2);
    expect([pausedBy(h), usedUp()]).toEqual([[1], true]);
    pause(h, 'guest', false);
    seconds(h, 1);
    expect(usedUp()).toBe(false);
    pause(h, 'host');
    seconds(h, 5);
    expect(pausedBy(h)).toEqual([0]);
  });

  it('shows every page the same countdown, and none in a private room', () => {
    const h = openRun(3);
    pause(h, 'guest');
    const shown = () => h.browsers.map((b) => b.coop.hold().seconds(1));
    seconds(h, 19);
    expect(shown()).toEqual([null, null, null]);
    // The run went on for the input delay after the pause: about 25.2 s of hold.
    seconds(h, 6.5);
    expect(shown()).toEqual([5, 5, 5]);
    expect(h.host.coop.hold().seconds(0)).toBeNull();

    const other = createHarness(2);
    createAndJoin(other);
    startRun(other);
    runSteps(other, 30);
    pause(other, 'host');
    seconds(other, 35);
    expect(pausedBy(other)).toEqual([0]);
    expect(other.guest.coop.hold().seconds(0)).toBeNull();
  });
});

describe('the hidden page (T020)', () => {
  it('drops after 30 s, asks for nothing while hidden, and comes back at once when shown', () => {
    const h = openRun(2);
    hide(h, 'guest');
    const rejoining = () => h.guest.coop.view().connection === 'rejoining';
    const took = until(h, 40, rejoining);
    expect(took).toBeGreaterThan(29.5);
    expect(took).toBeLessThan(30.5);
    const { tick } = h.host.state!;
    const sent = h.guest.log.length;
    seconds(h, 20);
    expect(h.guest.log.slice(sent)).toEqual([]);
    expect(h.host.state!.tick).toBeGreaterThan(tick);
    hide(h, 'guest', false);
    expect(h.guest.coop.view().awaitingState).toBe(true);
    until(h, 3, () => !rejoining());
    expect(h.guest.coop.view().rejoin).toMatchObject({ matched: true });
    playOnTogether(h);
  });

  it('ends its pause 30 s after it was hidden, also when it is shown again before that', () => {
    const h = openRun(2);
    hide(h, 'guest');
    seconds(h, 20);
    // It runs the last steps before its pause only now: they are no new hold (T022).
    hide(h, 'guest', false);
    seconds(h, 5);
    expect(h.browsers.map((b) => b.coop.hold().seconds(1))).toEqual([5, 5]);
    const took = 25 + until(h, 40, () => h.host.coop.sessionView()!.pausedBy.length === 0);
    expect(took).toBeGreaterThan(29);
    expect(took).toBeLessThan(32);
    playOnTogether(h);
  });

  it('drops also when the run started while it was hidden', () => {
    const h = createHarness(2);
    openRoom(h, 2);
    h.guest.coop.pick('orbit');
    hide(h, 'guest');
    expect(startRun(h, ['dash', null], { invulnerable: true })).toBe(true);
    until(h, 31, () => h.guest.coop.view().connection === 'rejoining');
    seconds(h, 2);
    expect(h.host.coop.sessionView()).toMatchObject({ pausedBy: [], status: ['here', 'gone'] });
  });

  it('stays while the only other page connected still waits for the run', () => {
    const h = openRun(2);
    hide(h, 'host');
    dropConnection(h, 'guest');
    seconds(h, 90);
    expect(h.host.coop.view().connection).toBe('open');
    expect(h.guest.coop.view()).toMatchObject({ connection: 'rejoining', notice: null });
    hide(h, 'host', false);
    until(h, 10, () => h.guest.coop.view().connection === 'open');
    playOnTogether(h);
  });

  it('gives a choice still open after the return a new 30 s, on every page', () => {
    const h = createHarness(2);
    openRoom(h, 2);
    // P1 is the only one standing, so the run waits for it at the choice.
    expect(startRun(h, undefined, { invulnerable: true, down: [1] })).toBe(true);
    runSteps(h, 30);
    for (const me of h.browsers) me.state!.players[0]!.chestsOwed = 1;
    const choosing = () => h.host.state!.players[0]!.offer !== null;
    until(h, 2, choosing);
    hide(h, 'host');
    until(h, 31, () => h.host.coop.view().connection === 'rejoining');
    const { tick } = h.guest.state!;
    seconds(h, 5);
    hide(h, 'host', false);
    until(h, 3, () => h.host.coop.view().connection === 'open');
    runFrames(h, 2);
    const shown = () => h.browsers.map((b) => b.coop.hold().seconds(0));
    expect([choosing(), h.host.state!.tick, shown()]).toEqual([true, tick, [null, null]]);
    // The steps go on while the choice is open, the ticks do not: the clock runs on.
    const step = h.host.coop.session!.nextStep;
    seconds(h, 25);
    expect(h.host.coop.session!.nextStep).toBeGreaterThan(step + 60);
    expect([choosing(), h.host.state!.tick, shown()]).toEqual([true, tick, [5, 5]]);
    const took = 25 + until(h, 8, () => !choosing());
    expect(took).toBeGreaterThan(29.5);
    expect(took).toBeLessThan(31);
    playOnTogether(h);
  });

  it('drops again after another 30 s when hidden again before its run arrives', () => {
    const h = openRun(2);
    const guest = () => h.guest.coop.view();
    hide(h, 'guest');
    until(h, 31, () => guest().connection === 'rejoining');
    seconds(h, 5);
    hide(h, 'guest', false);
    expect(guest().awaitingState).toBe(true);
    hide(h, 'guest');
    until(h, 3, () => guest().connection === 'open');
    const took = until(h, 40, () => guest().connection === 'rejoining');
    expect(took).toBeGreaterThan(29);
    expect(took).toBeLessThan(32);
    const { tick } = h.host.state!;
    seconds(h, 2);
    expect(h.host.state!.tick).toBeGreaterThan(tick);
    hide(h, 'guest', false);
    until(h, 3, () => guest().connection === 'open');
    expect(guest().rejoin).toMatchObject({ matched: true });
    playOnTogether(h);
  });

  /** P2 is back in its seat, hidden again before its run arrives, and loses its connection after 4 s. */
  function lostBeforeItsRun(): Harness {
    const h = openRun(3);
    pause(h, 'host');
    dropConnection(h, 'guest');
    until(h, 3, () => h.guest.coop.view().awaitingState);
    hide(h, 'guest');
    seconds(h, 4);
    dropConnection(h, 'guest');
    pause(h, 'host', false);
    return h;
  }

  it('tries when shown after its own 60 s while the relay still holds its seat', () => {
    const h = lostBeforeItsRun();
    // Its 60 s count from the answer to its return, 4 s before the relay's.
    seconds(h, 58);
    expect(h.guest.coop.view()).toMatchObject({ connection: 'rejoining', rejoinSeconds: 0 });
    expect(h.host.coop.sessionView()!.status[1]).toBe('gone');
    hide(h, 'guest', false);
    expect(h.guest.coop.view().awaitingState).toBe(true);
    until(h, 3, () => h.guest.coop.view().connection === 'open');
    playOnTogether(h);
  });

  it('reads Connection lost when shown after the relay has given its seat up', () => {
    const h = lostBeforeItsRun();
    seconds(h, 62);
    expect(h.host.coop.sessionView()!.status[1]).toBe('left');
    hide(h, 'guest', false);
    runFrames(h, 2);
    expect(h.guest.coop.view()).toMatchObject({ role: null, notice: 'connectionLost' });
  });

  it('comes back by itself while hidden in a private room', () => {
    const h = createHarness(2);
    createAndJoin(h);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    hide(h, 'guest');
    dropConnection(h, 'guest');
    until(h, 5, () => h.guest.coop.view().connection === 'open');
    expect(h.guest.coop.view().rejoin).toMatchObject({ matched: true });
  });

  it('keeps the connection of a hidden page that has the run alone while its clock hardly runs', () => {
    // As the relay Worker, which speaks only when somebody has spoken (T022).
    const h = createHarness(2, { hub: true });
    openRoom(h, 2);
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    hide(h, 'guest');
    hide(h, 'host');
    until(h, 31, () => h.host.coop.view().connection === 'rejoining');
    // After about a minute a browser runs the timer of a hidden page only every half a minute or so.
    h.now += 29_000;
    h.guest.coop.tick();
    h.pump();
    expect(h.guest.coop.view().connection).toBe('open');
    hide(h, 'host', false);
    seconds(h, 2);
    hide(h, 'guest', false);
    until(h, 8, () => h.host.coop.view().connection === 'open');
    playOnTogether(h);
  });

  it('brings both back when the second page is hidden and loses its connection while the first is gone', () => {
    const h = openRun(3);
    hide(h, 'host');
    until(h, 31, () => h.host.coop.view().connection === 'rejoining');
    seconds(h, 2);
    hide(h, 'guest');
    seconds(h, 10);
    dropConnection(h, 'guest');
    seconds(h, 5);
    // Both are away now; P3 alone has the run. They come back 3 s apart.
    hide(h, 'host', false);
    seconds(h, 3);
    hide(h, 'guest', false);
    until(h, 5, () => h.browsers.every((b) => b.coop.view().connection === 'open'));
    playOnTogether(h);
  });

  it('keeps the run of two with the hidden page when the other one drops and returns meanwhile', () => {
    const h = openRun(2);
    hide(h, 'guest');
    until(h, 31, () => h.guest.coop.view().connection === 'rejoining');
    hide(h, 'host');
    seconds(h, 10);
    hide(h, 'guest', false);
    // P1 alone has the run and cannot play: P2 waits, with the same seat, for more than 60 s.
    seconds(h, 70);
    expect(h.guest.coop.view()).toMatchObject({ connection: 'rejoining', notice: null });
    expect(h.host.coop.view().connection).toBe('open');
    hide(h, 'host', false);
    pause(h, 'host', false);
    until(h, 10, () => h.guest.coop.view().connection === 'open');
    playOnTogether(h);
  });

  it('only one of two hidden pages drops when both got a choice in the same tick', () => {
    const h = openRun(2);
    // A boss chest gives every standing player a choice at once.
    for (const me of h.browsers) {
      for (const player of me.state!.players) player.chestsOwed = 1;
    }
    until(h, 2, () => h.host.state!.players.every((p) => p.offer !== null));
    seconds(h, 5);
    hide(h, 'host');
    hide(h, 'guest');
    seconds(h, 40);
    expect(h.browsers.map((b) => b.coop.view().connection)).toEqual(['rejoining', 'open']);
    hide(h, 'guest', false);
    hide(h, 'host', false);
    seconds(h, 6);
    expect(h.host.coop.view()).toMatchObject({ connection: 'open', notice: null });
    expect(h.guest.coop.view()).toMatchObject({ connection: 'open', notice: null });
  });

  it.each([{ open: true }, { open: false }])(
    'holds the shared pause when its run arrives, in a room with open $open',
    ({ open }) => {
      const h = createHarness(2);
      if (open) openRoom(h, 2);
      else createAndJoin(h);
      expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
      runSteps(h, 30);
      dropConnection(h, 'guest');
      until(h, 5, () => h.guest.coop.view().awaitingState);
      hide(h, 'guest');
      until(h, 5, () => h.guest.coop.view().connection === 'open');
      seconds(h, 1);
      expect(h.host.coop.sessionView()).toMatchObject({ pausedBy: [1], stalled: false });
      hide(h, 'guest', false);
      pause(h, 'guest', false);
      seconds(h, 1);
      playOnTogether(h);
    },
  );
});
