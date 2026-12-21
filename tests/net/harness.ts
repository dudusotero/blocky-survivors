import { onTestFailed } from 'vitest';
import { createHub } from '../../relay/hub';
import { createRooms, type Connection, type Rooms } from '../../relay/rooms';
import { createRun, stepRun } from '../../src/core/run';
import { HERO_KINDS } from '../../src/core/heroes';
import type { HeroKind, InputCommand, RunState } from '../../src/core/types';
import { createCoop, type Coop } from '../../src/net/coop';
import { type RunSetup, setupFirstBoss } from '../../src/net/protocol';
import type { MoveInput } from '../../src/net/session';
import type { Connect, SocketHandlers } from '../../src/net/socket';

// Two to four browsers in one test (specs/021-online-coop research.md R15, specs/022-coop-revive-four
// research.md R15): coop services linked through the pure relay room table with in-memory
// connections (no sockets), a manual clock shared by the pages and the relay, and one core per
// browser stepped from its coop's runnable steps. Messages travel through one FIFO queue that `pump`
// empties, so delivery order is the order things were sent. A page may have a slow line (`line`,
// specs/035-second-return research.md R4): its messages then arrive that much later, in the same
// order, and `runMs` moves the clock by single milliseconds.

export const VERSION = 'test';
/** Milliseconds per frame of the manual clock. */
export const FRAME_MS = 16;
/** Messages kept per page for a failed check (specs/033-open-rooms research.md R10). */
const LOG_LENGTH = 30;
/** Characters of each message kept: a run state is far longer. */
const LOG_TEXT = 200;
const ALIVE = JSON.stringify({ kind: 'alive' });

/** A browser by role (`host` is browser 0, `guest` browser 1) or by index. */
export type Who = 'host' | 'guest' | number;

export interface Browser {
  readonly coop: Coop;
  /** The core of the current run, or null before the first start. */
  state: RunState | null;
  /** Runs this browser has started a core for. */
  runs: number;
  /** Commands taken per step in the current run. */
  readonly taken: InputCommand[][];
  /** The axes this browser reads each frame. */
  axes: MoveInput;
  /** A skill press waiting for a command; cleared once one carried it (specs/029-hero-skills R7). */
  press: boolean;
  /** Drops the current socket as if the network broke. */
  drop: (() => void) | null;
  /**
   * Cuts the network under the current socket, as a switch of network does: only the page's side
   * closes, so the relay keeps the old connection until 5 s of silence.
   */
  cut: (() => void) | null;
  /** The relay's side of the current socket, or null. */
  conn: Connection | null;
  /** The page is frozen: it answers no relay ping and no `alive` (so the relay counts it silent). */
  frozen: boolean;
  /** The page is hidden: no frame runs, but its clock and its socket go on. */
  hidden: boolean;
  /** The network is down for this page: every new socket closes at once. */
  offline: boolean;
  /** Milliseconds a message takes from this page to the relay, and the same back; 0 at first. */
  line: number;
  /**
   * The page sends its runs without the count of `returned` notices, as a page of v0.29 does
   * (specs/036-quick-returns-three research.md R2); kept across a reload.
   */
  noCount: boolean;
  /** The host of the page's address: the relay lists a room only to pages of its site. */
  readonly site: string;
  /** The last messages in and out, oldest first. */
  readonly log: string[];
  /** How this page's last room ended (its notice, or that it left) and the messages up to then. */
  roomEnd: { readonly reason: string; readonly log: readonly string[] } | null;
}

export interface HarnessOptions {
  /** Each browser's site by index; '' for the others. */
  readonly sites?: readonly string[];
  /**
   * The relay is the Worker's hub (relay/hub.ts): it beats only when a frame arrives and hears only
   * frames. Default: the local relay, which beats by itself and pings.
   */
  readonly hub?: boolean;
}

export interface Harness {
  readonly rooms: Rooms;
  /** Every browser; index 0 creates rooms. */
  readonly browsers: readonly Browser[];
  readonly host: Browser;
  readonly guest: Browser;
  /** The manual clock, in milliseconds. */
  now: number;
  /** Delivers every queued message that is due, including those sent while delivering. */
  pump(): void;
  /** Moves the clock on by `ms` and lets the relay beat (without pings), then delivers. */
  tickRelay(ms: number): void;
  /**
   * The relay's beat (relay/server.ts), at most once a second of the clock: every page that is not
   * frozen answers its ping, the relay counts silence and held seats, every page gets `alive`.
   */
  beat(): void;
  /**
   * Browser `who` reloads its page: the old page drops for good, and a fresh one that knows only the
   * room code and the seat it had in the run (as main.ts keeps them) takes its place in `browsers`
   * and joins, over the same line. `seat` is what the old page had kept, for one that reloads before
   * it has its seat back. With `load`, the new page asks for its seat that many ms after the old one
   * dropped, unless it was replaced meanwhile (specs/036-quick-returns-three research.md R3).
   */
  reload(who: Who, seat?: { readonly code: string; readonly id: number }, load?: number): Browser;
}

