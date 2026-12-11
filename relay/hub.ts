// The relay Worker's pure core (specs/023-relay-online data-model.md "Relay hub", research.md R5):
// the room table plus a beat driven by incoming frames instead of a timer. When a frame arrives at
// least `BEAT_MS` after the last beat, every open connection hears the relay's `alive` and the room
// table counts silence and held seats; with no frames there is no beat (no alarm, no interval).
// No sockets, the clock comes in as `now` (milliseconds), nothing logged or stored.
import type { Connection, Rooms } from './rooms';

/** Least time between two beats (`alive` to everyone, then the room table's `tick`). */
export const BEAT_MS = 1000;
const ALIVE = JSON.stringify({ kind: 'alive' });

/** The hub's entry points, one per socket event. */
export interface Hub {
  /** A new connection; false when the room table refuses it (nothing kept). */
  open(conn: Connection, now: number): boolean;
  /** A text frame from `conn`, then a beat when one is due. */
  frame(conn: Connection, text: string, now: number): void;
  /** `conn` closed. */
  close(conn: Connection, now: number): void;
}

/** A hub over `rooms`; the first frame beats at once. */
export function createHub(rooms: Rooms): Hub {
  /** The room table's view of each open connection: closing it also forgets it here. */
  const wrapped = new Map<Connection, Connection>();
  let lastBeat = -Infinity;

  return {
    open(conn, now) {
      const view: Connection = {
        send: (text) => conn.send(text),
        close: () => {
          wrapped.delete(conn);
          conn.close();
        },
      };
      if (!rooms.open(view, now)) return false;
      wrapped.set(conn, view);
      return true;
    },
    frame(conn, text, now) {
      const view = wrapped.get(conn);
      if (view !== undefined) rooms.receive(view, text, now);
      if (now - lastBeat < BEAT_MS) return;
      lastBeat = now;
      for (const open of [...wrapped.keys()]) open.send(ALIVE);
      rooms.tick(now);
    },
    close(conn, now) {
      const view = wrapped.get(conn);
      if (view === undefined) return;
      wrapped.delete(conn);
      rooms.close(view, now);
    },
  };
}
