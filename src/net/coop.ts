import { hashState } from '../core/hash';
import type { HeroKind, RunState } from '../core/types';
import { chatAllowed } from './chat';
import { createHoldClocks, HOLD_MS, type HoldClocks } from './holdClock';
import {
  CHAT_IDS,
  encode,
  isRoomCode,
  MAX_PLAYERS,
  MAX_SITE_LENGTH,
  parseRelayMessage,
  type ClientMessage,
  type ListedRoom,
  type PeerMessage,
  type RelayMessage,
  type RunSetup,
  type StateData,
  type WaitData,
} from './protocol';
import {
  createRejoinSession,
  createSession,
  GONE_HOLD_MS,
  type LockstepSession,
  type PlayerStatus,
  type SessionView,
} from './session';
import type { Connect, Socket } from './socket';
import { decodeState, encodeState } from './stateCodec';

// The coop service (specs/021-online-coop data-model.md "Coop service", research.md R12;
// specs/022-coop-revive-four data-model.md "Coop service"): the room outlives the scenes (room →
// run → results → Back to room), so it lives here, created once by main.ts. It owns the socket and,
// during a run, the lockstep session; scenes call it and read its view. Every received text is
// parsed by protocol.ts before anything else sees it. No engine.

/** What the friend menu or the character select shows after a room ended or was refused. */
export type CoopNotice =
  | 'notFound'
  | 'full'
  | 'version'
  | 'started'
  | 'ended'
  | 'closed'
  | 'connectionLost'
  | 'couldNotRejoin';

export type CoopConnection = 'connecting' | 'open' | 'rejoining' | 'closed';

/** Keep-alive period of a page in a room (specs/022-coop-revive-four FR-004). */
export const ALIVE_MS = 1000;
/** A page that hears nothing from the relay this long during a run has lost it (research.md R10). */
export const RELAY_SILENCE_MS = 5000;
/**
 * Readings of the clock further apart than this say nothing about the relay: the page itself was
 * quiet, and the relay Worker speaks only when somebody has spoken. A browser reads the clock of a
 * page hidden for about a minute only every half a minute or so (specs/033-open-rooms research.md R10).
 */
const SLOW_TICK_MS = 2000;
/** The first rejoin attempt waits this long after the loss, and so does each next one (R10). */
export const RETRY_MS = 2000;
/**
 * A page that has not rejoined this long gives up (FR-005: the held seat's 60 s), counted from the
 * loss and again from each answer of a page that has the run (specs/033-open-rooms research.md R8a).
 */
export const REJOIN_MS = GONE_HOLD_MS;
/** A rejoined page that gets no run state this long closes and tries again (research.md R8). */
export const STATE_WAIT_MS = 5000;
/** The namer sends the state this many steps after it heard `returned` (research.md R8). */
export const REJOIN_LEAD = 60;
/**
 * A reloaded page refused with `started` asks for its seat again for this long: the relay may still
 * hold its dead connection, up to about 8 s (relay/rooms.ts `SILENCE_MS`, counted once a second).
 */
export const SAVED_SEAT_MS = 8000;

/**
 * A create or join not answered this long, counted again once the connection has opened, has no
 * living relay behind it. Every question for a saved seat counts anew, so `SAVED_SEAT_MS` stays.
 */
export const ANSWER_MS = 10000;

/**
 * Two hidden pages whose holds end within this time of each other do not both drop: the pages read
 * their clocks about once a second and learn of each other a little later (see `mayDrop`).
 */
const DROP_APART_MS = 2000;

/** The menu asks for the open rooms this long after its last question (specs/033-open-rooms FR-001). */
export const LIST_MS = 4000;
/** After the menu's connection failed or closed, the next question waits this long (FR-001). */
export const LIST_RETRY_MS = 10000;
/** A list older than this is taken off the screen (FR-001). */
export const LIST_OLD_MS = 15000;

/** The last rejoin of this page (specs/022-coop-revive-four contracts/debug-api.md `room.rejoin`). */
export interface RejoinInfo {
  readonly step: number;
  readonly hash: number;
  readonly matched: boolean;
}

/** One seat of the room: player 0 is the host; ids 0 to 3 in join order. */
export interface CoopSeat {
  readonly id: number;
  /** "P1" to "P4" (id + 1). */
  readonly tag: string;
  readonly hero: HeroKind | null;
  /** Seated in the room now (on the room screen or in the run). */
  readonly present: boolean;
}

/** The room as the screens show it. */
export interface CoopView {
  readonly code: string | null;
  /** The page address that joins this room (`?room=<code>`), or null outside a room. */
  readonly link: string | null;
  readonly role: 'host' | 'guest' | null;
  /** This browser's player id: 0 for the host and outside a room. */
  readonly local: number;
  /** The four seats by id. */
  readonly players: readonly CoopSeat[];
  /** False once the host has left the room screen (the code admits nobody any more). */
  readonly roomOpen: boolean;
  /**
   * Each player is on the room screen: true when a player joins and when its Back to room arrives,
   * false once a run starts; the host starts only when every present player is (PR #151 review).
   */
  readonly inRoom: readonly boolean[];
  readonly connection: CoopConnection;
  readonly notice: CoopNotice | null;
  /** The last run setup. */
  readonly setup: RunSetup | null;
  /** Counts the runs started in this room; a change tells the scenes to start the new run. */
  readonly runs: number;
  /** The last rejoin of this page, or null. */
  readonly rejoin: RejoinInfo | null;
  /** Whole seconds left to rejoin while `connection` is `rejoining`, else null. */
  readonly rejoinSeconds: number | null;
  /**
   * The page has its seat back and waits for the run state, or a reloaded page that had it asks again
   * (no screen of the room meanwhile).
   */
  readonly awaitingState: boolean;
  /**
   * The local player id while a run is live or the page is rejoining, else null: the seat a reload
   * asks for (specs/031-coop-wait-reconnect research.md R8).
   */
  readonly runSeat: number | null;
  /**
   * Whether the relay knows open rooms (specs/033-open-rooms): null until it has answered; false
   * stays for the page load.
   */
  readonly knowsOpen: boolean | null;
  /** The room is open to everyone now; false outside a room. */
  readonly open: boolean;
  /** The current run is an open room's, fixed at its start; false outside a room. */
  readonly runOpen: boolean;
  /**
   * The open rooms in the relay's order (fullest first, then oldest first), or null: none yet, older
   * than `LIST_OLD_MS`, or `browse` is off.
   */
  readonly rooms: readonly ListedRoom[] | null;
  /** A create or join is on its way. */
  readonly busy: boolean;
  /** That join is for the seat this page had before a reload, up to 8 s; the menu says so. */
  readonly retakingSeat: boolean;
}

