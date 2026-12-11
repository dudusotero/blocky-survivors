// The relay's room table (specs/021-online-coop data-model.md "Relay room table",
// specs/022-coop-revive-four data-model.md "Relay room table", contracts/relay-protocol.md): rooms
// with 4-letter codes, up to four seats each, forwarding of `fwd` messages to every other seat, a
// room phase (`lobby` or `run`) from the browsers' `begin` and `over` notices, and the relay's own
// rule for a gone player (closed, or 5 s without a frame or pong). Pure: no sockets, the clock comes
// in as `now` (milliseconds), codes from an injected random source, and nothing logged or stored.
// relay/server.ts binds it to WebSockets; a later deploy can wrap it too.

/** One browser's connection, supplied by the adapter; compared by identity. */
export interface Connection {
  send(text: string): void;
  close(): void;
}

/** The room table's entry points. */
export interface Rooms {
  /** A new connection, in no room. */
  open(conn: Connection, now?: number): void;
  /** A text frame from `conn` (any frame counts as heard). */
  receive(conn: Connection, text: string, now?: number): void;
  /** `conn` closed: gone (a seated player), then forgotten. */
  close(conn: Connection): void;
  /** A WebSocket pong (or any sign of life without a frame) from `conn`. */
  heard(conn: Connection, now: number): void;
  /** Counts silence: a seated connection silent for `SILENCE_MS` is gone. Call about once a second. */
  tick(now: number): void;
  /** Rooms held, joinable or not (for tests). */
  size(): number;
}

/** Largest frame in UTF-8 bytes (data-model.md `Message.text`). */
export const MAX_MESSAGE_BYTES = 1024;
/** Seats of a room (specs/022-coop-revive-four FR-002). */
export const MAX_SEATS = 4;
/** A seated connection silent this long is gone (specs/022-coop-revive-four FR-004). */
export const SILENCE_MS = 5000;
/** Letters of a room code: A to Z without I and O (data-model.md `Room.code`). */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 4;
const MAX_VERSION_LENGTH = 32;

interface Room {
  readonly code: string;
  readonly version: string;
  /** Seat 0 is the host; a join takes the lowest free seat. */
  readonly seats: (Connection | null)[];
  /** `run` from the host's `begin` until the first `over`. */
  phase: 'lobby' | 'run';
  /** Whether the code still admits a player (false once the host has left the room screen). */
  indexed: boolean;
}

interface Record {
  /** Last frame or pong, in ms. */
  lastHeard: number;
}

type ClientMessage =
  | { kind: 'create'; version: string }
  | { kind: 'join'; code: string; version: string }
  | { kind: 'leave' }
  | { kind: 'begin' }
  | { kind: 'over' }
  | { kind: 'alive' }
  | { kind: 'fwd'; data: object };

function isObject(value: unknown): value is { [key: string]: unknown } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isVersion(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_VERSION_LENGTH;
}

/** The relay's own light parse: a known kind and its fields; a `fwd`'s data is never inspected. */
function parseClient(text: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  switch (value.kind) {
    case 'create':
      return isVersion(value.version) ? { kind: 'create', version: value.version } : null;
    case 'join':
      // `seat` is parsed by the browsers' protocol and used by slice 2; the relay ignores it here.
      return typeof value.code === 'string' && isVersion(value.version)
        ? { kind: 'join', code: value.code, version: value.version }
        : null;
    case 'leave':
    case 'begin':
    case 'over':
    case 'alive':
      return { kind: value.kind };
    case 'fwd':
      return isObject(value.data) ? { kind: 'fwd', data: value.data } : null;
    default:
      return null;
  }
}

function send(conn: Connection | null | undefined, message: object): void {
  conn?.send(JSON.stringify(message));
}

/**
 * A new room table. `randomIndex(n)` returns a whole number in [0, n) (the server passes
 * `crypto.randomInt`); codes are redrawn while in use.
 */
