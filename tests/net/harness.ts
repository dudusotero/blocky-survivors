import { createRooms, type Connection, type Rooms } from '../../relay/rooms';
import { createRun, stepRun } from '../../src/core/run';
import type { HeroKind, InputCommand, RunState } from '../../src/core/types';
import { createCoop, type Coop } from '../../src/net/coop';
import { type RunSetup, setupFirstBoss } from '../../src/net/protocol';
import type { MoveInput } from '../../src/net/session';
import type { Connect, SocketHandlers } from '../../src/net/socket';

// Two to four browsers in one test (specs/021-online-coop research.md R15, specs/022-coop-revive-four
// research.md R15): coop services linked through the pure relay room table with in-memory
// connections (no sockets), a manual clock shared by the pages and the relay, and one core per
// browser stepped from its coop's runnable steps. Messages travel through one FIFO queue that `pump`
// empties, so delivery order is the order things were sent.

export const VERSION = 'test';
/** Milliseconds per frame of the manual clock. */
export const FRAME_MS = 16;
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
}

export interface Harness {
  readonly rooms: Rooms;
  /** Every browser; index 0 creates rooms. */
  readonly browsers: readonly Browser[];
  readonly host: Browser;
  readonly guest: Browser;
  /** The manual clock, in milliseconds. */
  now: number;
  /** Delivers every queued message, including those sent while delivering. */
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
   * and joins.
   */
  reload(who: Who): Browser;
}

/** The browser `who` of `h`. */
export function browserOf(h: Harness, who: Who): Browser {
  const index = who === 'host' ? 0 : who === 'guest' ? 1 : who;
  const me = h.browsers[index];
  if (me === undefined) throw new Error(`no browser ${String(who)}`);
  return me;
}

export function createHarness(count = 2): Harness {
  const queue: (() => void)[] = [];
  let next = 0;
  const rooms = createRooms(() => {
    next += 1;
    return next % 24;
  });

  function browser(): Browser {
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
    };
    const connect: Connect = (_address, handlers: SocketHandlers) => {
      let open = true;
      if (me.offline) {
        queue.push(() => {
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
          queue.push(() => {
            if (open) handlers.onMessage(text);
          });
        },
        close() {
          open = false;
        },
      };
      me.conn = conn;
      queue.push(() => {
        rooms.open(conn, harness.now);
        if (open) handlers.onOpen();
      });
      me.drop = () => {
        if (!open) return;
        open = false;
        queue.push(() => rooms.close(conn, harness.now));
        handlers.onClose();
      };
      me.cut = () => {
        if (!open) return;
        open = false;
        me.conn = null;
        handlers.onClose();
      };
      return {
        send(text) {
          if (open) queue.push(() => rooms.receive(conn, text, harness.now));
        },
        close() {
          if (!open) return;
          open = false;
          queue.push(() => rooms.close(conn, harness.now));
        },
      };
    };
    (me as { coop: Coop }).coop = createCoop(
      'ws://test',
      VERSION,
      () => harness.now,
      connect,
      'http://localhost/',
    );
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
      for (let n = 0; n < 100_000 && queue.length > 0; n += 1) queue.shift()!();
    },
    tickRelay(ms) {
      harness.now += ms;
      rooms.beat(harness.now);
      harness.pump();
    },
    beat() {
      if (harness.now - lastBeat < 1000) return;
      lastBeat = harness.now;
      for (const me of browsers) {
        if (me.conn === null || me.frozen) continue;
        rooms.heard(me.conn, harness.now);
      }
      rooms.beat(harness.now);
      harness.pump();
    },
    reload(who) {
      const old = browserOf(harness, who);
      const { code, runSeat } = old.coop.view();
      const fresh = browser();
      browsers[browsers.indexOf(old)] = fresh;
      old.drop?.();
      fresh.coop.joinRoom(code ?? '', runSeat ?? undefined);
      harness.pump();
      return fresh;
    },
  };
  for (let i = 0; i < count; i += 1) browsers.push(browser());
  return harness;
}

/**
 * The host creates a room and every other browser joins it, in order (by `code` if given); returns
 * the room code the last one sees.
 */
export function createAndJoin(h: Harness, code?: string): string | null {
  h.host.coop.createRoom();
  h.pump();
  const created = h.host.coop.view().code;
  for (const me of h.browsers.slice(1)) {
    me.coop.joinRoom(code ?? created ?? '');
    h.pump();
  }
  return h.browsers[h.browsers.length - 1]!.coop.view().code;
}

const DEFAULT_HEROES: readonly HeroKind[] = ['dash', 'orbit', 'brick', 'dash'];

/** Every browser picks its hero and the host starts; every browser creates its core. */
export function startRun(
  h: Harness,
  heroes: readonly HeroKind[] = DEFAULT_HEROES.slice(0, h.browsers.length),
  setup: Partial<RunSetup> = {},
): boolean {
  h.browsers.forEach((me, i) => me.coop.pick(heroes[i]!));
  h.pump();
  const started = h.host.coop.start({
    seed: 1,
    heroes: [...heroes],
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
