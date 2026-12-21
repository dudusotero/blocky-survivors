// The relay's room table (specs/021-online-coop data-model.md "Relay room table",
// specs/022-coop-revive-four data-model.md "Relay room table", contracts/relay-protocol.md): rooms
// with 4-letter codes, up to four seats each, forwarding of `fwd` messages to every other seat, a
// room phase (`lobby` or `run`) from the browsers' `begin` and `over` notices, the relay's own rule
// for a gone player (closed, or 5 s without a frame or pong after the relay asked it for a sign of
// life, specs/033-open-rooms research.md R3), a gone player's seat held 60 s during a run for its
// rejoin, the run state of a rejoin forwarded once to that seat, and the limits of
// specs/023-relay-online (research.md R4: 100 connections, 25 rooms, 60 frames a second from one
// connection), the same in both relays. A run that was sent for an earlier return of a player never
// reaches their next connection (specs/035-second-return, specs/036-quick-returns-three): of the data
// it forwards the relay reads only the step that `rejoinAt` names and the step of a `state`, and of a
// `state` it also reads the page's count of `returned` notices (`seen`), which it never forwards. A room may be open to everyone
// (specs/033-open-rooms): only a page that has sent its `site` hears anything about that. Pure: no
// sockets, the clock comes in as `now` (milliseconds), codes from an injected random source, and
// nothing logged or stored (a state message is forwarded and forgotten).
// relay/server.ts (`pnpm relay`) binds it to WebSockets; relay/worker.ts (the relay Worker) wraps it
// through relay/hub.ts.

/** One browser's connection, supplied by the adapter; compared by identity. */
export interface Connection {
  send(text: string): void;
  close(): void;
}

/** The room table's entry points. */
export interface Rooms {
  /**
   * A new connection, in no room. With `MAX_CONNECTIONS` open it takes the place of the oldest one
   * without a seat, which is closed; false (and nothing kept) when every one holds a seat.
   */
  open(conn: Connection, now?: number): boolean;
  /** A text frame from `conn` at `now` (any frame counts as heard). */
  receive(conn: Connection, text: string, now: number): void;
  /** `conn` closed: gone (a seated player; its seat held during a run), then forgotten. */
  close(conn: Connection, now?: number): void;
  /** A WebSocket pong (or any sign of life without a frame) from `conn`. */
  heard(conn: Connection, now: number): void;
  /**
   * Counts silence and held seats: a seated connection that left a question that counts unanswered
   * for `SILENCE_MS` is gone, a seat held for `HOLD_MS` is left.
   */
  tick(now: number): void;
  /**
   * `tick`, then the relay's `alive` to every open connection: the question a page answers with a
   * sign of life. Call about once a second.
   */
  beat(now: number): void;
  /** Rooms held, joinable or not (for tests). */
  size(): number;
}

/** Largest frame in UTF-8 bytes (data-model.md `Message.text`). */
export const MAX_MESSAGE_BYTES = 1024;
/** Largest `state` frame in UTF-8 bytes (specs/022-coop-revive-four data-model.md `Message.text`). */
export const MAX_STATE_BYTES = 262144;
/** Seats of a room (specs/022-coop-revive-four FR-002). */
export const MAX_SEATS = 4;
/** A seated connection silent this long after a question that counts is gone (033 FR-003). */
export const SILENCE_MS = 5000;
/**
 * A question counts only when nothing came from the connection for this long: a page leaves one
 * unanswered that comes less than 1 s after its own last sign of life (specs/033-open-rooms
 * research.md R3).
 */
export const ASK_AFTER_MS = 1000;
/** A gone player's seat is held this long during a run (specs/022-coop-revive-four FR-005). */
export const HOLD_MS = 60000;
/** Open connections at most (specs/023-relay-online FR-004, specs/033-open-rooms FR-003). */
export const MAX_CONNECTIONS = 100;
/** Rooms alive at most: a `create` beyond it closes that connection (specs/023-relay-online FR-004). */
export const MAX_ROOMS = 25;
/** Frames from one connection in any one second at most: the next one closes it (FR-004). */
export const MAX_FRAMES_PER_SECOND = 60;
/** Letters of a room code: A to Z without I and O (data-model.md `Room.code`). */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 4;
const MAX_VERSION_LENGTH = 32;
const MAX_SITE_LENGTH = 64;