/** The browser `who` of `h`. */
export function browserOf(h: Harness, who: Who): Browser {
  const index = who === 'host' ? 0 : who === 'guest' ? 1 : who;
  const me = h.browsers[index];
  if (me === undefined) throw new Error(`no browser ${String(who)}`);
  return me;
}

/** What each page sent and got last, and how its room ended, for a failed check. */
export function report(h: Harness): string {
  return h.browsers
    .map((me, i) => {
      const { code, role, notice, connection } = me.coop.view();
      const lines = [`page ${i}: ${JSON.stringify({ code, role, notice, connection })}`, ...me.log];
      if (me.roomEnd !== null) lines.push(`room ended: ${me.roomEnd.reason}`, ...me.roomEnd.log);
      return lines.join('\n  ');
    })
    .join('\n');
}

/** A client frame as a page of v0.29 sends it: a `state` without `seen`. */
function withoutCount(text: string): string {
  const message = JSON.parse(text) as { kind?: unknown; seen?: unknown };
  if (message.kind !== 'state' || !('seen' in message)) return text;
  delete message.seen;
  return JSON.stringify(message);
}

/** `count` browsers on one relay; call it inside a test, whose failure prints `report`. */
export function createHarness(count = 2, options: HarnessOptions = {}): Harness {
  /** Messages on their way, by the time they arrive, then in the order they were sent. */
  const queue: { readonly at: number; readonly run: () => void }[] = [];
  const push = (line: number, run: () => void): void => {
    const at = harness.now + line;
    let i = queue.length;
    while (i > 0 && queue[i - 1]!.at > at) i -= 1;
    queue.splice(i, 0, { at, run });
  };
  let next = 0;
  const rooms = createRooms(() => {
    next += 1;
    return next % 24;
  });
  const hub = options.hub === true ? createHub(rooms) : null;
  // Looked up at each call: some tests replace `rooms.receive` to read what a page sends.
  const relay = hub ?? {
    open: (conn: Connection, now: number) => rooms.open(conn, now),
    frame: (conn: Connection, text: string, now: number) => rooms.receive(conn, text, now),
    close: (conn: Connection, now: number) => rooms.close(conn, now),
  };

  function browser(site: string): Browser {
    const note = (way: 'in' | 'out' | 'page', text: string): void => {
      me.log.push(`${harness.now} ms ${way} ${text.slice(0, LOG_TEXT)}`);
      if (me.log.length > LOG_LENGTH) me.log.shift();
    };
    let seated = false;
    /** Runs `act` of the page and notes the end of its room, if that ended it. */
    const watch = <T>(act: () => T): T => {
      const result = act();
      const { role, notice } = me.coop.view();
      if (seated && role === null) {
        me.roomEnd = { reason: `${notice ?? 'left'} at ${harness.now} ms`, log: [...me.log] };
      }
      seated = role !== null;
      return result;
    };
    const me: Browser = {
      coop: undefined as unknown as Coop,
      state: null,
      runs: 0,
      taken: [],
      axes: { moveX: 0, moveY: 0 },
      press: false,
      drop: null,
      cut: null,
      conn: null,
      frozen: false,
      hidden: false,
      offline: false,
      line: 0,
      noCount: false,
      site,
      log: [],
      roomEnd: null,
    };
    const connect: Connect = (_address, page: SocketHandlers) => {
      const handlers: SocketHandlers = {
        onOpen: () => page.onOpen(),
        onMessage(text) {
          note('in', text);
          watch(() => page.onMessage(text));
        },
        onClose() {
          note('page', 'connection closed');
          watch(() => page.onClose());
        },
      };
      let open = true;
      if (me.offline) {
        push(0, () => {
          if (open) handlers.onClose();
        });
        return {
          send() {},
          close() {
            open = false;
          },
        };
      }
      const conn: Connection = {
        send(text) {
          // A frozen page answers no question of the relay.
          if (me.frozen && text === ALIVE) return;
          push(me.line, () => {
            if (open) handlers.onMessage(text);
          });
        },
        close() {
          open = false;
        },
      };
      me.conn = conn;
      push(me.line, () => {
        relay.open(conn, harness.now);
        push(me.line, () => {
          if (open) handlers.onOpen();
        });
      });
      me.drop = () => {
        if (!open) return;
        open = false;
        push(me.line, () => relay.close(conn, harness.now));
        handlers.onClose();
      };
      me.cut = () => {
        if (!open) return;
        open = false;
        me.conn = null;
        handlers.onClose();
      };
      return {
        send(sent) {
          if (!open) return;
          const text = me.noCount ? withoutCount(sent) : sent;
          note('out', text);
          push(me.line, () => relay.frame(conn, text, harness.now));
        },
        close() {
          if (!open) return;
          open = false;
          push(me.line, () => relay.close(conn, harness.now));
        },
      };
    };
    const coop = createCoop(
      'ws://test',
      VERSION,
      () => harness.now,
      connect,
      'http://localhost/',
      site,
    );
    // As the run screen ends a hold of 30 s (specs/033-open-rooms research.md R7), with card 0.
    coop.setHoldListener(() => {
      coop.resume();
      if (me.state !== null && me.state.players[coop.view().local]!.offer !== null) {
        if (coop.sessionView()?.chosen === false) coop.session!.choose(0, false);
      }
    });
    (me as { coop: Coop }).coop = {
      ...coop,
      get session() {
        return coop.session;
      },
      tick: () => watch(coop.tick),
      leave: () => watch(coop.leave),
    };
    return me;
  }

  const browsers: Browser[] = [];
  let lastBeat = 0;
  const harness: Harness = {
    rooms,
    browsers,
    get host() {
      return browsers[0]!;
    },
    get guest() {
      return browsers[1]!;
    },
    now: 0,
    pump() {
      for (let n = 0; n < 100_000 && (queue[0]?.at ?? Infinity) <= harness.now; n += 1) {
        queue.shift()!.run();
      }
    },
    tickRelay(ms) {
      harness.now += ms;
      if (hub === null) rooms.beat(harness.now);
      harness.pump();
    },
    beat() {
      if (harness.now - lastBeat < 1000) return;
      lastBeat = harness.now;
      if (hub !== null) return;
      for (const me of browsers) {
        if (me.conn === null || me.frozen) continue;
        rooms.heard(me.conn, harness.now);
      }
      rooms.beat(harness.now);
      harness.pump();
    },
    reload(who, kept, load = 0) {
      const old = browserOf(harness, who);
      const { code, runSeat } = old.coop.view();
      const fresh = browser(old.site);
      fresh.line = old.line;
      fresh.noCount = old.noCount;
      browsers[browsers.indexOf(old)] = fresh;
      old.drop?.();
      const join = (): void => {
        if (!browsers.includes(fresh)) return;
        fresh.coop.joinRoom(kept?.code ?? code ?? '', kept?.id ?? runSeat ?? undefined);
      };
      if (load > 0) push(load, join);
      else join();
      harness.pump();
      return fresh;
    },
  };
  for (let i = 0; i < count; i += 1) browsers.push(browser(options.sites?.[i] ?? ''));
  onTestFailed(() => console.log(report(harness)));
  return harness;
}