export interface Coop {
  view(): CoopView;
  /** The lockstep session of the current run, or null outside a run. */
  readonly session: LockstepSession | null;
  /** The session's view at the coop's clock, or null outside a run. */
  sessionView(): SessionView | null;
  /**
   * Each player of the current run (or, outside a run, each present seat) with its status, for the
   * screens and test mode (specs/022-coop-revive-four contracts/debug-api.md `room.players`).
   */
  roster(): readonly { id: number; tag: string; hero: HeroKind | null; status: PlayerStatus }[];
  /**
   * The ids a start now would put in the run, in order (specs/033-open-rooms FR-005): every present
   * player of a private room; of an open room those who have picked and are on the room screen.
   */
  starters(): readonly number[];
  /**
   * Whether the host may start now: at least two starters, the host among them, every one picked and
   * on the room screen.
   */
  canStart(): boolean;
  /**
   * The menu's list is on screen (specs/033-open-rooms research.md R5): asks the relay for the open
   * rooms at once and then every `LIST_MS`, while the page is visible, outside a room, with no create
   * or join on its way and unless the relay does not know open rooms. Off forgets the list.
   */
  browse(on: boolean): void;
  createRoom(): void;
  /**
   * Joins the room `code`; an invalid code gives the notice `notFound` at once. `seat` is the seat a
   * reloaded page had in its run (specs/031-coop-wait-reconnect research.md R8); such a join asks
   * again for `SAVED_SEAT_MS` before `started` becomes the notice.
   */
  joinRoom(code: string, seat?: number): void;
  /**
   * The switch "Open to everyone" (specs/033-open-rooms FR-002): host only, with a relay that knows
   * open rooms and no run live; otherwise nothing happens.
   */
  setOpen(on: boolean): void;
  pick(hero: HeroKind): void;
  /**
   * Host only, once `canStart`: sends `begin` and the setup (the `starters` added as `present`) and
   * starts the run. The heroes of `setup` go up to the last starter's seat.
   */
  start(setup: Omit<RunSetup, 'present'>): boolean;
  /**
   * Before each step of a run in a room, with the run state before that step: at a rejoin step this
   * browser names, the state goes to the rejoining page (research.md R8 step 4). The state is kept
   * to answer a return while the run waits for the last player standing, also when no frame runs
   * (specs/031-coop-wait-reconnect research.md R4, R6).
   */
  beforeStep(state: RunState): void;
  /** The run state a rejoin got, handed over once to the scene that starts the run from it. */
  takeRejoinState(): RunState | null;
  /** Test mode: closes the socket as a network drop would (no `leave`), so the page rejoins. */
  dropConnection(): void;
  /** The local run ended (results or Out of sync): tells the relay, so the room is back in its lobby. */
  endRun(): void;
  /** Back to the room screen after a run. */
  back(): void;
  /** Leaves the room (in a run, the give-up command goes out first) and closes the socket. */
  leave(): void;
  /** Sends a message of the session (cmds, hash, pause, resume) to the other players. */
  send(message: PeerMessage | null): void;
  /** Holds the shared pause and tells the others. */
  pause(): void;
  /** Releases the local pause and tells the others. */
  resume(): void;
  /**
   * The page's clock, about four times a second from main.ts: the keep-alive once a second, the
   * relay silence check, rejoin attempts, the rejoin deadline and the state wait (research.md R10),
   * and the menu's questions for the open rooms.
   */
  tick(): void;
  /**
   * The page was hidden or shown again: a run that starts while the page is hidden holds the
   * shared pause at once, since the hidden page runs no frame to send its commands (FR-005), and so
   * does a run that comes back to a hidden page. In an open room's run a hidden page makes no attempt
   * to take its seat back, and one at once when it is shown again, however late: the relay decides
   * whether the seat is still held (specs/033-open-rooms FR-007).
   */
  setPageHidden(hidden: boolean): void;
  /**
   * The countdowns of the current run (specs/033-open-rooms FR-006): the whole seconds left of each
   * player's hold, or null when there is none to show, as always in a private room; and whether a
   * player has used up their 30 s and the run has not moved on since. Read for the local player just
   * before a pause, `usedUp` tells one that will end at once from one that has its time; false in a
   * private room.
   */
  hold(): { seconds(player: number): number | null; usedUp(player: number): boolean };
  /**
   * The run screen ends the local player's hold here (null: nobody does): called while it has lasted
   * 30 s and the page is visible, at every reading of the clock, so that a further choice goes at
   * once. The service cannot do it itself, since only the screen knows the highlighted card. Such a
   * reading also follows each message and happens inside `beforeStep`, in the middle of the game
   * scene's step loop, and while that scene is paused under Options: the listener must be safe to
   * repeat and never throw.
   */
  setHoldListener(listener: (() => void) | null): void;
  clearNotice(): void;
  /**
   * Sends preset chat message `msg` to the room (specs/027-coop-quick-chat research.md R2): false,
   * sending nothing, outside a room, unless the connection is open, while rejoining or within 1 s of
   * the last accepted send; else the chat listener also gets it as from the local player.
   */
  sendChat(msg: number): boolean;
  /**
   * The screen showing the room screen or a co-op run hears chat here (null: chat is dropped). Chat
   * never reaches the lockstep session (research.md R1).
   */
  setChatListener(listener: ChatListener | null): void;
}