interface Seat {
  conn: Connection | null;
  /** Held for a rejoin until this time (gone during a run, not Leave), or null. */
  heldUntil: number | null;
  /** Rejoined and no state forwarded to it yet. */
  awaitingState: boolean;
  /** While `awaitingState`: the player named to answer (specs/033-open-rooms research.md R9). */
  namer: number | null;
  /** The last step a `rejoinAt` named for this player since they last took the seat, or -1. */
  named: number;
  /**
   * The highest step named for an earlier return of this player, or -1: a run at it or before it came
   * too late, unless that step is named again (specs/035-second-return research.md R1).
   */
  past: number;
}

interface Room {
  readonly code: string;
  readonly version: string;
  /** The site of the page that created it, or null for a page that sent none; compared, never sent. */
  readonly site: string | null;
  /**
   * Open to everyone (specs/033-open-rooms research.md R4): set by the host outside a run only, so
   * during a run it says whether the run began open.
   */
  open: boolean;
  /** Seat 0 is the host; a join takes the lowest free seat. */
  readonly seats: Seat[];
  /** `run` from the host's `begin` until the first `over`. */
  phase: 'lobby' | 'run';
  /**
   * The players of the current run, the only ones who can end it, as the host's `begin` named them;
   * null when it named nobody (a private room, or a page from before this): then every player can.
   */
  starters: readonly number[] | null;
  /** Whether the code still admits a new player (false once the host has left the room screen). */
  indexed: boolean;
}

interface Record {
  /** Last frame or pong, in ms. */
  lastHeard: number;
  /** The first unanswered question that counts, in ms, or null (specs/033-open-rooms research.md R3). */
  askedAt: number | null;
  /**
   * The page has sent its `site`, so it knows open rooms: only then may it get the field `open` and
   * the kinds that came with it (specs/033-open-rooms research.md R1).
   */
  knowsOpen: boolean;
  /** Times of the last `MAX_FRAMES_PER_SECOND` frames, a ring (ms). */
  readonly frames: number[];
  /** Where the ring's oldest time is (the next one to replace once it is full). */
  next: number;
  /**
   * The `returned` notices for each player sent to this connection: a run it sends counted for an
   * earlier one never reaches play (specs/036-quick-returns-three data-model.md).
   */
  readonly returnsSent: number[];
}

type ClientMessage =
  | { kind: 'create'; version: string; site: string | null }
  | { kind: 'join'; code: string; version: string; seat: number | null; site: string | null }
  | { kind: 'list'; version: string; site: string }
  | { kind: 'open'; open: boolean }
  | { kind: 'leave' }
  | { kind: 'begin'; present: number[] | null }
  | { kind: 'over' }
  | { kind: 'alive' }
  | { kind: 'fwd'; data: object }
  /** `seen`: the page's count of `returned` notices for `to`, or null for none or a bad one. */
  | { kind: 'state'; to: number; data: object; seen: number | null };

function isObject(value: unknown): value is { [key: string]: unknown } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isVersion(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_VERSION_LENGTH;
}

/** A page's site, or none (a page from before open rooms). */
function isSite(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === 'string' && value.length <= MAX_SITE_LENGTH);
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

function isSeat(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MAX_SEATS;
}

/**
 * The relay's own light parse: a known kind and its fields. Of `fwd` and `state` data only the step of
 * a return is read, by `stepNamed` and `isPast`; nothing else is inspected.
 */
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
      return isVersion(value.version) && isSite(value.site)
        ? { kind: 'create', version: value.version, site: value.site ?? null }
        : null;
    case 'join': {
      const seat = value.seat;
      if (seat !== undefined && !isSeat(seat)) return null;
      return typeof value.code === 'string' && isVersion(value.version) && isSite(value.site)
        ? {
            kind: 'join',
            code: value.code,
            version: value.version,
            seat: seat ?? null,
            site: value.site ?? null,
          }
        : null;
    }
    case 'list':
      return isVersion(value.version) && value.site !== undefined && isSite(value.site)
        ? { kind: 'list', version: value.version, site: value.site }
        : null;
    case 'open':
      return typeof value.open === 'boolean' ? { kind: 'open', open: value.open } : null;
    case 'begin': {
      const present = value.present;
      if (present === undefined) return { kind: 'begin', present: null };
      return Array.isArray(present) && present.every(isSeat) ? { kind: 'begin', present } : null;
    }
    case 'leave':
    case 'over':
    case 'alive':
      return { kind: value.kind };
    case 'fwd':
      return isObject(value.data) ? { kind: 'fwd', data: value.data } : null;
    case 'state':
      // A count that is not a whole number of at least 0 counts as none, never as an error (036 FR-006).
      return isSeat(value.to) && isObject(value.data)
        ? {
            kind: 'state',
            to: value.to,
            data: value.data,
            seen: isCount(value.seen) ? value.seen : null,
          }
        : null;
    default:
      return null;
  }
}