/**
 * The host creates a room and the other browsers up to `pages` in all join it, in order (by `code` if
 * given); the rest stay on the menu. Returns the room code the last one sees.
 */
export function createAndJoin(h: Harness, code?: string, pages = h.browsers.length): string | null {
  h.host.coop.createRoom();
  h.pump();
  const created = h.host.coop.view().code;
  for (const me of h.browsers.slice(1, pages)) {
    me.coop.joinRoom(code ?? created ?? '');
    h.pump();
  }
  return h.browsers[pages - 1]!.coop.view().code;
}

const DEFAULT_HEROES: readonly HeroKind[] = ['dash', 'orbit', 'brick', 'dash'];

/**
 * Every browser picks its hero (null: it does not pick) and the host starts with the heroes of the
 * starters, as RoomScene does; every browser in the run creates its core.
 */
export function startRun(
  h: Harness,
  heroes: readonly (HeroKind | null)[] = DEFAULT_HEROES.slice(0, h.browsers.length),
  setup: Partial<RunSetup> = {},
): boolean {
  h.browsers.forEach((me, i) => {
    const hero = heroes[i] ?? null;
    if (hero !== null) me.coop.pick(hero);
  });
  h.pump();
  const ids = h.host.coop.starters();
  const seats = h.host.coop.view().players.slice(0, (ids.at(-1) ?? -1) + 1);
  const started = h.host.coop.start({
    seed: 1,
    heroes: seats.map((p) => (ids.includes(p.id) ? p.hero : null) ?? HERO_KINDS[0]!),
    build: [],
    invulnerable: false,
    down: [],
    ...setup,
  });
  h.pump();
  for (const me of h.browsers) syncRun(me);
  return started;
}

