import { describe, expect, it } from 'vitest';
import { savedSeat, withSeat } from '../../src/net/heldSeat';

// specs/031-coop-wait-reconnect data-model.md "Held seat": the seat kept in the tab's history entry.

describe('the seat kept in history.state', () => {
  it('is kept beside the other fields of the state and read for its room', () => {
    const state = withSeat({ other: 1 }, 'ABCD', 2);
    expect(state).toEqual({ other: 1, coopSeat: { room: 'ABCD', seat: 2 } });
    expect(savedSeat(state, 'ABCD')).toBe(2);
    expect(savedSeat(withSeat(state, 'ABCD', 0), 'ABCD')).toBe(0);
  });

  it('is cleared without a room or a seat, the other fields kept', () => {
    const state = withSeat({ other: 1 }, 'ABCD', 2);
    expect(withSeat(state, 'ABCD', null)).toEqual({ other: 1 });
    expect(withSeat(state, null, 2)).toEqual({ other: 1 });
  });

  it("gives no seat for another room's code", () => {
    expect(savedSeat(withSeat(null, 'ABCD', 2), 'EFGH')).toBeUndefined();
  });

  it.each([
    null,
    undefined,
    'text',
    {},
    { coopSeat: null },
    { coopSeat: 2 },
    { coopSeat: { room: 'ABCD' } },
    { coopSeat: { room: 'ABCD', seat: 4 } },
    { coopSeat: { room: 'ABCD', seat: -1 } },
    { coopSeat: { room: 'ABCD', seat: 1.5 } },
    { coopSeat: { room: 'ABCD', seat: '2' } },
  ])('gives no seat for a missing or damaged state: %j', (state) => {
    expect(savedSeat(state, 'ABCD')).toBeUndefined();
    expect(savedSeat(withSeat(state, 'ABCD', 3), 'ABCD')).toBe(3);
  });
});