export function createRooms(randomIndex: (n: number) => number): Rooms {
  /** Joinable rooms by code. */
  const byCode = new Map<string, Room>();
  /** The room of every seated connection. */
  const byConn = new Map<Connection, Room>();
  /** Every open connection, with when it was last heard. */
  const open = new Map<Connection, Record>();

  function drawCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i += 1)
        code += CODE_LETTERS[randomIndex(CODE_LETTERS.length)];
      if (!byCode.has(code)) return code;
    }
  }

  function others(room: Room, conn: Connection): Connection[] {
    return room.seats.filter((seat): seat is Connection => seat !== null && seat !== conn);
  }

  /**
   * `conn` leaves its room (Leave, a closed connection or silence): its seat is freed and every
   * other player hears `left { player }`; on the room screen the host leaving closes the room
   * (`closed`, spec 021). During a run the others play on and hear `left`; the code admits nobody
   * once the host has left (slice 1 holds no seats).
   */
  function leave(conn: Connection): void {
    const room = byConn.get(conn);
    if (room === undefined) return;
    byConn.delete(conn);
    const player = room.seats.indexOf(conn);
    room.seats[player] = null;
    if (player === 0) {
      // The host left: nobody can join any more; the others keep their connections and seats.
      room.indexed = false;
      byCode.delete(room.code);
    }
    if (player === 0 && room.phase === 'lobby') {
      for (const other of others(room, conn)) send(other, { kind: 'closed' });
    } else {
      for (const other of others(room, conn)) send(other, { kind: 'left', player });
    }
    if (room.seats.every((seat) => seat === null)) {
      // A newer room may already use the code (the host left first): never remove that one.
      if (byCode.get(room.code) === room) byCode.delete(room.code);
      room.indexed = false;
    }
  }

  /** `conn` is gone (silence): everything it sent was already forwarded; seat freed, connection closed. */
  function gone(conn: Connection): void {
    leave(conn);
    open.delete(conn);
    conn.close();
  }

  function receive(conn: Connection, text: string, now?: number): void {
    const record = open.get(conn);
    if (record === undefined) return;
    if (now !== undefined) record.lastHeard = now;
    if (new TextEncoder().encode(text).length > MAX_MESSAGE_BYTES) {
      send(conn, { kind: 'error', reason: 'tooLarge' });
      return;
    }
    const message = parseClient(text);
    const room = byConn.get(conn);
    if (message === null) {
      send(conn, { kind: 'error', reason: 'bad' });
      return;
    }
    switch (message.kind) {
      case 'alive':
        return;
      case 'create': {
        if (room !== undefined) break;
        const created: Room = {
          code: drawCode(),
          version: message.version,
          seats: [conn, null, null, null],
          phase: 'lobby',
          indexed: true,
        };
        byCode.set(created.code, created);
        byConn.set(conn, created);
        send(conn, { kind: 'created', code: created.code, player: 0 });
        return;
      }
      case 'join': {
        if (room !== undefined) break;
        const target = byCode.get(message.code);
        const free = target?.seats.indexOf(null) ?? -1;
        if (target === undefined) {
          send(conn, { kind: 'error', reason: 'notFound' });
        } else if (target.phase === 'run') {
          send(conn, { kind: 'error', reason: 'started' });
        } else if (free < 0) {
          send(conn, { kind: 'error', reason: 'full' });
        } else if (target.version !== message.version) {
          send(conn, { kind: 'error', reason: 'version' });
        } else {
          const present = others(target, conn);
          target.seats[free] = conn;
          byConn.set(conn, target);
          const ids = target.seats.flatMap((seat, id) => (seat === null ? [] : [id]));
          send(conn, { kind: 'joined', code: target.code, player: free, present: ids });
          for (const other of present) send(other, { kind: 'arrived', player: free });
        }
        return;
      }
      case 'begin':
        if (room === undefined || room.seats[0] !== conn) break;
        room.phase = 'run';
        return;
      case 'over':
        if (room === undefined) break;
        room.phase = 'lobby';
        return;
      case 'leave':
        if (room === undefined) break;
        leave(conn);
        return;
      case 'fwd': {
        if (room === undefined) break;
        const from = room.seats.indexOf(conn);
        for (const other of others(room, conn)) {
          send(other, { kind: 'fwd', from, data: message.data });
        }
        return;
      }
    }
    send(conn, { kind: 'error', reason: 'bad' });
  }

  return {
    open(conn, now = 0) {
      open.set(conn, { lastHeard: now });
    },
    receive,
    close(conn) {
      leave(conn);
      open.delete(conn);
    },
    heard(conn, now) {
      const record = open.get(conn);
      if (record !== undefined) record.lastHeard = now;
    },
    tick(now) {
      for (const [conn, record] of [...open]) {
        if (byConn.has(conn) && now - record.lastHeard >= SILENCE_MS) gone(conn);
      }
    },
    size() {
      return new Set(byConn.values()).size;
    },
  };
}
