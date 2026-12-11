import type { HeroKind } from '../core/types';
import {
  encode,
  isRoomCode,
  parseRelayMessage,
  type ClientMessage,
  type PeerMessage,
  type RunSetup,
} from './protocol';
import { createSession, type LockstepSession, type SessionView } from './session';
import type { Connect, Socket } from './socket';

// The coop service (specs/021-online-coop data-model.md "Coop service", research.md R12): the room
// outlives the scenes (room → run → results → Back to room), so it lives here, created once by
// main.ts. It owns the socket and, during a run, the lockstep session; scenes call it and read its
// view. Every received text is parsed by protocol.ts before anything else sees it. No engine.

/** What the friend menu or the character select shows after a room ended or was refused. */
export type CoopNotice = 'notFound' | 'full' | 'version' | 'closed' | 'connectionLost';

export type CoopConnection = 'connecting' | 'open' | 'closed';

/** One seat of the room: player 0 is the host, player 1 the guest. */
export interface CoopSeat {
  readonly id: 0 | 1;
  readonly hero: HeroKind | null;
  readonly present: boolean;
}

/** The room as the screens show it. */
export interface CoopView {
  readonly code: string | null;
  /** The page address that joins this room (`?room=<code>`), or null outside a room. */
  readonly link: string | null;
  readonly role: 'host' | 'guest' | null;
  /** This browser's player id: 0 for the host and outside a room, 1 for the guest. */
  readonly local: 0 | 1;
  readonly players: readonly [CoopSeat, CoopSeat];
  /** False once the host has left (the code admits nobody any more). */
  readonly roomOpen: boolean;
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
  createRoom(): void;
  /** Joins the room `code`; an invalid code gives the notice `notFound` at once. */
  joinRoom(code: string): void;
  pick(hero: HeroKind): void;
  /** Host only, once the friend is present: sends the setup and starts the run. */
  start(setup: RunSetup): boolean;
  /** Back to the room screen after a run. */
  back(): void;
  /** Leaves the room (in a run, the give-up command goes out first) and closes the socket. */
  leave(): void;
  /** Sends a message of the session (cmds, hash, pause, resume) to the friend. */
  send(message: PeerMessage | null): void;
  /** Holds the shared pause and tells the friend. */
  pause(): void;
  /** Releases the local pause and tells the friend. */
  resume(): void;
  /** Counts the friend's silence; call once per frame during a run. */
  tick(): void;
  clearNotice(): void;
}

const EMPTY_SEATS: readonly [CoopSeat, CoopSeat] = [
  { id: 0, hero: null, present: false },
  { id: 1, hero: null, present: false },
];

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
  /** A create or join is on its way to the relay (cleared by created, joined, error or a lost socket). */
  let pending = false;
  let players: [CoopSeat, CoopSeat] = [...EMPTY_SEATS];
  let roomOpen = false;
  let notice: CoopNotice | null = null;
  let setup: RunSetup | null = null;
  let runs = 0;
  let session: LockstepSession | null = null;

  const local = (): 0 | 1 => (role === 'guest' ? 1 : 0);
  const friend = (): 0 | 1 => (role === 'guest' ? 0 : 1);

  function seat(id: 0 | 1, change: Partial<CoopSeat>): void {
    const next: [CoopSeat, CoopSeat] = [...players];
    next[id] = { ...players[id], ...change };
    players = next;
  }

  function resetRoom(): void {
    code = null;
    role = null;
    pending = false;
    players = [...EMPTY_SEATS];
    roomOpen = false;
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

  function beginRun(next: RunSetup): void {
    setup = next;
    session = createSession(local(), clock());
    runs += 1;
  }

  function receivePeer(data: PeerMessage): void {
    switch (data.kind) {
      case 'pick':
        seat(friend(), { hero: data.hero });
        return;
      case 'start':
        if (role !== 'guest') return lose();
        beginRun(data.setup);
        return;
      case 'back':
        return;
      default:
        if (session !== null && !session.receive(data, clock())) lose();
    }
  }

  function receive(text: string): void {
    const message = parseRelayMessage(text);
    if (message === null) {
      // A gone friend's later messages are ignored, malformed or not (research.md R5).
      if (session?.view(clock()).friendGone !== true) lose();
      return;
    }
    switch (message.kind) {
      case 'created':
        pending = false;
        code = message.code;
        role = 'host';
        roomOpen = true;
        seat(0, { present: true });
        return;
      case 'joined':
        if (pending) {
          pending = false;
          code = message.code;
          role = 'guest';
          roomOpen = true;
          seat(0, { present: true });
          seat(1, { present: true });
        } else {
          seat(1, { present: true, hero: null });
          const hero = players[0].hero;
          if (hero !== null) sendPeer({ kind: 'pick', hero });
        }
        return;
      case 'left':
        seat(friend(), { present: false, hero: null });
        session?.friendLeft();
        return;
      case 'closed':
        roomOpen = false;
        seat(friend(), { present: false });
        if (session !== null) session.friendLeft();
        else notice = 'closed';
        return;
      case 'error':
        if (message.reason === 'tooLarge' || message.reason === 'bad') return lose();
        pending = false;
        notice = message.reason;
        return;
      case 'fwd':
        receivePeer(message.data);
        return;
    }
  }

  return {
    view() {
      return {
        code,
        link: code === null ? null : `${pageBase}?room=${code}`,
        role,
        local: local(),
        players,
        roomOpen,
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
      seat(local(), { hero });
      sendPeer({ kind: 'pick', hero });
    },
    start(next) {
      if (role !== 'host' || !players[1].present || connection !== 'open') return false;
      sendPeer({ kind: 'start', setup: next });
      beginRun(next);
      return true;
    },
    back() {
      if (role === null) return;
      session = null;
      sendPeer({ kind: 'back' });
    },
    leave() {
      if (connection !== 'closed') {
        sendPeer(session?.leave() ?? null);
        if (role !== null) sendClient({ kind: 'leave' });
      }
      closeSocket();
      resetRoom();
    },
    send: sendPeer,
    pause() {
      sendPeer(session?.pause() ?? null);
    },
    resume() {
      sendPeer(session?.resume(clock()) ?? null);
    },
    tick() {
      session?.tick(clock());
    },
    clearNotice() {
      notice = null;
    },
  };
}