/** Hears a chat message: the sender's player id and the preset id. */
export type ChatListener = (player: number, msg: number) => void;

/** A player's tag: "P1" to "P4". */
export function playerTag(id: number): string {
  return `P${id + 1}`;
}

function emptySeats(): CoopSeat[] {
  return Array.from({ length: MAX_PLAYERS }, (_, id) => ({
    id,
    tag: playerTag(id),
    hero: null,
    present: false,
  }));
}

/**
 * A setup for a page that rejoined after a reload: the run comes from the state, not the setup.
 * `present` came with the run when a seat was empty at Start; without it every player started.
 */
function setupFromState(state: RunState, present?: readonly number[]): RunSetup {
  return {
    seed: state.seed,
    heroes: state.players.map((player) => player.hero),
    build: [],
    invulnerable: state.invulnerable,
    down: [],
    present: present ?? state.players.map((player) => player.id),
  };
}

/** A relay notice or peer message that reached a page waiting for its run state, in order. */
type Held =
  | { readonly kind: 'peer'; readonly from: number; readonly data: PeerMessage }
  | { readonly kind: 'notice'; readonly message: RelayMessage };

/**
 * A coop service for the relay at `address`, sending the game `version`; `clock` gives
 * milliseconds, `connect` opens the socket, `pageBase` is the page address without its query
 * (for the room link); `site` is the host of the page's address: the relay lists a room only to pages
 * of the same site (specs/033-open-rooms).
 */