function send(conn: Connection | null | undefined, message: object): void {
  conn?.send(JSON.stringify(message));
}

const ALIVE = JSON.stringify({ kind: 'alive' });

function emptySeat(): Seat {
  return { conn: null, heldUntil: null, awaitingState: false, namer: null, named: -1, past: -1 };
}

/** The player and the step a peer message names for their return, or null for any other message. */
function stepNamed(data: object): { player: number; step: number } | null {
  const { kind, player, step } = data as { [key: string]: unknown };
  return kind === 'rejoinAt' && isSeat(player) && Number.isInteger(step)
    ? { player, step: step as number }
    : null;
}

/** Whether the run in `data` was sent for an earlier return of `seat`'s player. */
function isPast({ named, past }: Seat, data: object): boolean {
  const { step } = data as { step?: unknown };
  return typeof step === 'number' && step <= past && step !== named;
}

/**
 * A new room table. `randomIndex(n)` returns a whole number in [0, n) (the server passes
 * `crypto.randomInt`); codes are redrawn while in use.
 */
export function createRooms(randomIndex: (n: number) => number): Rooms {
  /** Rooms by code (a room keeps its entry until it closes, joinable or not). */
  const byCode = new Map<string, Room>();
  /** The room of every seated connection. */
  const byConn = new Map<Connection, Room>();
  /** Every open connection, with when it was last heard. */
  const open = new Map<Connection, Record>();
  /** Every room not closed yet. */
  const live = new Set<Room>();
  /** The latest clock time seen (for a close without one). */
  let clock = 0;

  function drawCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i += 1)
        code += CODE_LETTERS[randomIndex(CODE_LETTERS.length)];
      if (!byCode.has(code)) return code;
    }
  }

  function others(room: Room, conn: Connection | null): Connection[] {
    return room.seats.flatMap((seat) =>
      seat.conn !== null && seat.conn !== conn ? [seat.conn] : [],
    );
  }

  function presentIds(room: Room): number[] {
    return room.seats.flatMap((seat, id) => (seat.conn === null ? [] : [id]));
  }

  function knowsOpen(conn: Connection): boolean {
    return open.get(conn)?.knowsOpen === true;
  }

  /** The field `open` of an answer to `conn`: none for a page that does not know open rooms. */
  function openField(conn: Connection, room: Room): { open?: boolean } {
    return knowsOpen(conn) ? { open: room.open } : {};
  }

  /** The room no longer admits new players; its code stays in use while it lives. */
  function unindex(room: Room): void {
    room.indexed = false;
  }

  /** Closes `room` once nobody is seated and no seat is held. */
  function prune(room: Room): void {
    if (room.seats.some((seat) => seat.conn !== null || seat.heldUntil !== null)) return;
    closeRoom(room);
  }

  /** Frees every seat held past `now` (the others hear `left`) and closes rooms left empty. */
  function expireHeld(now: number): void {
    for (const room of [...live]) {
      room.seats.forEach((seat, player) => {
        if (seat.heldUntil === null || now < seat.heldUntil) return;
        seat.heldUntil = null;
        for (const other of others(room, null)) send(other, { kind: 'left', player });
      });
      prune(room);
    }
  }

  /** Forgets `room` and its held seats (its code is free again). */
  function closeRoom(room: Room): void {
    if (byCode.get(room.code) === room) byCode.delete(room.code);
    room.indexed = false;
    for (const seat of room.seats) {
      seat.heldUntil = null;
      seat.awaitingState = false;
    }
    live.delete(room);
  }

  /**
   * The page that answers a returned `player`: the lowest other id that has the run, or, with a page
   * in the room that computes it by itself, the lowest other id (specs/033-open-rooms research.md R8a).
   */
  function namerOf(room: Room, player: number): number | null {
    const ids = presentIds(room).filter((id) => id !== player);
    const told = others(room, null).every(knowsOpen);
    return (told ? ids.find((id) => !room.seats[id]!.awaitingState) : undefined) ?? ids[0] ?? null;
  }

  /** Tells the others that `player` returned; names who answers only when it is not the lowest other id. */
  function sendReturned(room: Room, player: number): void {
    const { conn, namer } = room.seats[player]!;
    const lowest = presentIds(room).find((id) => id !== player);
    const named = namer === null || namer === lowest ? {} : { namer };
    for (const other of others(room, conn)) {
      const record = open.get(other);
      if (record !== undefined) record.returnsSent[player] = (record.returnsSent[player] ?? 0) + 1;
      send(other, { kind: 'returned', player, ...named });
    }
  }

  /**
   * Player `lost` of a running room is out: every player who still waits for the run and whom that
   * one was named to answer is named again with `returned`, so the next page answers
   * (specs/033-open-rooms research.md R9). Nobody else's loss counts: a page named twice would play
   * the returning player from another step than the run it sends.
   */
  function askAgain(room: Room, lost: number): void {
    room.seats.forEach((seat, player) => {
      if (!seat.awaitingState || seat.namer !== lost) return;
      seat.namer = namerOf(room, player);
      sendReturned(room, player);
    });
  }

  /**
   * `conn` leaves its room (Leave, or gone outside a run): its seat is freed and every other player
   * hears `left { player }`; on the room screen the host leaving closes the room (`closed`, spec
   * 021). During a run the others play on and hear `left`.
   */
  function leave(conn: Connection): void {
    const room = byConn.get(conn);
    if (room === undefined) return;
    byConn.delete(conn);
    const player = room.seats.findIndex((seat) => seat.conn === conn);
    room.seats[player] = emptySeat();
    if (player === 0 && room.phase === 'lobby') {
      // The host left the room screen: nobody can join any more; the others keep their seats.
      unindex(room);
      if (byCode.get(room.code) === room) byCode.delete(room.code);
      for (const other of others(room, conn)) send(other, { kind: 'closed' });
    } else {
      for (const other of others(room, conn)) send(other, { kind: 'left', player });
      if (room.phase === 'run') askAgain(room, player);
    }
    prune(room);
  }

  /**
   * `conn` is gone (closed or silent): everything it sent was already forwarded (frames are handled
   * in arrival order). During a run its seat is held `HOLD_MS` and the others hear `gone`; outside a
   * run it leaves. The connection is closed and forgotten.
   */
  function gone(conn: Connection, now: number): void {
    const room = byConn.get(conn);
    open.delete(conn);
    if (room !== undefined && room.phase === 'run') {
      byConn.delete(conn);
      const player = room.seats.findIndex((seat) => seat.conn === conn);
      const { named, past } = room.seats[player]!;
      room.seats[player] = {
        ...emptySeat(),
        heldUntil: now + HOLD_MS,
        named,
        past,
      };
      for (const other of others(room, conn)) send(other, { kind: 'gone', player });
      askAgain(room, player);
    } else {
      leave(conn);
    }
    conn.close();
  }

  function join(conn: Connection, message: Extract<ClientMessage, { kind: 'join' }>): void {
    const target = byCode.get(message.code);
    if (target === undefined) {
      send(conn, { kind: 'error', reason: 'notFound' });
      return;
    }
    if (target.version !== message.version) {
      send(conn, { kind: 'error', reason: 'version' });
      return;
    }
    const held = (id: number | null): boolean =>
      id !== null && target.seats[id]!.heldUntil !== null;
    if (target.phase === 'run') {
      if (others(target, null).length === 0) {
        // Nobody can send the run: the room closes.
        send(conn, { kind: 'error', reason: 'ended' });
        closeRoom(target);
        return;
      }
      // A page that names a seat gets that one or none: while the relay still holds its dead
      // connection it asks again, and with another player's seat the two would swap. Naming none, it
      // gets the lowest held one, but not in an open room, where it may be a stranger
      // (specs/033-open-rooms FR-003).
      const asked =
        message.seat ?? (target.open ? -1 : target.seats.findIndex((_, id) => held(id)));
      const seat = asked >= 0 && held(asked) ? asked : -1;
      if (seat < 0) {
        send(conn, { kind: 'error', reason: 'started' });
        return;
      }
      const { named, past } = target.seats[seat]!;
      target.seats[seat] = {
        ...emptySeat(),
        conn,
        awaitingState: true,
        namer: namerOf(target, seat),
        past: Math.max(named, past),
      };
      byConn.set(conn, target);
      send(conn, {
        kind: 'joined',
        code: target.code,
        player: seat,
        present: presentIds(target),
        rejoin: true,
        ...openField(conn, target),
      });
      sendReturned(target, seat);
      return;
    }
    if (held(message.seat)) {
      // The run ended while this page was away: its seat is freed.
      target.seats[message.seat!] = emptySeat();
      send(conn, { kind: 'error', reason: 'ended' });
      for (const other of others(target, null)) {
        send(other, { kind: 'left', player: message.seat });
      }
      prune(target);
      return;
    }
    const free = target.seats.findIndex((seat) => seat.conn === null && seat.heldUntil === null);
    if (!target.indexed) {
      send(conn, { kind: 'error', reason: 'notFound' });
    } else if (free < 0) {
      send(conn, { kind: 'error', reason: 'full' });
    } else {
      const present = others(target, conn);
      target.seats[free] = { ...emptySeat(), conn };
      byConn.set(conn, target);
      send(conn, {
        kind: 'joined',
        code: target.code,
        player: free,
        present: presentIds(target),
        ...openField(conn, target),
      });
      for (const other of present) send(other, { kind: 'arrived', player: free });
    }
  }

  function heard(record: Record, now: number): void {
    record.lastHeard = now;
    record.askedAt = null;
  }

  /** Silence first, then held seats. */
  function tick(now: number): void {
    clock = Math.max(clock, now);
    for (const [conn, { askedAt }] of [...open]) {
      if (byConn.has(conn) && askedAt !== null && now - askedAt >= SILENCE_MS) gone(conn, now);
    }
    expireHeld(now);
  }

  /**
   * The rooms a join from a page of `version` at `site` would get into now, fullest first, then
   * oldest first (`live` keeps the order of creation and the sort is stable). Silence is counted
   * first, so a dead host's room is not among them (specs/033-open-rooms FR-003).
   */
  function list(version: string, site: string, now: number): { code: string; players: number }[] {
    tick(now);
    return [...live]
      .filter(
        (room) =>
          room.open &&
          room.phase === 'lobby' &&
          room.indexed &&
          room.version === version &&
          room.site === site &&
          room.seats.some((seat) => seat.conn === null && seat.heldUntil === null),
      )
      .map((room) => ({ code: room.code, players: presentIds(room).length }))
      .sort((a, b) => b.players - a.players);
  }

  function receive(conn: Connection, text: string, now: number): void {
    const record = open.get(conn);
    if (record === undefined) return;
    heard(record, now);
    clock = Math.max(clock, now);
    // The 61st frame within one second: its 60th predecessor came less than 1000 ms earlier.
    if (
      record.frames.length === MAX_FRAMES_PER_SECOND &&
      now - record.frames[record.next]! < 1000
    ) {
      gone(conn, now);
      return;
    }
    if (record.frames.length < MAX_FRAMES_PER_SECOND) record.frames.push(now);
    else record.frames[record.next] = now;
    record.next = (record.next + 1) % MAX_FRAMES_PER_SECOND;
    // More UTF-16 units than the state limit is always more bytes in UTF-8: close before copying.
    if (text.length > MAX_STATE_BYTES) {
      gone(conn, now);
      return;
    }
    const bytes = new TextEncoder().encode(text).length;
    if (bytes > MAX_STATE_BYTES) {
      send(conn, { kind: 'error', reason: 'tooLarge' });
      return;
    }
    const message = parseClient(text);
    // Only a `state` frame may be larger than 1 KB.
    if (bytes > MAX_MESSAGE_BYTES && message?.kind !== 'state') {
      send(conn, { kind: 'error', reason: 'tooLarge' });
      return;
    }
    const room = byConn.get(conn);
    if (message === null) {
      send(conn, { kind: 'error', reason: 'bad' });
      return;
    }
    if ('site' in message && message.site !== null) record.knowsOpen = true;
    switch (message.kind) {
      case 'alive':
        return;
      case 'create': {
        if (room !== undefined) break;
        // Rooms whose held seats expired since the last tick do not count against the limit.
        expireHeld(now);
        if (live.size >= MAX_ROOMS) {
          gone(conn, now);
          return;
        }
        const created: Room = {
          code: drawCode(),
          version: message.version,
          site: message.site,
          open: false,
          seats: [{ ...emptySeat(), conn }, emptySeat(), emptySeat(), emptySeat()],
          phase: 'lobby',
          starters: null,
          indexed: true,
        };
        byCode.set(created.code, created);
        byConn.set(conn, created);
        live.add(created);
        send(conn, {
          kind: 'created',
          code: created.code,
          player: 0,
          ...openField(conn, created),
        });
        return;
      }
      case 'join':
        if (room !== undefined) break;
        join(conn, message);
        return;
      case 'list':
        if (room !== undefined) break;
        send(conn, { kind: 'rooms', list: list(message.version, message.site, now) });
        return;
      case 'open':
        if (room === undefined || room.seats[0]!.conn !== conn) break;
        if (room.phase === 'run') return;
        room.open = message.open;
        for (const other of others(room, conn)) {
          if (knowsOpen(other)) send(other, { kind: 'open', open: room.open });
        }
        return;
      case 'begin':
        if (room === undefined || room.seats[0]!.conn !== conn) break;
        room.phase = 'run';
        room.starters = message.present;
        // Seats still held from the last run belong to nobody in the new one.
        room.seats.forEach((seat, player) => {
          if (seat.heldUntil === null) return;
          room.seats[player] = emptySeat();
          for (const other of others(room, null)) send(other, { kind: 'left', player });
        });
        return;
      case 'over':
        if (room === undefined) break;
        // A player left out at Start may still be ending the run before, when this one has begun.
        if (
          room.phase === 'run' &&
          room.starters?.includes(room.seats.findIndex((seat) => seat.conn === conn)) === false
        ) {
          return;
        }
        room.phase = 'lobby';
        // Without the host back on the room screen no next run can start.
        if (room.seats[0]!.conn === null) unindex(room);
        return;
      case 'leave':
        if (room === undefined) break;
        leave(conn);
        return;
      case 'fwd': {
        if (room === undefined) break;
        const from = room.seats.findIndex((seat) => seat.conn === conn);
        const back = stepNamed(message.data);
        if (back !== null) room.seats[back.player]!.named = back.step;
        for (const other of others(room, conn)) {
          send(other, { kind: 'fwd', from, data: message.data });
        }
        return;
      }
      case 'state': {
        if (room === undefined) break;
        const target = room.seats[message.to]!;
        // A refused state (the seat went gone, was already served, is the sender's own or waits for
        // the run of a later return) is dropped silently: an error here would end the healthy
        // sender's run as Connection lost.
        if (target.conn === null || target.conn === conn || !target.awaitingState) return;
        // With a count, only the run built after the latest notice of this return passes, also when
        // both answers hold the same stopped step (specs/036-quick-returns-three research.md R1);
        // without one, spec 035's step rule decides.
        const sent = open.get(conn)?.returnsSent[message.to] ?? 0;
        if (
          message.seen !== null
            ? message.seen < 1 || message.seen !== sent
            : isPast(target, message.data)
        ) {
          return;
        }
        target.awaitingState = false;
        send(target.conn, { kind: 'state', data: message.data });
        return;
      }
    }
    send(conn, { kind: 'error', reason: 'bad' });
  }

  return {
    open(conn, now = clock) {
      clock = Math.max(clock, now);
      if (open.size >= MAX_CONNECTIONS) {
        // `open` keeps the order of arrival.
        const idle = [...open.keys()].find((other) => !byConn.has(other));
        if (idle === undefined) return false;
        gone(idle, now);
      }
      open.set(conn, {
        lastHeard: now,
        askedAt: null,
        knowsOpen: false,
        frames: [],
        next: 0,
        returnsSent: [],
      });
      return true;
    },
    receive,
    close(conn, now = clock) {
      if (!open.has(conn)) return;
      clock = Math.max(clock, now);
      gone(conn, now);
    },
    heard(conn, now) {
      const record = open.get(conn);
      if (record !== undefined) heard(record, now);
    },
    tick,
    beat(now) {
      // Counting comes before asking: past silence is never held against a page that still answers.
      tick(now);
      for (const [conn, record] of [...open]) {
        if (now - record.lastHeard >= ASK_AFTER_MS) record.askedAt ??= now;
        conn.send(ALIVE);
      }
    },
    size() {
      return live.size;
    },
  };
}