/** Creates the core of a run the coop started since the last frame. */
function syncRun(me: Browser): void {
  const view = me.coop.view();
  if (view.runs === me.runs || view.setup === null) return;
  me.runs = view.runs;
  me.taken.length = 0;
  // A rejoin starts from the state it got, not from the setup (specs/022-coop-revive-four R8).
  const rejoined = me.coop.takeRejoinState();
  if (rejoined !== null) {
    me.state = rejoined;
    return;
  }
  const { seed, heroes, build, invulnerable, down } = view.setup;
  const firstBoss = setupFirstBoss(view.setup);
  me.state = createRun({ seed, heroes, invulnerable, startItems: build, firstBoss, down });
  me.taken.length = 0;
}

/** One frame of one browser: at most one runnable step, then its horizon refilled and sent. */
function frame(h: Harness, me: Browser): void {
  if (me.frozen) return;
  me.coop.tick();
  if (me.hidden) return;
  syncRun(me);
  const session = me.coop.session;
  if (session === null || me.state === null) return;
  me.coop.beforeStep(me.state);
  const standing = me.state.players.filter((p) => p.health > 0).map((p) => p.id);
  if (session.ready(h.now, standing)) {
    const commands = session.take();
    me.taken.push(commands);
    stepRun(me.state, commands);
    me.coop.send(session.afterTick(me.state));
  }
  const { producedUpTo } = session;
  me.coop.send(session.produce(me.axes, me.press));
  if (session.producedUpTo > producedUpTo) me.press = false;
}

/** Runs `frames` frames on every browser, delivering after each. */
export function runFrames(h: Harness, frames: number): void {
  for (let n = 0; n < frames; n += 1) {
    h.now += FRAME_MS;
    h.beat();
    for (const me of h.browsers) frame(h, me);
    h.pump();
  }
}

/** Moves the clock on by single milliseconds, delivering what is due, with a frame every `FRAME_MS`. */
export function runMs(h: Harness, ms: number): void {
  for (let n = 0; n < ms; n += 1) {
    h.now += 1;
    h.pump();
    if (h.now % FRAME_MS !== 0) continue;
    h.beat();
    for (const me of h.browsers) frame(h, me);
    h.pump();
  }
}

/** Runs frames until every browser with a live session has run `steps` more steps (or stalls). */
export function runSteps(h: Harness, steps: number): void {
  const live = h.browsers.filter(
    (me) => me.coop.session !== null && me.coop.session.view(h.now).ended === null,
  );
  const goal = live.map((me) => me.coop.session!.nextStep + steps);
  for (let n = 0; n < steps * 4 + 100; n += 1) {
    if (live.every((me, i) => me.coop.session!.nextStep >= goal[i]!)) return;
    runFrames(h, 1);
  }
}

/** `who` presses card `index` of its offer. */
export function chooseCard(h: Harness, who: Who, index: number, autoBreather = false): void {
  browserOf(h, who).coop.session?.choose(index, autoBreather);
}

/** `who` pauses (or resumes with `on` false). */
export function pause(h: Harness, who: Who, on = true): void {
  if (on) browserOf(h, who).coop.pause();
  else browserOf(h, who).coop.resume();
  h.pump();
}

/** `who`'s page is hidden, so it runs no frame and holds the shared pause, or is shown again. */
export function hide(h: Harness, who: Who, on = true): void {
  const me = browserOf(h, who);
  me.hidden = on;
  me.coop.setPageHidden(on);
  // As the run screen does when the page is hidden (src/scenes/GameScene.ts).
  if (on && me.coop.session !== null) me.coop.pause();
  h.pump();
}

/** `who` confirms Leave. */
export function leave(h: Harness, who: Who): void {
  browserOf(h, who).coop.leave();
  h.pump();
}

/** `who`'s connection breaks. */
export function dropConnection(h: Harness, who: Who): void {
  browserOf(h, who).drop?.();
  h.pump();
}
