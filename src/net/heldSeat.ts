// The seat this page plays in a room's run, kept in the tab's own history entry, so a reload takes
// the same seat back (specs/031-coop-wait-reconnect research.md R8, data-model.md "Held seat").
// Pure: main.ts reads and writes `history.state`.

/** Seats of a room: ids 0 to 3. */
const SEATS = [0, 1, 2, 3];

/** A copy of the fields of `state`; none when it is not an object. */
function fieldsOf(state: unknown): { [key: string]: unknown } {
  return typeof state === 'object' && state !== null ? { ...state } : {};
}

/**
 * The history state to store: the other fields of `state`, with `coopSeat` set to `room` and `seat`,
 * or without it when either is null.
 */
export function withSeat(
  state: unknown,
  room: string | null,
  seat: number | null,
): { readonly [key: string]: unknown } {
  const next = fieldsOf(state);
  delete next.coopSeat;
  if (room !== null && seat !== null) next.coopSeat = { room, seat };
  return next;
}

/** The seat `state` keeps for `room`, or undefined when it keeps none, another room's or a damaged one. */
export function savedSeat(state: unknown, room: string): number | undefined {
  const kept = fieldsOf(fieldsOf(state).coopSeat);
  return kept.room === room ? SEATS.find((seat) => seat === kept.seat) : undefined;
}
