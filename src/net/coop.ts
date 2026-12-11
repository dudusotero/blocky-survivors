import type { HeroKind } from '../core/types';
import {
  encode,
  isRoomCode,
  MAX_PLAYERS,
  parseRelayMessage,
  type ClientMessage,
  type PeerMessage,
  type RunSetup,
} from './protocol';
import {
  createSession,
  type LockstepSession,
  type PlayerStatus,
  type SessionView,
} from './session';
import type { Connect, Socket } from './socket';

// The coop service (specs/021-online-coop data-model.md "Coop service", research.md R12;
// specs/022-coop-revive-four data-model.md "Coop service"): the room outlives the scenes (room →
// run → results → Back to room), so it lives here, created once by main.ts. It owns the socket and,
// during a run, the lockstep session; scenes call it and read its view. Every received text is
// parsed by protocol.ts before anything else sees it. No engine.

/** What the friend menu or the character select shows after a room ended or was refused. */
export type CoopNotice =
  'notFound' | 'full' | 'version' | 'started' | 'ended' | 'closed' | 'connectionLost';

export type CoopConnection = 'connecting' | 'open' | 'closed';

/** Keep-alive period of a page in a room (specs/022-coop-revive-four FR-004). */
export const ALIVE_MS = 1000;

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
  /** Whether the host may start now: at least two present, every one picked and on the room screen. */
  canStart(): boolean;
  createRoom(): void;
  /** Joins the room `code`; an invalid code gives the notice `notFound` at once. */
  joinRoom(code: string): void;
  pick(hero: HeroKind): void;
  /** Host only, once `canStart`: sends `begin` and the setup and starts the run. */
  start(setup: RunSetup): boolean;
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
  /** The page's clock, about four times a second from main.ts: the keep-alive once a second. */
  tick(): void;
  /**
   * The page was hidden or shown again: a run that starts while the page is hidden holds the
   * shared pause at once, since the hidden page runs no frame to send its commands (FR-005).
   */
  setPageHidden(hidden: boolean): void;
  clearNotice(): void;
}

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
 * A coop service for the relay at `address`, sending the game `version`; `clock` gives
 * milliseconds, `connect` opens the socket, `pageBase` is the page address without its query
 * (for the room link).
 */
