import { describe, expect, it } from 'vitest';
import { createRooms, type Connection, type Rooms } from '../../relay/rooms';

// specs/021-online-coop SC-002, contracts/relay-protocol.md, research.md R2, with the changes of
// specs/022-coop-revive-four SC-002 (four seats, broadcast, room phase, the 5 s silence rule).

interface TestConn extends Connection {
  readonly inbox: unknown[];
  closed: boolean;
}

function conn(): TestConn {
  const inbox: unknown[] = [];
  return {
    inbox,
    closed: false,
    send(text) {
      inbox.push(JSON.parse(text));
    },
    close() {
      this.closed = true;
    },
  };
}

/** A room table whose codes come from a counter, so they are predictable. */
function table(): Rooms {
  let next = 0;
  return createRooms((n) => {
    next += 1;
    return next % n;
  });
}

function say(rooms: Rooms, from: Connection, message: object): void {
  rooms.receive(from, JSON.stringify(message));
}

/** Opens a host and a guest in one room; returns them with the room code. */
function pair(rooms: Rooms, version = '1.0.0') {
  const host = conn();
  const guest = conn();
  rooms.open(host);
  rooms.open(guest);
  say(rooms, host, { kind: 'create', version });
  const { code } = host.inbox[0] as { code: string };
  say(rooms, guest, { kind: 'join', code, version });
  return { host, guest, code };
}