export function createCoop(
  address: string,
  version: string,
  clock: () => number,
  connect: Connect,
  pageBase = '',
  site = '',
): Coop {
  /** Cut on every page alike, so a longer address is no `bad` message. */
  const ownSite = site.slice(0, MAX_SITE_LENGTH);
  let socket: Socket | null = null;
  /** The socket's own state; the view shows `rejoining` over it while a rejoin is on. */
  let connection: Exclude<CoopConnection, 'rejoining'> = 'closed';
  const queue: string[] = [];
  let code: string | null = null;
  let role: 'host' | 'guest' | null = null;
  let local = 0;
  /** A create or join is on its way to the relay (cleared by created, joined, error or a lost socket). */
  let pending = false;
  /** The answer to it is due by this time (`ANSWER_MS`); Infinity between two questions for a saved seat. */
  let answerDue = Infinity;
  /** The join on its way names a saved seat: until when it asks again after `started`, and when next. */
  let savedJoin: { code: string; seat: number; until: number; next: number | null } | null = null;
  let players: CoopSeat[] = emptySeats();
  let roomOpen = false;
  let inRoom: boolean[] = Array.from({ length: MAX_PLAYERS }, () => false);
  let pageHidden = false;
  let notice: CoopNotice | null = null;
  let setup: RunSetup | null = null;
  let runs = 0;
  let session: LockstepSession | null = null;
  let lastAlive = -Infinity;
  /** A run of this room is on here (from its start until `endRun` or `back`). */
  let runLive = false;
  /** Last frame from the relay, in ms (research.md R10). */
  let lastFromRelay = 0;
  /** The last reading of the clock (`tick`). */
  let lastTick = -Infinity;
  /** The page lost the relay during a run and is getting its seat back. */
  let rejoining = false;
  let rejoinDeadline: number | null = null;
  let nextAttempt: number | null = null;
  /** The relay gave the seat back; the run state is due by this time. */
  let stateDue: number | null = null;
  /** What arrived while waiting for the run state, replayed into the new session in order. */
  let held: Held[] = [];
  let rejoin: RejoinInfo | null = null;
  let rejoinState: RunState | null = null;
  /** Namer side: the rejoin step of each returned player this browser still sends the state to. */
  const stateSteps = new Map<number, number>();
  /**
   * The `returned` notices for each player that arrived on the current socket, sent with each run so
   * the relay passes only the run of the latest one (specs/036-quick-returns-three data-model.md).
   */
  let returnsHeard: number[] = [];
  /** The run state before the session's next step; the scene changes this same object step by step. */
  let lastState: RunState | null = null;
  /** Who hears chat now, or null (specs/027-coop-quick-chat research.md R1). */
  let chatListener: ChatListener | null = null;
  /** How long each player has held the run, or null outside an open room's run (033 data-model.md). */
  let clocks: HoldClocks | null = null;
  let holdListener: (() => void) | null = null;
  /** The other connected players whose page has the run: not one who still waits for it (FR-007). */
  const withRun = new Set<number>();
  /** The time of this page's last accepted chat send (research.md R2). */
  let lastChatAt: number | null = null;
  let knowsOpen: boolean | null = null;
  let open = false;
  let runOpen = false;
  let browsing = false;
  /** The menu's next question is due at this time. */
  let nextAsk = -Infinity;
  /** Questions not answered yet on this connection; the relay answers in order. */
  let unanswered = 0;
  let listed: readonly ListedRoom[] | null = null;
  let listedAt = 0;

  function seat(id: number, change: Partial<CoopSeat>): void {
    const current = players[id];
    if (current === undefined) return;
    const next = [...players];
    next[id] = { ...current, ...change };
    players = next;
  }

  /** The relay's `created` or `joined` says whether it knows open rooms, and the room's switch. */
  function learnOpen(value: boolean | undefined): void {
    knowsOpen = knowsOpen !== false && value !== undefined;
    open = value ?? false;
  }

  function setInRoom(id: number, value: boolean): void {
    if (inRoom[id] === value) return;
    inRoom = [...inRoom];
    inRoom[id] = value;
  }

  function stopRejoin(): void {
    rejoining = false;
    rejoinDeadline = null;
    nextAttempt = null;
    stateDue = null;
    held = [];
  }

  function resetRoom(): void {
    code = null;
    role = null;
    local = 0;
    pending = false;
    savedJoin = null;
    players = emptySeats();
    roomOpen = false;
    inRoom = inRoom.map(() => false);
    setup = null;
    session = null;
    runLive = false;
    open = false;
    runOpen = false;
    stateSteps.clear();
    lastState = null;
    clocks = null;
    withRun.clear();
    // A new room starts with no chat sent (specs/027-coop-quick-chat, PR #196 review).
    lastChatAt = null;
    stopRejoin();
  }

  function closeSocket(): void {
    socket?.close();
    socket = null;
    connection = 'closed';
    queue.length = 0;
    unanswered = 0;
  }

  /**
   * The connection is lost for good: the run (if any) ends as Connection lost and the room is
   * forgotten, so the player can create or join a new room from the select (PR #151 review).
   */
  function lose(reason: CoopNotice = 'connectionLost'): void {
    session?.end('connectionLost');
    notice = reason;
    closeSocket();
    resetRoom();
  }

  /**
   * The relay is lost during a run (socket closed, or silent for 5 s): the socket closes and the page
   * tries to take its seat back, the first time 2 s from now (research.md R10). A page that rejoined
   * and waits for its state counts the same.
   */
  function startRejoin(now: number): void {
    closeSocket();
    pending = false;
    rejoining = true;
    rejoinDeadline ??= now + REJOIN_MS;
    nextAttempt = now + RETRY_MS;
    stateDue = null;
    held = [];
    clocks = null;
    // The players this page still had to answer ask again, and another page answers them.
    stateSteps.clear();
  }

  /** The socket closed on its own. */
  function onSocketClosed(): void {
    socket = null;
    connection = 'closed';
    queue.length = 0;
    unanswered = 0;
    nextAsk = clock() + LIST_RETRY_MS;
    if (rejoining || runLive) startRejoin(clock());
    // On the menu with no create or join on its way it shows nothing (specs/033-open-rooms FR-001).
    else if (role !== null || pending) lose();
  }

  function openSocket(): void {
    connection = 'connecting';
    returnsHeard = [];
    lastFromRelay = clock();
    socket = connect(address, {
      onOpen() {
        connection = 'open';
        lastFromRelay = clock();
        if (pending) answerDue = clock() + ANSWER_MS;
        for (const queued of queue.splice(0)) socket?.send(queued);
      },
      onMessage(text) {
        const message = parseRelayMessage(text);
        // A `returned` notice counts here, on arrival, and not again when a held one is replayed.
        if (message?.kind === 'returned') {
          returnsHeard[message.player] = (returnsHeard[message.player] ?? 0) + 1;
        }
        receive(message ?? text);
        // Also here, since browsers slow the timers of a hidden page (033 FR-007).
        readHolds();
      },
      onClose: onSocketClosed,
    });
  }

  /** The run for returned `player`, with the count the relay checks. */
  function sendState(player: number, data: StateData): void {
    sendClient({ kind: 'state', to: player, data, seen: returnsHeard[player] ?? 0 });
  }

  function sendClient(message: ClientMessage): void {
    const text = encode(message);
    if (connection === 'open') {
      socket?.send(text);
      return;
    }
    // Between rejoin attempts nothing is sent: the run waits for the seat.
    if (rejoining && socket === null) return;
    queue.push(text);
    if (socket === null) openSocket();
  }

  /** A create or join goes out now. */
  function expectAnswer(): void {
    pending = true;
    answerDue = clock() + ANSWER_MS;
  }

  function sendJoin(roomCode: string, seat?: number): void {
    expectAnswer();
    sendClient({
      kind: 'join',
      code: roomCode,
      version,
      site: ownSite,
      ...(seat === undefined ? {} : { seat }),
    });
  }

  /** The menu's question for the open rooms, when it is due (see `browse`). */
  function askForRooms(): void {
    if (!browsing || pageHidden || role !== null || pending || rejoining) return;
    // A connection still opening already carries the question.
    if (knowsOpen === false || connection === 'connecting') return;
    const now = clock();
    if (now < nextAsk) return;
    nextAsk = now + LIST_MS;
    unanswered += 1;
    sendClient({ kind: 'list', version, site: ownSite });
  }

  function sendPeer(message: PeerMessage | null): void {
    // While rejoining, the old run's messages stay here: the new session sends from its own step.
    if (message !== null && role !== null && !rejoining) sendClient({ kind: 'fwd', data: message });
  }

  /** Leaves the room: the run (if any) is left, the relay hears `leave`, the room is forgotten. */
  function leaveRoom(): void {
    if (connection !== 'closed') {
      sendPeer(session?.leave() ?? null);
      if (role !== null) sendClient({ kind: 'leave' });
    }
    closeSocket();
    resetRoom();
  }

  /** The clocks of a run of `count` players begin, on a page that has just got the run. */
  function startClocks(count: number, others: readonly number[]): void {
    clocks = runOpen ? createHoldClocks(count) : null;
    withRun.clear();
    for (const id of others) if (id !== local) withRun.add(id);
  }

  /** A message of the run came from `id`, so their page has the run; if it is back, so is its clock. */
  function hasRun(id: number): void {
    if (withRun.has(id) || players[id]?.present !== true) return;
    withRun.add(id);
    clocks?.restart(id);
  }

  /**
   * Who holds the run now, by id (033 data-model.md `holding`): a connected player with a pause or a
   * choice to make, while another player of the run is connected too.
   */
  function holding(): boolean[] {
    if (session === null || setup === null) return [];
    const { pausedBy, chosen } = session.view(clock());
    const here = setup.present.filter((id) => players[id]?.present === true);
    return setup.heroes.map((_, id) => {
      if (!here.includes(id) || here.length < 2) return false;
      if (pausedBy.includes(id)) return true;
      const offered = (lastState?.players[id]?.offer ?? null) !== null;
      return offered && (id === local ? !chosen : withRun.has(id));
    });
  }

  /**
   * Whether this hidden page may drop: only while another page has the run, or nobody could bring it
   * back. Holds that began at one tick (a boss chest gives everybody a choice) end together, so a
   * player with a lower id who holds a pause and is about to drop does not count: else two hidden
   * pages drop at once, each relying on the other.
   */
  function mayDrop(pausedBy: readonly number[]): boolean {
    return [...withRun].some(
      (id) => id > local || !pausedBy.includes(id) || clocks!.elapsed(id) < HOLD_MS - DROP_APART_MS,
    );
  }

  /** Reads the clocks of an open room's run; a hold of this page that is over ends (FR-006, FR-007). */
  function readHolds(): void {
    if (clocks === null || session === null || !runLive || rejoining) return;
    // A page that was hidden when the run began has run no step, so it has no state yet.
    const { ended, pausedBy } = session.view(clock());
    if (ended !== null || lastState?.phase === 'over') return;
    const holds = holding();
    clocks.advance(clock(), lastState?.tick ?? 0, holds, pausedBy);
    if (holds[local] !== true || !clocks.expired(local)) return;
    if (!pageHidden) holdListener?.();
    else if (mayDrop(pausedBy)) startRejoin(clock());
  }

  /**
   * The run starts on this browser: one session player per hero of the setup (ids are seats); a seat
   * of the run the setup does not list was empty at Start and counts as a player who left at once
   * (its give-up from the first step), the same on every browser (PR #155 review).
   */
  function beginRun(next: RunSetup): void {
    setup = next;
    session = createSession(local, next.heroes.length, clock());
    for (let id = 0; id < next.heroes.length; id += 1) {
      if (!next.present.includes(id)) session.playerLeft(id);
    }
    inRoom = inRoom.map(() => false);
    runs += 1;
    runLive = true;
    runOpen = open;
    startClocks(next.heroes.length, next.present);
    stateSteps.clear();
    lastState = null;
    if (pageHidden) session.pause().forEach(sendPeer);
  }

  function receivePeer(from: number, data: PeerMessage): void {
    switch (data.kind) {
      case 'pick':
        seat(from, { hero: data.hero });
        return;
      case 'start':
        if (role !== 'guest' || from !== 0) return lose();
        // The relay seated this join just before the host's begin: the run has no seat for this
        // browser, so it leaves (freeing the seat for the host's next run) instead of waiting forever.
        if (!data.setup.present.includes(local)) {
          leaveRoom();
          notice = 'started';
          return;
        }
        beginRun(data.setup);
        return;
      case 'back':
        setInRoom(from, true);
        return;
      case 'rejoinAt':
        hasRun(from);
        if (data.player !== local) session?.playerBack(data.player, data.step);
        return;
      case 'chat':
        // View only: never passed to the session (specs/027-coop-quick-chat research.md R1).
        chatListener?.(from, data.msg);
        return;
      default:
        // A player left out at Start may still send the last commands of the run before: they are no
        // part of this one (specs/033-open-rooms research.md R6).
        if (setup?.present.includes(from) !== true) return;
        hasRun(from);
        if (session !== null && !session.receive(from, data, clock())) lose();
    }
  }

  /** Player `id` is no longer in the room: gone, left (Leave, a held seat expired) or the host's close. */
  function playerOut(id: number, gone: boolean): void {
    // Without the host the code admits nobody and no next run can start (FR-002).
    if (id === 0) roomOpen = false;
    seat(id, { present: false, hero: session === null ? null : (players[id]?.hero ?? null) });
    setInRoom(id, false);
    stateSteps.delete(id);
    withRun.delete(id);
    if (gone) session?.playerGone(id, clock());
    else session?.playerLeft(id);
  }

  /** The run before the session's next step, for a returned player; says who started when a seat was empty. */
  function runData(step: number, state: RunState): StateData {
    const data = { step, hash: hashState(state), state: encodeState(state) };
    if (setup === null || setup.present.length === setup.heroes.length) return data;
    return { ...data, present: setup.present };
  }

  /**
   * While the run waits for the last player standing, every returned player this page names gets the
   * run at the stopped step (specs/031-coop-wait-reconnect research.md R4). All of them are named
   * before the run is taken, so it holds none of the commands they play again.
   */
  function answerWait(): void {
    if (session === null || lastState === null || rejoining || stateSteps.size === 0) return;
    if (session.view(clock()).waitingForGone === null) return;
    const step = session.nextStep;
    const returned = [...stateSteps.keys()].sort((a, b) => a - b);
    stateSteps.clear();
    for (const player of returned) {
      session.playerBack(player, step);
      sendPeer({ kind: 'rejoinAt', player, step });
    }
    const data: StateData = { ...runData(step, lastState), wait: session.waitData(clock()) };
    for (const player of returned) sendState(player, data);
  }

  /**
   * Player `id` took its held seat back: the namer (the one the relay names, else the lowest present
   * id but the returning one, the same on every browser since relay notices arrive in the same order)
   * names the step it plays
   * from, before its next batch, and sends the state on reaching it (research.md R8 steps 3, 4).
   * During a wait for the last player standing it is answered at once instead (`answerWait`).
   */
  function playerReturned(id: number, named?: number): void {
    seat(id, { present: true });
    withRun.delete(id);
    // The host is back in its held seat: the room still exists, so Back to room stays offered.
    if (id === 0) roomOpen = true;
    if (session === null || !runLive) return;
    const namer = named ?? players.find((p) => p.present && p.id !== id)?.id;
    if (namer !== local) return;
    const step = session.nextStep + REJOIN_LEAD;
    stateSteps.set(id, step);
    answerWait();
    if (!stateSteps.has(id)) return;
    session.playerBack(id, step);
    sendPeer({ kind: 'rejoinAt', player: id, step });
  }

  /** Whether the `wait` sent with a run of `count` players names only players of that run. */
  function waitFits(wait: WaitData, count: number): boolean {
    const named = [...wait.pauses, ...wait.gone].map(({ player }) => player);
    return wait.cmds.length === count && [...named, ...wait.left].every((id) => id < count);
  }

  /** The run state arrived for this rejoining page (research.md R8 step 5). */
  function stateArrived(data: StateData): void {
    if (stateDue === null) return lose();
    const decoded = decodeState(data.state, setup?.heroes.length);
    const matched =
      decoded !== null &&
      hashState(decoded) === data.hash &&
      (data.wait === undefined || waitFits(data.wait, decoded.players.length)) &&
      (data.present ?? []).every((id) => id < decoded.players.length);
    rejoin = { step: data.step, hash: data.hash, matched };
    if (!matched || decoded === null) {
      // "Could not rejoin.": the seat closes, the others play on without this player.
      sendClient({ kind: 'leave' });
      lose('couldNotRejoin');
      return;
    }
    const present = players.filter((p) => p.present).map((p) => p.id);
    const replay = held;
    stopRejoin();
    // A reloaded page (no setup) knows no picks: take the heroes from the state, so Back to room
    // shows them and the host can start the next run (nobody sends `pick` again after a run).
    if (setup === null) {
      players = players.map((p) => ({
        ...p,
        hero: decoded.players.find((q) => q.id === p.id)?.hero ?? null,
      }));
    }
    setup = setup ?? setupFromState(decoded, data.present);
    session = createRejoinSession(
      local,
      decoded.players.length,
      data.step,
      present,
      clock(),
      decoded.tick,
      data.wait,
    );
    // A seat empty at Start has left for every other page too, never gone (033 research.md R6).
    for (const { id } of decoded.players) {
      if (!setup.present.includes(id)) session.playerLeft(id);
    }
    rejoinState = decoded;
    lastState = decoded;
    startClocks(decoded.players.length, []);
    runLive = true;
    inRoom = inRoom.map(() => false);
    runs += 1;
    for (const entry of replay) {
      if (entry.kind === 'peer') receivePeer(entry.from, entry.data);
      else receive(entry.message);
    }
    // As a run that starts on a hidden page: it runs no frame, so the others must not wait for its
    // commands without a pause to show (033 research.md R8).
    if (pageHidden) session?.pause().forEach(sendPeer);
  }

  function receive(input: string | RelayMessage): void {
    const message = typeof input === 'string' ? parseRelayMessage(input) : input;
    if (message === null) return lose();
    lastFromRelay = clock();
    // A page waiting for its state keeps what the others send, in order, for its new session.
    if (stateDue !== null) {
      // Chat is never held or replayed: no screen of the room shows meanwhile (027 research.md R1).
      if (message.kind === 'fwd' && message.data.kind === 'chat') return;
      if (message.kind === 'fwd' && message.data.kind !== 'pick' && message.data.kind !== 'back') {
        // A page that has the run answers this one's return, so the run is still there: while a pause
        // holds it, the step named is not reached, for as long as the pause lasts (033 research.md R8a).
        if (message.data.kind === 'rejoinAt' && message.data.player === local) {
          rejoinDeadline = clock() + REJOIN_MS;
        }
        held.push({ kind: 'peer', from: message.from, data: message.data });
        return;
      }
      if (message.kind === 'gone' || message.kind === 'left' || message.kind === 'returned') {
        // The seats wait for the replay too: the new session starts with whoever was there before
        // these notices, so it takes the last commands of a player lost meanwhile, and the replay
        // picks the same namer as every other page (031 research.md R4).
        held.push({ kind: 'notice', message });
        return;
      }
    }
    switch (message.kind) {
      case 'created':
        pending = false;
        learnOpen(message.open);
        code = message.code;
        role = 'host';
        local = 0;
        roomOpen = true;
        seat(0, { present: true });
        return;
      case 'joined':
        if (!pending) return lose();
        pending = false;
        savedJoin = null;
        learnOpen(message.open);
        if (message.rejoin === true) {
          // During a run `open` says whether the run began open.
          runOpen = open;
          // The seat is back: the run state comes from the namer within 5 s (research.md R8).
          code = message.code;
          role ??= message.player === 0 ? 'host' : 'guest';
          local = message.player;
          players = players.map((p) => ({ ...p, present: message.present.includes(p.id) }));
          roomOpen = message.present.includes(0);
          rejoining = true;
          rejoinDeadline ??= clock() + REJOIN_MS;
          nextAttempt = null;
          stateDue = clock() + STATE_WAIT_MS;
          held = [];
          return;
        }
        code = message.code;
        role = 'guest';
        local = message.player;
        roomOpen = true;
        for (const id of message.present) {
          seat(id, { present: true });
          setInRoom(id, true);
        }
        return;
      case 'arrived': {
        seat(message.player, { present: true, hero: null });
        setInRoom(message.player, true);
        const hero = players[local]?.hero ?? null;
        if (hero !== null) sendPeer({ kind: 'pick', hero });
        return;
      }
      case 'rooms':
        unanswered -= 1;
        knowsOpen = true;
        if (!browsing) return;
        listed = message.list;
        listedAt = clock();
        return;
      case 'open':
        open = message.open;
        return;
      case 'returned':
        playerReturned(message.player, message.namer);
        return;
      case 'gone':
        playerOut(message.player, true);
        return;
      case 'left':
        playerOut(message.player, false);
        return;
      case 'closed':
        roomOpen = false;
        playerOut(0, false);
        if (session === null) notice = 'closed';
        return;
      case 'alive': {
        // A Worker relay cannot ping, so the page answers its beat: a hidden tab's slowed timers
        // would leave it silent for 5 s (specs/023-relay-online research.md R6). Only in a room (or
        // taking a seat back) on an open socket: a page left on the friend menu after a refused join
        // stays quiet, so it sends the Worker no billed frame a second.
        const now = clock();
        if (connection === 'open' && (role !== null || rejoining) && now - lastAlive >= ALIVE_MS) {
          lastAlive = now;
          sendClient({ kind: 'alive' });
        }
        return;
      }
      case 'state':
        stateArrived(message.data);
        return;
      case 'error':
        if (message.reason === 'bad' && unanswered > 0) {
          // A relay from before open rooms: no more questions in this page load, and a create or join
          // sent after the question goes on (contracts/relay-protocol.md "Old and new together").
          unanswered -= 1;
          knowsOpen = false;
          listed = null;
          return;
        }
        if (message.reason === 'tooLarge' || message.reason === 'bad') return lose();
        if (message.reason === 'started' && savedJoin !== null && clock() < savedJoin.until) {
          // The relay may still hold the connection this page had before its reload (PR #232 review):
          // the join stays on its way, the last try exactly when that time is over.
          savedJoin.next = Math.min(clock() + RETRY_MS, savedJoin.until);
          answerDue = Infinity;
          return;
        }
        pending = false;
        savedJoin = null;
        if (rejoining) {
          // The relay may still hold this page's old connection (up to 5 s of silence, for example
          // after a switch of network): the next try may find the seat held
          // (specs/031-coop-wait-reconnect research.md R7).
          if (message.reason === 'started') return startRejoin(clock());
          // No seat to take back: the run ended, or the seat is no longer held.
          lose(message.reason === 'ended' ? 'ended' : 'connectionLost');
          return;
        }
        notice = message.reason;
        return;
      case 'fwd':
        receivePeer(message.from, message.data);
        return;
    }
  }

  /** The player has picked and is on the room screen. */
  function isReady({ id, hero }: CoopSeat): boolean {
    return hero !== null && (id === local || inRoom[id] === true);
  }

  function starters(): number[] {
    return players.filter((p) => p.present && (!open || isReady(p))).map((p) => p.id);
  }

  function canStart(): boolean {
    const ids = starters();
    return (
      role === 'host' &&
      connection === 'open' &&
      !rejoining &&
      ids.length >= 2 &&
      ids.includes(local) &&
      ids.every((id) => isReady(players[id]!))
    );
  }

  /** Asks the relay for this page's held seat on a new connection. */
  function askForSeat(roomCode: string): void {
    nextAttempt = null;
    expectAnswer();
    queue.push(encode({ kind: 'join', code: roomCode, version, seat: local, site: ownSite }));
    openSocket();
  }

  function tick(): void {
    askForRooms();
    const now = clock();
    if (now - lastTick > SLOW_TICK_MS) lastFromRelay = now;
    lastTick = now;
    if (savedJoin !== null && savedJoin.next !== null && now >= savedJoin.next) {
      savedJoin.next = null;
      sendJoin(savedJoin.code, savedJoin.seat);
    }
    if (pending && !rejoining && now >= answerDue) {
      nextAsk = now + LIST_RETRY_MS;
      lose();
      return;
    }
    if (role === null && !rejoining) return;
    if (rejoining) {
      // In an open room's run a hidden page does not come back until it is shown (033 FR-007). The
      // relay may hold its seat longer than its own 60 s, so it gives up neither while hidden nor
      // during the attempt it makes when shown (033 research.md R8).
      const away = runOpen && pageHidden;
      const asking = runOpen && socket !== null;
      if (!away && !asking && rejoinDeadline !== null && now >= rejoinDeadline) {
        lose();
        return;
      }
      if (stateDue !== null && now >= stateDue) {
        // The namer never sent the state (it went away, or a pause holds the run): close and try
        // again (research.md R8).
        startRejoin(now);
        return;
      }
      if (pending && now >= answerDue) {
        startRejoin(now);
        return;
      }
      if (!away && socket === null && nextAttempt !== null && now >= nextAttempt && code !== null) {
        askForSeat(code);
      }
    } else if (runLive && connection === 'open' && now - lastFromRelay >= RELAY_SILENCE_MS) {
      startRejoin(now);
      return;
    }
    readHolds();
    if (connection !== 'open' || now - lastAlive < ALIVE_MS) return;
    lastAlive = now;
    sendClient({ kind: 'alive' });
  }

  return {
    view() {
      const now = clock();
      return {
        code,
        link: code === null ? null : `${pageBase}?room=${code}`,
        role,
        local,
        players,
        roomOpen,
        inRoom,
        connection: rejoining ? 'rejoining' : connection,
        notice,
        setup,
        runs,
        rejoin,
        rejoinSeconds:
          rejoining && rejoinDeadline !== null
            ? Math.max(0, Math.ceil((rejoinDeadline - now) / 1000))
            : null,
        awaitingState: stateDue !== null || (rejoining && !runLive),
        runSeat: runLive || rejoining ? local : null,
        knowsOpen,
        open,
        runOpen,
        rooms: listed !== null && now - listedAt <= LIST_OLD_MS ? listed : null,
        busy: pending,
        retakingSeat: savedJoin !== null,
      };
    },
    get session() {
      return session;
    },
    sessionView() {
      return session?.view(clock()) ?? null;
    },
    roster() {
      if (session !== null && setup !== null) {
        const status = session.view(clock()).status;
        return setup.heroes.map((hero, id) => ({
          id,
          tag: playerTag(id),
          hero,
          status: status[id] ?? 'here',
        }));
      }
      return players
        .filter((p) => p.present)
        .map(({ id, tag, hero }) => ({ id, tag, hero, status: 'here' as const }));
    },
    starters,
    canStart,
    browse(on) {
      if (browsing === on) return;
      browsing = on;
      listed = null;
      if (!on) return;
      nextAsk = -Infinity;
      askForRooms();
    },
    createRoom() {
      if (role !== null || pending || rejoining) return;
      notice = null;
      expectAnswer();
      sendClient({ kind: 'create', version, site: ownSite });
    },
    joinRoom(roomCode, seat) {
      if (role !== null || pending || rejoining) return;
      if (!isRoomCode(roomCode)) {
        notice = 'notFound';
        return;
      }
      notice = null;
      savedJoin =
        seat === undefined
          ? null
          : { code: roomCode, seat, until: clock() + SAVED_SEAT_MS, next: null };
      sendJoin(roomCode, seat);
    },
    setOpen(on) {
      if (role !== 'host' || knowsOpen !== true || runLive) return;
      if (connection !== 'open' || rejoining || open === on) return;
      open = on;
      sendClient({ kind: 'open', open: on });
    },
    pick(hero) {
      if (role === null) return;
      seat(local, { hero });
      sendPeer({ kind: 'pick', hero });
    },
    start(next) {
      // In a private room never while a player is still in the last run (or on its results): starting
      // would replace a live run on their side (PR #151 review). In an open room that player is left
      // out instead (specs/033-open-rooms FR-005).
      if (!canStart()) return false;
      const present = starters().filter((id) => id < next.heroes.length);
      const full: RunSetup = { ...next, present };
      // In an open room somebody left out may still be ending the run before: the relay is told who
      // can end this one. In a private room everybody is in the run.
      sendClient({ kind: 'begin', ...(open ? { present } : {}) });
      sendPeer({ kind: 'start', setup: full });
      beginRun(full);
      return true;
    },
    beforeStep(state) {
      if (session === null) return;
      lastState = state;
      readHolds();
      answerWait();
      for (const [player, step] of [...stateSteps]) {
        if (session.nextStep < step) continue;
        stateSteps.delete(player);
        if (session.nextStep > step) continue;
        sendState(player, runData(step, state));
      }
    },
    takeRejoinState() {
      const state = rejoinState;
      rejoinState = null;
      return state;
    },
    dropConnection() {
      if (socket === null || role === null) return;
      if (runLive || rejoining) startRejoin(clock());
      else lose();
    },
    endRun() {
      runLive = false;
      clocks = null;
      if (role !== null && connection !== 'closed') {
        // The last unsent commands go before `over` (specs/023-relay-online research.md R7).
        sendPeer(session?.flush() ?? null);
        sendClient({ kind: 'over' });
      }
    },
    back() {
      if (role === null) return;
      session = null;
      runLive = false;
      lastState = null;
      // Seats emptied during the run are free again on the room screen.
      players = players.map((p) => (p.present ? p : { ...p, hero: null }));
      sendPeer({ kind: 'back' });
    },
    leave() {
      // A page still rejoining has no seat to leave on the relay.
      if (rejoining && socket === null) {
        closeSocket();
        resetRoom();
        return;
      }
      leaveRoom();
    },
    send: sendPeer,
    pause() {
      session?.pause().forEach(sendPeer);
    },
    resume() {
      sendPeer(session?.resume(clock()) ?? null);
    },
    tick,
    setPageHidden(hidden) {
      pageHidden = hidden;
      askForRooms();
      if (!hidden && rejoining && runOpen && socket === null && code !== null) askForSeat(code);
    },
    hold() {
      return {
        seconds: (player) => clocks?.secondsLeft(player) ?? null,
        usedUp: (player) => clocks?.expired(player) ?? false,
      };
    },
    setHoldListener(listener) {
      holdListener = listener;
    },
    clearNotice() {
      notice = null;
    },
    sendChat(msg) {
      if (role === null || connection !== 'open' || rejoining) return false;
      if (!Number.isInteger(msg) || msg < 0 || msg >= CHAT_IDS) return false;
      const now = clock();
      if (!chatAllowed(lastChatAt, now)) return false;
      lastChatAt = now;
      sendPeer({ kind: 'chat', msg });
      chatListener?.(local, msg);
      return true;
    },
    setChatListener(listener) {
      chatListener = listener;
    },
  };
}