export function createCoop(
  address: string,
  version: string,
  clock: () => number,
  connect: Connect,
  pageBase = '',
): Coop {
  let socket: Socket | null = null;
  let connection: CoopConnection = 'closed';
  const queue: string[] = [];
  let code: string | null = null;
  let role: 'host' | 'guest' | null = null;
  let local = 0;
  /** A create or join is on its way to the relay (cleared by created, joined, error or a lost socket). */
  let pending = false;
  let players: CoopSeat[] = emptySeats();
  let roomOpen = false;
  let inRoom: boolean[] = Array.from({ length: MAX_PLAYERS }, () => false);
  let pageHidden = false;
  let notice: CoopNotice | null = null;
  let setup: RunSetup | null = null;
  let runs = 0;
  let session: LockstepSession | null = null;
  let lastAlive = -Infinity;

  function seat(id: number, change: Partial<CoopSeat>): void {
    const current = players[id];
    if (current === undefined) return;
    const next = [...players];
    next[id] = { ...current, ...change };
    players = next;
  }

  function setInRoom(id: number, value: boolean): void {
    if (inRoom[id] === value) return;
    inRoom = [...inRoom];
    inRoom[id] = value;
  }

  function resetRoom(): void {
    code = null;
    role = null;
    local = 0;
    pending = false;
    players = emptySeats();
    roomOpen = false;
    inRoom = inRoom.map(() => false);
    setup = null;
    session = null;
  }

  function closeSocket(): void {
    socket?.close();
    socket = null;
    connection = 'closed';
    queue.length = 0;
  }

  /**
   * The connection is lost: the run (if any) ends as Connection lost and the room is forgotten, so
   * the player can create or join a new room from the select (PR #151 review).
   */
  function lose(): void {
    session?.end('connectionLost');
    notice = 'connectionLost';
    closeSocket();
    resetRoom();
  }

  function sendClient(message: ClientMessage): void {
    const text = encode(message);
    if (connection === 'open') {
      socket?.send(text);
      return;
    }
    queue.push(text);
    if (socket !== null) return;
    connection = 'connecting';
    socket = connect(address, {
      onOpen() {
        connection = 'open';
        for (const queued of queue.splice(0)) socket?.send(queued);
      },
      onMessage: receive,
      onClose() {
        socket = null;
        lose();
      },
    });
  }

  function sendPeer(message: PeerMessage | null): void {
    if (message !== null && role !== null) sendClient({ kind: 'fwd', data: message });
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

  /**
   * The run starts on this browser: one session player per hero of the setup (ids are seats); a seat
   * of the run that is empty here counts as a player who left at once (its give-up from the first step).
   */
  function beginRun(next: RunSetup): void {
    setup = next;
    session = createSession(local, next.heroes.length, clock());
    for (let id = 0; id < next.heroes.length; id += 1) {
      if (id !== local && players[id]?.present !== true) session.playerLeft(id);
    }
    inRoom = inRoom.map(() => false);
    runs += 1;
    if (pageHidden) sendPeer(session.pause());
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
        if (local >= data.setup.heroes.length) {
          leaveRoom();
          notice = 'started';
          return;
        }
        beginRun(data.setup);
        return;
      case 'back':
        setInRoom(from, true);
        return;
      default:
        if (session !== null && !session.receive(from, data, clock())) lose();
    }
  }

  /** Player `id` is no longer in the room: left (Leave or, in slice 1, gone) or the host's close. */
  function playerOut(id: number, gone: boolean): void {
    // Without the host the code admits nobody and no next run can start (FR-002).
    if (id === 0) roomOpen = false;
    seat(id, { present: false, hero: session === null ? null : (players[id]?.hero ?? null) });
    setInRoom(id, false);
    if (gone) session?.playerGone(id);
    else session?.playerLeft(id);
  }

  function receive(text: string): void {
    const message = parseRelayMessage(text);
    if (message === null) return lose();
    switch (message.kind) {
      case 'created':
        pending = false;
        code = message.code;
        role = 'host';
        local = 0;
        roomOpen = true;
        seat(0, { present: true });
        return;
      case 'joined':
        if (!pending) return lose();
        pending = false;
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
      case 'alive':
        return;
      case 'error':
        if (message.reason === 'tooLarge' || message.reason === 'bad') return lose();
        pending = false;
        notice = message.reason;
        return;
      case 'fwd':
        receivePeer(message.from, message.data);
        return;
    }
  }

  function canStart(): boolean {
    const present = players.filter((p) => p.present);
    return (
      role === 'host' &&
      connection === 'open' &&
      present.length >= 2 &&
      present.every((p) => p.hero !== null && (p.id === local || inRoom[p.id] === true))
    );
  }

  return {
    view() {
      return {
        code,
        link: code === null ? null : `${pageBase}?room=${code}`,
        role,
        local,
        players,
        roomOpen,
        inRoom,
        connection,
        notice,
        setup,
        runs,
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
    canStart,
    createRoom() {
      if (role !== null || pending) return;
      notice = null;
      pending = true;
      sendClient({ kind: 'create', version });
    },
    joinRoom(roomCode) {
      if (role !== null || pending) return;
      if (!isRoomCode(roomCode)) {
        notice = 'notFound';
        return;
      }
      notice = null;
      pending = true;
      sendClient({ kind: 'join', code: roomCode, version });
    },
    pick(hero) {
      if (role === null) return;
      seat(local, { hero });
      sendPeer({ kind: 'pick', hero });
    },
    start(next) {
      // Never while a player is still in the last run (or on its results): starting would replace
      // a live run on their side (PR #151 review).
      if (!canStart()) return false;
      sendClient({ kind: 'begin' });
      sendPeer({ kind: 'start', setup: next });
      beginRun(next);
      return true;
    },
    endRun() {
      if (role !== null && connection !== 'closed') sendClient({ kind: 'over' });
    },
    back() {
      if (role === null) return;
      session = null;
      // Seats emptied during the run are free again on the room screen.
      players = players.map((p) => (p.present ? p : { ...p, hero: null }));
      sendPeer({ kind: 'back' });
    },
    leave: leaveRoom,
    send: sendPeer,
    pause() {
      sendPeer(session?.pause() ?? null);
    },
    resume() {
      sendPeer(session?.resume(clock()) ?? null);
    },
    tick() {
      if (role === null || connection !== 'open') return;
      const now = clock();
      if (now - lastAlive < ALIVE_MS) return;
      lastAlive = now;
      sendClient({ kind: 'alive' });
    },
    setPageHidden(hidden) {
      pageHidden = hidden;
    },
    clearNotice() {
      notice = null;
    },
  };
}