describe('relay rooms', () => {
  it('admits two players and forwards between them', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
    expect(host.inbox).toEqual([
      { kind: 'created', code, player: 0 },
      { kind: 'arrived', player: 1 },
    ]);
    expect(guest.inbox).toEqual([{ kind: 'joined', code, player: 1, present: [0, 1] }]);
    say(rooms, guest, { kind: 'fwd', data: { kind: 'pick', hero: 'dash' } });
    say(rooms, host, { kind: 'fwd', data: { kind: 'resume' } });
    expect(host.inbox.at(-1)).toEqual({
      kind: 'fwd',
      from: 1,
      data: { kind: 'pick', hero: 'dash' },
    });
    expect(guest.inbox.at(-1)).toEqual({ kind: 'fwd', from: 0, data: { kind: 'resume' } });
  });

  it('admits four players with ids 0 to 3 and refuses a fifth with full', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    const third = conn();
    const fourth = conn();
    const fifth = conn();
    for (const c of [third, fourth, fifth]) rooms.open(c);
    say(rooms, third, { kind: 'join', code, version: '1.0.0' });
    say(rooms, fourth, { kind: 'join', code, version: '1.0.0' });
    expect(third.inbox[0]).toEqual({ kind: 'joined', code, player: 2, present: [0, 1, 2] });
    expect(fourth.inbox[0]).toEqual({ kind: 'joined', code, player: 3, present: [0, 1, 2, 3] });
    expect(host.inbox.slice(-2)).toEqual([
      { kind: 'arrived', player: 2 },
      { kind: 'arrived', player: 3 },
    ]);
    expect(guest.inbox.at(-1)).toEqual({ kind: 'arrived', player: 3 });
    say(rooms, fifth, { kind: 'join', code, version: '1.0.0' });
    expect(fifth.inbox).toEqual([{ kind: 'error', reason: 'full' }]);
  });

  it('forwards a message to every other player of the room, with its sender', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    const third = conn();
    rooms.open(third);
    say(rooms, third, { kind: 'join', code, version: '1.0.0' });
    say(rooms, guest, { kind: 'fwd', data: { kind: 'back' } });
    const sent = { kind: 'fwd', from: 1, data: { kind: 'back' } };
    expect(host.inbox.at(-1)).toEqual(sent);
    expect(third.inbox.at(-1)).toEqual(sent);
    expect(guest.inbox.at(-1)).not.toEqual(sent);
  });

  it('refuses a join while the run is on with started, and admits again after over', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    say(rooms, guest, { kind: 'begin' });
    expect(guest.inbox.at(-1)).toEqual({ kind: 'error', reason: 'bad' });
    say(rooms, host, { kind: 'begin' });
    const late = conn();
    rooms.open(late);
    say(rooms, late, { kind: 'join', code, version: '1.0.0' });
    expect(late.inbox).toEqual([{ kind: 'error', reason: 'started' }]);
    say(rooms, guest, { kind: 'over' });
    say(rooms, late, { kind: 'join', code, version: '1.0.0' });
    expect(late.inbox.at(-1)).toEqual({ kind: 'joined', code, player: 2, present: [0, 1, 2] });
  });

  it('counts a silent player gone after 5 s, after forwarding everything it sent', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    const third = conn();
    rooms.open(third, 0);
    say(rooms, third, { kind: 'join', code, version: '1.0.0' });
    say(rooms, host, { kind: 'begin' });
    rooms.receive(guest, JSON.stringify({ kind: 'fwd', data: { kind: 'resume' } }), 1000);
    rooms.receive(host, JSON.stringify({ kind: 'alive' }), 4000);
    rooms.receive(third, JSON.stringify({ kind: 'alive' }), 4000);
    rooms.heard(host, 5500);
    rooms.heard(third, 5500);
    rooms.tick(5999);
    expect(guest.closed).toBe(false);
    rooms.tick(6000);
    expect(guest.closed).toBe(true);
    for (const other of [host, third]) {
      expect(other.inbox.slice(-2)).toEqual([
        { kind: 'fwd', from: 1, data: { kind: 'resume' } },
        { kind: 'left', player: 1 },
      ]);
    }
    // Anything still arriving on the gone connection is ignored.
    const before = host.inbox.length;
    rooms.receive(guest, JSON.stringify({ kind: 'fwd', data: { kind: 'back' } }), 6100);
    expect(host.inbox).toHaveLength(before);
    expect(guest.inbox.at(-1)).not.toEqual({ kind: 'error', reason: 'bad' });
  });

  it('counts a player gone at once when its connection closes, and the others play on', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    const third = conn();
    rooms.open(third);
    say(rooms, third, { kind: 'join', code, version: '1.0.0' });
    say(rooms, host, { kind: 'begin' });
    say(rooms, third, { kind: 'fwd', data: { kind: 'back' } });
    rooms.close(third);
    expect(host.inbox.slice(-2)).toEqual([
      { kind: 'fwd', from: 2, data: { kind: 'back' } },
      { kind: 'left', player: 2 },
    ]);
    expect(guest.inbox.at(-1)).toEqual({ kind: 'left', player: 2 });
    // The host leaving during a run is like anyone leaving.
    say(rooms, host, { kind: 'leave' });
    expect(guest.inbox.at(-1)).toEqual({ kind: 'left', player: 0 });
    expect(rooms.size()).toBe(1);
  });

  it('refuses an unknown code with notFound', () => {
    const rooms = table();
    pair(rooms);
    const other = conn();
    rooms.open(other);
    say(rooms, other, { kind: 'join', code: 'QQQQ', version: '1.0.0' });
    expect(other.inbox).toEqual([{ kind: 'error', reason: 'notFound' }]);
  });

  it('refuses another version with version', () => {
    const rooms = table();
    const host = conn();
    const guest = conn();
    rooms.open(host);
    rooms.open(guest);
    say(rooms, host, { kind: 'create', version: '1.0.0' });
    const { code } = host.inbox[0] as { code: string };
    say(rooms, guest, { kind: 'join', code, version: '1.0.1' });
    expect(guest.inbox).toEqual([{ kind: 'error', reason: 'version' }]);
    expect(host.inbox).toHaveLength(1);
  });

  it('answers a 1025-byte frame with tooLarge and forwards nothing', () => {
    const rooms = table();
    const { host, guest } = pair(rooms);
    const before = guest.inbox.length;
    const frame = (bytes: number) => {
      const text = JSON.stringify({ kind: 'fwd', data: { kind: 'back' } });
      return text.slice(0, -1) + ' '.repeat(bytes - text.length) + '}';
    };
    rooms.receive(host, frame(1025));
    expect(host.inbox.at(-1)).toEqual({ kind: 'error', reason: 'tooLarge' });
    expect(guest.inbox).toHaveLength(before);
    rooms.receive(host, frame(1024));
    expect(guest.inbox).toHaveLength(before + 1);
  });

  it('answers a bad frame with bad', () => {
    const rooms = table();
    const lone = conn();
    rooms.open(lone);
    rooms.receive(lone, 'not json');
    say(rooms, lone, { kind: 'teleport' });
    say(rooms, lone, { kind: 'fwd', data: { kind: 'back' } });
    say(rooms, lone, { kind: 'leave' });
    expect(lone.inbox).toEqual(Array.from({ length: 4 }, () => ({ kind: 'error', reason: 'bad' })));
  });

  it('keeps forwarding within a room', () => {
    const rooms = table();
    const a = pair(rooms);
    const b = pair(rooms);
    expect(a.code).not.toBe(b.code);
    const bHostBefore = b.host.inbox.length;
    const bGuestBefore = b.guest.inbox.length;
    say(rooms, a.host, { kind: 'fwd', data: { kind: 'back' } });
    expect(a.guest.inbox.at(-1)).toEqual({ kind: 'fwd', from: 0, data: { kind: 'back' } });
    expect(b.host.inbox).toHaveLength(bHostBefore);
    expect(b.guest.inbox).toHaveLength(bGuestBefore);
  });

  it('closes the room when the host leaves, keeping the guest connected and seated', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    say(rooms, host, { kind: 'leave' });
    expect(guest.inbox.at(-1)).toEqual({ kind: 'closed' });
    expect(guest.closed).toBe(false);
    // Nobody can join any more.
    const late = conn();
    rooms.open(late);
    say(rooms, late, { kind: 'join', code, version: '1.0.0' });
    expect(late.inbox).toEqual([{ kind: 'error', reason: 'notFound' }]);
    // The guest is still seated: a fwd is not refused (dropped, no host), a leave is accepted.
    const before = guest.inbox.length;
    say(rooms, guest, { kind: 'fwd', data: { kind: 'back' } });
    expect(guest.inbox).toHaveLength(before);
    expect(rooms.size()).toBe(1);
    say(rooms, guest, { kind: 'leave' });
    expect(guest.inbox).toHaveLength(before);
    expect(rooms.size()).toBe(0);
  });

  it('sends closed when the host connection closes', () => {
    const rooms = table();
    const { host, guest } = pair(rooms);
    rooms.close(host);
    expect(guest.inbox.at(-1)).toEqual({ kind: 'closed' });
  });

  it('frees the seat of a guest who leaves for a new guest', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    rooms.close(guest);
    expect(host.inbox.at(-1)).toEqual({ kind: 'left', player: 1 });
    const next = conn();
    rooms.open(next);
    say(rooms, next, { kind: 'join', code, version: '1.0.0' });
    expect(next.inbox).toEqual([{ kind: 'joined', code, player: 1, present: [0, 1] }]);
    expect(host.inbox.at(-1)).toEqual({ kind: 'arrived', player: 1 });
  });

  it('holds no room once both have left', () => {
    const rooms = table();
    const { host, guest } = pair(rooms);
    const solo = conn();
    rooms.open(solo);
    say(rooms, solo, { kind: 'create', version: '1.0.0' });
    expect(rooms.size()).toBe(2);
    say(rooms, guest, { kind: 'leave' });
    rooms.close(host);
    rooms.close(solo);
    expect(rooms.size()).toBe(0);
  });

  it('redraws a code that is in use', () => {
    // Always the same letters first: the second room must get another code.
    const draws = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1];
    const rooms = createRooms(() => draws.shift() ?? 2);
    const a = conn();
    const b = conn();
    rooms.open(a);
    rooms.open(b);
    say(rooms, a, { kind: 'create', version: '1' });
    say(rooms, b, { kind: 'create', version: '1' });
    expect(a.inbox).toEqual([{ kind: 'created', code: 'AAAA', player: 0 }]);
    expect(b.inbox).toEqual([{ kind: 'created', code: 'BBBB', player: 0 }]);
  });
});
