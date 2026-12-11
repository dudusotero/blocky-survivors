// The relay's room table (specs/021-online-coop data-model.md "Relay room table",
// contracts/relay-protocol.md): rooms with 4-letter codes, two seats each, and forwarding of `fwd`
// messages to the other seat. Pure: no sockets, no clock, codes from an injected random source, and
// nothing logged or stored. relay/server.ts binds it to WebSockets; a later deploy can wrap it too.

/** One browser's connection, supplied by the adapter; compared by identity. */
export interface Connection {
  send(text: string): void;
  close(): void;
}

/** The room table's three entry points. */
export interface Rooms {
  /** A new connection, in no room. */
  open(conn: Connection): void;
  /** A text frame from `conn`. */
  receive(conn: Connection, text: string): void;
  /** `conn` closed: as a `leave`, then forgotten. */
  close(conn: Connection): void;
  /** Rooms held, joinable or not (for tests). */
  size(): number;
}

/** Largest frame in UTF-8 bytes (data-model.md `Message.text`). */
export const MAX_MESSAGE_BYTES = 1024;
/** Letters of a room code: A to Z without I and O (data-model.md `Room.code`). */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 4;
const MAX_VERSION_LENGTH = 32;

interface Room {
  readonly code: string;
  readonly version: string;
  /** Seat 0 is the host, seat 1 the guest. */
  readonly seats: [Connection | null, Connection | null];
  /** Whether the code still admits a guest (false once the host has left). */
  indexed: boolean;
}

type ClientMessage =
  | { kind: 'create'; version: string }
  | { kind: 'join'; code: string; version: string }
  | { kind: 'leave' }
  | { kind: 'fwd'; data: object };

function isObject(value: unknown): value is Record<string, unknown> {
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
      return typeof value.code === 'string' && isVersion(value.version)
        ? { kind: 'join', code: value.code, version: value.version }
        : null;
    case 'leave':
      return { kind: 'leave' };
    case 'fwd':
      return isObject(value.data) ? { kind: 'fwd', data: value.data } : null;
    default:
      return null;
  }
}

function send(conn: Connection | null, message: object): void {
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
  /** Every open connection. */
  const open = new Set<Connection>();

  function drawCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i += 1)
        code += CODE_LETTERS[randomIndex(CODE_LETTERS.length)];
      if (!byCode.has(code)) return code;
    }
  }

  function leave(conn: Connection): void {
    const room = byConn.get(conn);
    if (room === undefined) return;
    byConn.delete(conn);
    const seat = room.seats[0] === conn ? 0 : 1;
    room.seats[seat] = null;
    const other = room.seats[1 - seat] ?? null;
    if (seat === 0) {
      // The host left: nobody can join any more; the guest keeps its connection and seat (R2).
      room.indexed = false;
      byCode.delete(room.code);
      send(other, { kind: 'closed' });
    } else {
      send(other, { kind: 'left' });
    }
    // A room without a host is never indexed, so once both seats are empty nothing of it remains.
  }

  function receive(conn: Connection, text: string): void {
    if (!open.has(conn)) return;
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
      case 'create': {
        if (room !== undefined) break;
        const created: Room = {
          code: drawCode(),
          version: message.version,
          seats: [conn, null],
          indexed: true,
        };
        byCode.set(created.code, created);
        byConn.set(conn, created);
        send(conn, { kind: 'created', code: created.code });
        return;
      }
      case 'join': {
        if (room !== undefined) break;
        const target = byCode.get(message.code);
        if (target === undefined) {
          send(conn, { kind: 'error', reason: 'notFound' });
        } else if (target.seats[1] !== null) {
          send(conn, { kind: 'error', reason: 'full' });
        } else if (target.version !== message.version) {
          send(conn, { kind: 'error', reason: 'version' });
        } else {
          target.seats[1] = conn;
          byConn.set(conn, target);
          const joined = { kind: 'joined', code: target.code, player: 1 };
          send(conn, joined);
          send(target.seats[0], joined);
        }
        return;
      }
      case 'leave':
        if (room === undefined) break;
        leave(conn);
        return;
      case 'fwd': {
        if (room === undefined) break;
        const other = room.seats[0] === conn ? room.seats[1] : room.seats[0];
        send(other, { kind: 'fwd', data: message.data });
        return;
      }
    }
    send(conn, { kind: 'error', reason: 'bad' });
  }

  return {
    open(conn) {
      open.add(conn);
    },
    receive,
    close(conn) {
      leave(conn);
      open.delete(conn);
    },
    size() {
      return new Set(byConn.values()).size;
    },
  };
}
