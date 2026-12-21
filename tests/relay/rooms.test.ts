import { describe, expect, it } from 'vitest';
import { createHub } from '../../relay/hub';
import {
  MAX_CONNECTIONS,
  MAX_FRAMES_PER_SECOND,
  MAX_MESSAGE_BYTES,
  MAX_ROOMS,
  createRooms,
  type Connection,
  type Rooms,
} from '../../relay/rooms';

// specs/021-online-coop SC-002, contracts/relay-protocol.md, research.md R2, with the changes of
// specs/022-coop-revive-four SC-002 (four seats, broadcast, room phase) and of
// specs/033-open-rooms (the silence rule, the mark, the switch, the list, the seats of open rooms).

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

/** A room table for many rooms: the counter repeats codes after a few, a small LCG does not. */
function manyCodes(): Rooms {
  let seed = 1;
  return createRooms((n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  });
}

function say(rooms: Rooms, from: Connection, message: object, now = 0): void {
  rooms.receive(from, JSON.stringify(message), now);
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

  it('counts a silent player gone 5 s after a question that counts, within 7 s of its last message', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms);
    const third = conn();
    rooms.open(third, 0);
    say(rooms, third, { kind: 'join', code, version: '1.0.0' });
    say(rooms, host, { kind: 'begin' });
    rooms.receive(guest, JSON.stringify({ kind: 'fwd', data: { kind: 'resume' } }), 1001);
    const beat = (now: number) => {
      rooms.heard(host, now - 10);
      rooms.heard(third, now - 10);
      rooms.beat(now);
    };
    // The question at 2 s comes 999 ms after the guest's message, so it does not count; the one at
    // 3 s does.
    for (let now = 2000; now <= 7000; now += 1000) beat(now);
    expect(guest.closed).toBe(false);
    beat(8000);
    expect(guest.closed).toBe(true);
    for (const other of [host, third]) {
      expect(other.inbox.filter((m) => (m as { kind: string }).kind !== 'alive').slice(-2)).toEqual(
        [
          { kind: 'fwd', from: 1, data: { kind: 'resume' } },
          { kind: 'gone', player: 1 },
        ],
      );
    }
    // Anything still arriving on the gone connection is ignored.
    const before = host.inbox.length;
    rooms.receive(guest, JSON.stringify({ kind: 'fwd', data: { kind: 'back' } }), 8100);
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
      { kind: 'gone', player: 2 },
    ]);
    expect(guest.inbox.at(-1)).toEqual({ kind: 'gone', player: 2 });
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
    rooms.receive(host, frame(1025), 0);
    expect(host.inbox.at(-1)).toEqual({ kind: 'error', reason: 'tooLarge' });
    expect(guest.inbox).toHaveLength(before);
    rooms.receive(host, frame(1024), 0);
    expect(guest.inbox).toHaveLength(before + 1);
  });

  it('answers a bad frame with bad', () => {
    const rooms = table();
    const lone = conn();
    rooms.open(lone);
    rooms.receive(lone, 'not json', 0);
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

describe('held seats and the state message (specs/022-coop-revive-four SC-002)', () => {
  const V = '1.0.0';

  /** Four players in a run started at time 0. */
  function four(rooms: Rooms) {
    const { host, guest, code } = pair(rooms, V);
    const third = conn();
    const fourth = conn();
    for (const c of [third, fourth]) {
      rooms.open(c, 0);
      say(rooms, c, { kind: 'join', code, version: V });
    }
    say(rooms, host, { kind: 'begin' });
    return { code, all: [host, guest, third, fourth] as const };
  }

  function rejoin(rooms: Rooms, code: string, now: number, seat?: number): TestConn {
    const page = conn();
    rooms.open(page, now);
    rooms.receive(page, JSON.stringify({ kind: 'join', code, version: V, seat }), now);
    return page;
  }

  it('holds a gone seat 60 s and gives it back to a join naming it', () => {
    const rooms = table();
    const { code, all } = four(rooms);
    rooms.close(all[1], 1000);
    rooms.close(all[2], 1000);
    const back = rejoin(rooms, code, 30000, 2);
    expect(back.inbox).toEqual([
      { kind: 'joined', code, player: 2, present: [0, 2, 3], rejoin: true },
    ]);
    expect(all[0].inbox.at(-1)).toEqual({ kind: 'returned', player: 2 });
    expect(all[3].inbox.at(-1)).toEqual({ kind: 'returned', player: 2 });
  });

  it('gives the lowest held seat to a join naming none (a reloaded page)', () => {
    const rooms = table();
    const { code, all } = four(rooms);
    rooms.close(all[3], 1000);
    rooms.close(all[1], 2000);
    const back = rejoin(rooms, code, 3000);
    expect(back.inbox[0]).toMatchObject({ kind: 'joined', player: 1, rejoin: true });
    // A seat named but not held: never another player's.
    const started = [{ kind: 'error', reason: 'started' }];
    expect(rejoin(rooms, code, 3000, 2).inbox).toEqual(started);
    const other = rejoin(rooms, code, 3000);
    expect(other.inbox[0]).toMatchObject({ kind: 'joined', player: 3, rejoin: true });
    // No held seat left: started.
    expect(rejoin(rooms, code, 3000).inbox).toEqual(started);
  });

  it('sends left once a held seat expires after 60 s, and frees it', () => {
    const rooms = table();
    const { code, all } = four(rooms);
    rooms.close(all[2], 1000);
    for (const c of [all[0], all[1], all[3]]) rooms.heard(c, 60500);
    rooms.tick(60999);
    expect(all[0].inbox.at(-1)).toEqual({ kind: 'gone', player: 2 });
    for (const c of [all[0], all[1], all[3]]) rooms.heard(c, 61000);
    rooms.tick(61000);
    expect(all[0].inbox.at(-1)).toEqual({ kind: 'left', player: 2 });
    expect(all[3].inbox.at(-1)).toEqual({ kind: 'left', player: 2 });
    expect(rejoin(rooms, code, 61000, 2).inbox).toEqual([{ kind: 'error', reason: 'started' }]);
  });

  it('answers ended to a held seat after the run ended, and with nobody present', () => {
    const rooms = table();
    const { code, all } = four(rooms);
    rooms.close(all[3], 1000);
    say(rooms, all[0], { kind: 'over' });
    expect(rejoin(rooms, code, 2000, 3).inbox).toEqual([{ kind: 'error', reason: 'ended' }]);
    expect(all[0].inbox.at(-1)).toEqual({ kind: 'left', player: 3 });

    const other = table();
    const room = four(other);
    for (const c of room.all) other.close(c, 1000);
    expect(other.size()).toBe(1);
    expect(rejoin(other, room.code, 2000).inbox).toEqual([{ kind: 'error', reason: 'ended' }]);
    expect(other.size()).toBe(0);
    // Nothing held once the room closed.
    expect(rejoin(other, room.code, 2000).inbox).toEqual([{ kind: 'error', reason: 'notFound' }]);
  });

  it('closes the room once every seat is empty and no seat is held', () => {
    const rooms = table();
    const { all } = four(rooms);
    for (const c of all) rooms.close(c, 1000);
    rooms.tick(61000);
    expect(rooms.size()).toBe(0);
  });

  it('forwards a 256 KB state to the rejoined seat only, once', () => {
    const rooms = table();
    const { code, all } = four(rooms);
    rooms.close(all[2], 1000);
    const back = rejoin(rooms, code, 2000, 2);
    const head = JSON.stringify({ kind: 'state', to: 2, data: { step: 9, hash: 1, state: '' } });
    const state = 'x'.repeat(262144 - head.length);
    const frame = head.replace('"state":""', `"state":"${state}"`);
    expect(new TextEncoder().encode(frame).length).toBe(262144);
    const before = all.map((c) => c.inbox.length);
    rooms.receive(all[0], frame, 2100);
    expect(back.inbox.at(-1)).toEqual({ kind: 'state', data: { step: 9, hash: 1, state } });
    expect(all.map((c) => c.inbox.length)).toEqual(before);
    // A second one is dropped silently, and so is one to a seat that did not rejoin.
    const sent = all[0].inbox.length;
    rooms.receive(all[0], frame, 2200);
    say(rooms, all[0], { kind: 'state', to: 3, data: { step: 9, hash: 1, state: '' } });
    expect(all[0].inbox.length).toBe(sent);
    expect(back.inbox.filter((m) => (m as { kind: string }).kind === 'state')).toHaveLength(1);
    expect(all[3].inbox.at(-1)).not.toMatchObject({ kind: 'state' });
    // Over 256 KB in UTF-8 but not in characters: tooLarge, and the connection stays.
    rooms.receive(all[0], frame.replace('"state":"x', '"state":"\u00e9'), 2300);
    expect(all[0].inbox.at(-1)).toEqual({ kind: 'error', reason: 'tooLarge' });
    expect(all[0].closed).toBe(false);
  });

  it('closes a connection whose frame has more characters than the state limit', () => {
    const rooms = table();
    const { all } = four(rooms);
    const sent = all[1].inbox.length;
    rooms.receive(all[0], 'x'.repeat(300000), 2000);
    expect(all[0].closed).toBe(true);
    expect(all[0].inbox.at(-1)).not.toEqual({ kind: 'error', reason: 'tooLarge' });
    expect(all[1].inbox.slice(sent)).toEqual([{ kind: 'gone', player: 0 }]);
  });

  it('drops a state for a rejoining seat that went gone again, without an error to the sender', () => {
    const rooms = table();
    const { code, all } = four(rooms);
    rooms.close(all[2], 1000);
    const back = rejoin(rooms, code, 2000, 2);
    rooms.close(back, 2050);
    const before = all[0].inbox.length;
    say(rooms, all[0], { kind: 'state', to: 2, data: { step: 9, hash: 1, state: '' } });
    expect(all[0].inbox.slice(before)).toEqual([]);
    expect(back.inbox.at(-1)).not.toMatchObject({ kind: 'state' });
  });

  // specs/036-quick-returns-three FR-001, FR-006, contracts/relay-protocol.md.
  it('passes only the run counted after the latest notice of a return, also at the same step', () => {
    const rooms = table();
    const { code, all } = four(rooms);
    const data = { step: 9, hash: 1, state: '' };
    rooms.close(all[1], 1000);
    // Lost again before the run built after the first notice arrives.
    rooms.close(rejoin(rooms, code, 2000, 1), 2001);
    const back = rejoin(rooms, code, 2100, 1);
    const sent = all[0].inbox.length;
    say(rooms, all[0], { kind: 'state', to: 1, data, seen: 1 }, 2200);
    expect(back.inbox.at(-1)).not.toMatchObject({ kind: 'state' });
    // A count the relay never reached is no run either.
    say(rooms, all[0], { kind: 'state', to: 1, data, seen: 3 }, 2200);
    expect(back.inbox.at(-1)).not.toMatchObject({ kind: 'state' });
    expect(all[0].inbox.length).toBe(sent);
    say(rooms, all[0], { kind: 'state', to: 1, data, seen: 2 }, 2200);
    expect(back.inbox.at(-1)).toEqual({ kind: 'state', data });
  });

  it.each([1.5, -1, '2', null])(
    'takes a count of %j as none: the step rule decides, and no error is sent',
    (seen) => {
      const rooms = table();
      const { code, all } = four(rooms);
      rooms.close(all[1], 1000);
      const first = rejoin(rooms, code, 2000, 1);
      say(rooms, all[0], { kind: 'fwd', data: { kind: 'rejoinAt', player: 1, step: 9 } }, 2000);
      rooms.close(first, 2001);
      const back = rejoin(rooms, code, 2100, 1);
      const sent = all[0].inbox.length;
      // The run for the earlier return (step 9) is refused by the step rule.
      say(rooms, all[0], { kind: 'state', to: 1, data: { step: 9 }, seen }, 2200);
      expect(back.inbox.at(-1)).not.toMatchObject({ kind: 'state' });
      // A run for a step not named before the return passes, whatever the count.
      say(rooms, all[0], { kind: 'state', to: 1, data: { step: 12 }, seen }, 2200);
      expect(back.inbox.at(-1)).toEqual({ kind: 'state', data: { step: 12 } });
      expect(all[0].inbox.length).toBe(sent);
    },
  );

  it('answers any other frame over 1 KB with tooLarge', () => {
    const rooms = table();
    const { all } = four(rooms);
    const text = JSON.stringify({ kind: 'fwd', data: { kind: 'resume', pad: 'x'.repeat(900) } });
    const padded = text.slice(0, -2) + ' '.repeat(1025 - text.length) + '}}';
    expect(padded.length).toBe(1025);
    rooms.receive(all[1], padded, 0);
    expect(all[1].inbox.at(-1)).toEqual({ kind: 'error', reason: 'tooLarge' });
    expect(all[0].inbox.at(-1)).not.toMatchObject({ kind: 'fwd' });
  });
});

// specs/023-relay-online SC-001, data-model.md "Relay room table", research.md R4.
describe('relay limits', () => {
  const V = '1.0.0';
  it('closes the oldest connection without a seat for the 101st, never one in a room', () => {
    const rooms = table();
    const { host, guest } = pair(rooms);
    const idle = Array.from({ length: MAX_CONNECTIONS - 2 }, () => conn());
    for (const c of idle) expect(rooms.open(c, 0)).toBe(true);
    const extra = conn();
    expect(rooms.open(extra, 10)).toBe(true);
    expect([host, guest, ...idle].filter((c) => c.closed)).toEqual([idle[0]]);
    say(rooms, idle[0]!, { kind: 'create', version: V }, 10);
    expect(idle[0]!.inbox).toEqual([]);
    say(rooms, extra, { kind: 'create', version: V }, 10);
    expect(extra.inbox[0]).toMatchObject({ kind: 'created' });
  });

  it('refuses the 101st connection while all 100 hold seats, and admits one again after a close', () => {
    const rooms = manyCodes();
    const all: TestConn[] = [];
    while (all.length < MAX_CONNECTIONS) {
      const { host, guest, code } = pair(rooms, V);
      all.push(host, guest, joiner(rooms, code), joiner(rooms, code));
    }
    const extra = conn();
    expect(rooms.open(extra, 0)).toBe(false);
    // Refused means nothing kept: its frames are ignored.
    rooms.receive(extra, JSON.stringify({ kind: 'create', version: V }), 0);
    expect(extra.inbox).toEqual([]);
    expect(all.filter((c) => c.closed)).toEqual([]);
    rooms.close(all[0]!, 10);
    expect(rooms.open(extra, 10)).toBe(true);
  });

  it('closes the connection of a create while 25 rooms live', () => {
    const rooms = manyCodes();
    for (let i = 0; i < MAX_ROOMS; i += 1) {
      const host = conn();
      rooms.open(host, 0);
      say(rooms, host, { kind: 'create', version: V });
      expect(host.inbox[0]).toMatchObject({ kind: 'created' });
    }
    expect(rooms.size()).toBe(MAX_ROOMS);
    const late = conn();
    rooms.open(late, 0);
    say(rooms, late, { kind: 'create', version: V });
    expect(late.closed).toBe(true);
    expect(late.inbox).toEqual([]);
    expect(rooms.size()).toBe(MAX_ROOMS);
  });

  it('does not count rooms whose held seats expired before a create, without a tick between', () => {
    const rooms = manyCodes();
    // 25 rooms in a run, each with its only seat held from 1 s on (until 61 s).
    for (let i = 0; i < MAX_ROOMS; i += 1) {
      const host = conn();
      rooms.open(host, 0);
      say(rooms, host, { kind: 'create', version: V });
      say(rooms, host, { kind: 'begin' });
      rooms.close(host, 1000);
    }
    expect(rooms.size()).toBe(MAX_ROOMS);
    // A quiet spell: no frame and no tick until 62 s.
    const late = conn();
    rooms.open(late, 62000);
    say(rooms, late, { kind: 'create', version: V }, 62000);
    expect(late.closed).toBe(false);
    expect(late.inbox[0]).toMatchObject({ kind: 'created' });
    expect(rooms.size()).toBe(1);
  });

  it('closes the 61st frame within one second, not 61 frames spread over more', () => {
    const rooms = table();
    const fast = conn();
    rooms.open(fast, 0);
    // 60 frames within one second keep the connection.
    for (let i = 0; i < MAX_FRAMES_PER_SECOND; i += 1) say(rooms, fast, { kind: 'alive' }, i * 16);
    expect(fast.closed).toBe(false);
    say(rooms, fast, { kind: 'alive' }, 999);
    expect(fast.closed).toBe(true);

    const steady = conn();
    rooms.open(steady, 0);
    for (let i = 0; i <= MAX_FRAMES_PER_SECOND; i += 1)
      say(rooms, steady, { kind: 'alive' }, i * 17);
    // The 61st frame comes 1020 ms after the first.
    expect(steady.closed).toBe(false);
  });
});

// specs/033-open-rooms contracts/relay-protocol.md, data-model.md "Relay room table".
const V = '1.0.0';
const SITE = 'game.test';

/** A page that knows open rooms joins `code`; returns its connection. */
function joiner(rooms: Rooms, code: string, extra: object = { site: SITE }): TestConn {
  const page = conn();
  rooms.open(page);
  say(rooms, page, { kind: 'join', code, version: V, ...extra });
  return page;
}

/** A room created by a page that knows open rooms, opened to everyone unless `open` is false. */
function openRoom(rooms: Rooms, open = true, version = V, site = SITE) {
  const host = conn();
  rooms.open(host);
  say(rooms, host, { kind: 'create', version, site });
  if (open) say(rooms, host, { kind: 'open', open: true });
  return { host, code: (host.inbox[0] as { code: string }).code };
}

describe('the switch of an open room (specs/033-open-rooms FR-002, FR-003)', () => {
  it('belongs to the host, reaches the others and is kept for the next run', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms, false);
    expect(host.inbox).toEqual([{ kind: 'created', code, player: 0, open: false }]);
    const guest = joiner(rooms, code);
    expect(guest.inbox).toEqual([
      { kind: 'joined', code, player: 1, present: [0, 1], open: false },
    ]);
    const bad = { kind: 'error', reason: 'bad' };
    say(rooms, guest, { kind: 'open', open: true });
    expect(guest.inbox.at(-1)).toEqual(bad);
    say(rooms, host, { kind: 'open', open: true });
    expect(guest.inbox.at(-1)).toEqual({ kind: 'open', open: true });
    expect(host.inbox.at(-1)).toEqual({ kind: 'arrived', player: 1 });
    expect(joiner(rooms, code).inbox[0]).toMatchObject({ kind: 'joined', player: 2, open: true });
    // Ignored during a run, without an answer; the room is open again after it.
    say(rooms, host, { kind: 'begin' });
    const before = [host.inbox.length, guest.inbox.length];
    say(rooms, host, { kind: 'open', open: false });
    expect([host.inbox.length, guest.inbox.length]).toEqual(before);
    say(rooms, guest, { kind: 'over' });
    expect(joiner(rooms, code).inbox[0]).toMatchObject({ kind: 'joined', player: 3, open: true });
  });

  it('lets only the players whom begin names end the run; without names everybody (T038)', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms);
    const [second, third] = [joiner(rooms, code), joiner(rooms, code)];
    const running = (): boolean => {
      const late = joiner(rooms, code);
      const { kind } = late.inbox[0] as { kind: string };
      const started = kind === 'error';
      if (!started) say(rooms, late, { kind: 'leave' });
      return started;
    };
    say(rooms, host, { kind: 'begin', present: [0, 1] });
    const before = third.inbox.length;
    say(rooms, third, { kind: 'over' });
    expect(running()).toBe(true);
    expect(third.inbox).toHaveLength(before);
    say(rooms, second, { kind: 'over' });
    expect(running()).toBe(false);
    // The names count for one run.
    say(rooms, host, { kind: 'begin' });
    expect(running()).toBe(true);
    say(rooms, third, { kind: 'over' });
    expect(running()).toBe(false);
    say(rooms, host, { kind: 'begin', present: [0, 4] });
    expect(host.inbox.at(-1)).toEqual({ kind: 'error', reason: 'bad' });
    expect(running()).toBe(false);
  });

  it('refuses a site over 64 characters and an open that is not a boolean with bad', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms, false);
    const bad = { kind: 'error', reason: 'bad' };
    say(rooms, host, { kind: 'open', open: 1 });
    expect(host.inbox.at(-1)).toEqual(bad);
    expect(joiner(rooms, code, { site: 'x'.repeat(65) }).inbox).toEqual([bad]);
    expect(joiner(rooms, code, { site: 'x'.repeat(64) }).inbox[0]).toMatchObject({ open: false });
  });
});

describe('the list of open rooms (specs/033-open-rooms FR-003)', () => {
  /** What a page on the menu that asks at `now` is answered. */
  function listed(rooms: Rooms, now = 0, version = V, site = SITE): unknown {
    const reader = conn();
    rooms.open(reader, now);
    say(rooms, reader, { kind: 'list', version, site }, now);
    rooms.close(reader, now);
    expect(reader.inbox).toHaveLength(1);
    return (reader.inbox[0] as { list: unknown }).list;
  }

  it('has a room exactly while a join would get into it', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms, false);
    const row = (players: number) => [{ code, players }];
    expect(listed(rooms)).toEqual([]);
    say(rooms, host, { kind: 'open', open: true });
    expect(listed(rooms)).toEqual(row(1));
    const guests = [1, 2, 3].map(() => joiner(rooms, code));
    // Full.
    expect(listed(rooms)).toEqual([]);
    say(rooms, guests[2]!, { kind: 'leave' });
    expect(listed(rooms)).toEqual(row(3));
    // Running, also while the host is gone and its seat is held.
    say(rooms, host, { kind: 'begin' });
    expect(listed(rooms)).toEqual([]);
    rooms.close(guests[1]!);
    // The run is over: the gone player's held seat is not free, the fourth one is.
    say(rooms, guests[0]!, { kind: 'over' });
    expect(listed(rooms)).toEqual(row(2));
    const fourth = joiner(rooms, code);
    expect(fourth.inbox[0]).toMatchObject({ kind: 'joined', player: 3 });
    expect(listed(rooms)).toEqual([]);
    say(rooms, fourth, { kind: 'leave' });
    // The host loses the connection on the room screen.
    rooms.close(host);
    expect(listed(rooms)).toEqual([]);
  });

  it('never has a room again whose host was out when its run ended', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms);
    const guest = joiner(rooms, code);
    say(rooms, host, { kind: 'begin' });
    rooms.close(host);
    expect(listed(rooms)).toEqual([]);
    say(rooms, guest, { kind: 'over' });
    expect(listed(rooms)).toEqual([]);
    expect(joiner(rooms, code).inbox).toEqual([{ kind: 'error', reason: 'notFound' }]);
  });

  it("has only rooms of the asker's version and site, and is refused inside a room", () => {
    const rooms = table();
    const { host, code } = openRoom(rooms);
    expect(listed(rooms, 0, '1.0.1')).toEqual([]);
    expect(listed(rooms, 0, V, 'pr-1.test')).toEqual([]);
    expect(listed(rooms)).toEqual([{ code, players: 1 }]);
    say(rooms, host, { kind: 'list', version: V, site: SITE });
    expect(host.inbox.at(-1)).toEqual({ kind: 'error', reason: 'bad' });
    const page = conn();
    rooms.open(page);
    say(rooms, page, { kind: 'list', version: V });
    expect(page.inbox).toEqual([{ kind: 'error', reason: 'bad' }]);
  });

  it('puts the fullest rooms first, then the oldest, and 25 of them stay under 1 KB', () => {
    const rooms = manyCodes();
    const codes = Array.from({ length: MAX_ROOMS }, () => openRoom(rooms).code);
    joiner(rooms, codes[3]!);
    joiner(rooms, codes[7]!);
    joiner(rooms, codes[7]!);
    const list = listed(rooms) as { code: string }[];
    expect(list.slice(0, 2)).toEqual([
      { code: codes[7], players: 3 },
      { code: codes[3], players: 2 },
    ]);
    expect(list.slice(2).map(({ code }) => code)).toEqual(
      codes.filter((_, i) => i !== 3 && i !== 7),
    );
    expect(JSON.stringify({ kind: 'rooms', list }).length).toBeLessThan(MAX_MESSAGE_BYTES);
  });

  it('loses a host whose network died on the second answer 8 s later, never one that answers', () => {
    // Only the reader's questions, every 4 s, drive the beat, as in the relay Worker.
    const hub = createHub(table());
    const openHost = () => {
      const host = conn();
      hub.open(host, 0);
      hub.frame(host, JSON.stringify({ kind: 'create', version: V, site: SITE }), 0);
      hub.frame(host, JSON.stringify({ kind: 'open', open: true }), 0);
      return { host, code: (host.inbox[0] as { code: string }).code };
    };
    const quiet = openHost();
    const dead = openHost();
    const reader = conn();
    hub.open(reader, 900);
    const menu = conn();
    hub.open(menu, 900);
    const seen: string[][] = [];
    for (let now = 900; now <= 100_900; now += 4000) {
      hub.frame(reader, JSON.stringify({ kind: 'list', version: V, site: SITE }), now);
      const answer = reader.inbox.findLast((m) => (m as { kind: string }).kind === 'rooms');
      seen.push((answer as { list: { code: string }[] }).list.map(({ code }) => code));
      // A page leaves the question unanswered that comes within 1 s of its own last message, so the
      // first one, at 0.9 s, does not count.
      if (now > 1000) hub.frame(quiet.host, JSON.stringify({ kind: 'alive' }), now);
    }
    // The question that counts comes with the second answer; two answers later the dead host is off.
    expect(seen.slice(0, 3)).toEqual(Array(3).fill([quiet.code, dead.code]));
    expect(seen.slice(3)).toEqual(Array(23).fill([quiet.code]));
    // Without a seat, never answering closes nothing.
    expect([dead.host.closed, menu.closed]).toEqual([true, false]);
  });
});

describe("the seats during an open room's run (specs/033-open-rooms FR-003)", () => {
  it.each([true, false])('open %s: who gets a held seat', (open) => {
    const rooms = table();
    const { host, code } = openRoom(rooms, open);
    const guests = [1, 2].map(() => joiner(rooms, code));
    say(rooms, host, { kind: 'begin' });
    for (const guest of guests) rooms.close(guest);
    const started = [{ kind: 'error', reason: 'started' }];
    const back = (player: number, present: number[]) => [
      { kind: 'joined', code, player, present, rejoin: true, open },
    ];
    expect(joiner(rooms, code, { site: SITE, seat: 2 }).inbox).toEqual(back(2, [0, 2]));
    if (open) {
      // Naming none, a connected seat or a free one.
      for (const seat of [undefined, 2, 3]) {
        expect(joiner(rooms, code, { site: SITE, seat }).inbox).toEqual(started);
      }
      expect(joiner(rooms, code, { site: SITE, seat: 1 }).inbox).toEqual(back(1, [0, 1, 2]));
    } else {
      expect(joiner(rooms, code).inbox).toEqual(back(1, [0, 1, 2]));
    }
    expect(joiner(rooms, code).inbox).toEqual(started);
  });
});

describe('the answer to a returned player (specs/033-open-rooms research.md R9)', () => {
  it('is asked of the next page when the one that was to give it is lost, and only then', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms, false);
    const [second, third, fourth] = [1, 2, 3].map(() => joiner(rooms, code)) as [
      TestConn,
      TestConn,
      TestConn,
    ];
    say(rooms, host, { kind: 'begin' });
    rooms.close(third);
    const back = joiner(rooms, code, { site: SITE, seat: 2 });
    const returned = { kind: 'returned', player: 2 };
    expect(fourth.inbox.at(-1)).toEqual(returned);
    // The host was to answer: the others are asked again, whether it is gone or has left.
    rooms.close(host);
    expect(second.inbox.slice(-2)).toEqual([{ kind: 'gone', player: 0 }, returned]);
    expect(fourth.inbox.slice(-2)).toEqual([{ kind: 'gone', player: 0 }, returned]);
    expect(back.inbox.at(-1)).toEqual({ kind: 'gone', player: 0 });
    say(rooms, second, { kind: 'leave' });
    expect(fourth.inbox.slice(-2)).toEqual([{ kind: 'left', player: 1 }, returned]);
    // The fourth was asked last: a lower id that came back since does not change who was to answer.
    const first = joiner(rooms, code, { site: SITE, seat: 0 });
    say(rooms, fourth, { kind: 'leave' });
    expect(first.inbox.slice(-2)).toEqual([{ kind: 'left', player: 3 }, returned]);
  });

  it('is not asked again when a lower id that came back later is lost again', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms, false);
    const [second, third] = [1, 2].map(() => joiner(rooms, code)) as [TestConn, TestConn];
    say(rooms, host, { kind: 'begin' });
    rooms.close(host);
    rooms.close(second);
    // The third, who never lost its connection, is asked for the second and is still to answer it.
    joiner(rooms, code, { site: SITE, seat: 1 });
    const first = joiner(rooms, code, { site: SITE, seat: 0 });
    rooms.close(first);
    expect(third.inbox.slice(-3)).toEqual([
      { kind: 'returned', player: 1 },
      // The second, the lowest other id, waits for the run itself.
      { kind: 'returned', player: 0, namer: 2 },
      { kind: 'gone', player: 0 },
    ]);
  });

  it.each([
    { name: 'names the page that has the run when the lowest id waits for it too', site: SITE },
    { name: 'names nobody in a room with a page from before this', site: undefined },
  ])('$name (T037)', ({ site }) => {
    const rooms = table();
    const { host, code } = openRoom(rooms, false);
    const second = joiner(rooms, code);
    const third = joiner(rooms, code, { site });
    say(rooms, host, { kind: 'begin' });
    rooms.close(host);
    rooms.close(second);
    const first = joiner(rooms, code, { site: SITE, seat: 0 });
    expect(third.inbox.at(-1)).toEqual({ kind: 'returned', player: 0 });
    joiner(rooms, code, { site: SITE, seat: 1 });
    const returned = { kind: 'returned', player: 1, ...(site === undefined ? {} : { namer: 2 }) };
    expect([first.inbox.at(-1), third.inbox.at(-1)]).toEqual([returned, returned]);
  });

  it('is not asked again once the returned player has the run', () => {
    const rooms = table();
    const { host, code } = openRoom(rooms, false);
    const [second, third] = [1, 2].map(() => joiner(rooms, code)) as [TestConn, TestConn];
    say(rooms, host, { kind: 'begin' });
    rooms.close(second);
    joiner(rooms, code, { site: SITE, seat: 1 });
    say(rooms, host, { kind: 'state', to: 1, data: {} });
    rooms.close(host);
    expect(third.inbox.at(-1)).toEqual({ kind: 'gone', player: 0 });
  });
});

describe('a page from before open rooms (specs/033-open-rooms contracts/relay-protocol.md)', () => {
  it.each([
    ['alone with pages like it', {}],
    ['in a room with pages that know open rooms', { site: SITE }],
  ])('gets the messages and fields of v0.26.0: %s', (_name, others) => {
    const rooms = table();
    const marked = 'site' in others;
    const host = conn();
    rooms.open(host);
    say(rooms, host, { kind: 'create', version: V, ...others });
    const { code } = host.inbox[0] as { code: string };
    const old = joiner(rooms, code, {});
    const third = joiner(rooms, code, others);
    if (marked) {
      for (const open of [true, false, true]) say(rooms, host, { kind: 'open', open });
      expect(third.inbox.at(-1)).toEqual({ kind: 'open', open: true });
    }
    rooms.beat(500);
    say(rooms, host, { kind: 'fwd', data: { kind: 'resume' } }, 600);
    say(rooms, host, { kind: 'begin' }, 600);
    expect(old.inbox).toEqual([
      { kind: 'joined', code, player: 1, present: [0, 1] },
      { kind: 'arrived', player: 2 },
      { kind: 'alive' },
      { kind: 'fwd', from: 0, data: { kind: 'resume' } },
    ]);
    rooms.close(old, 1000);
    const back = joiner(rooms, code, { seat: 1 });
    say(rooms, host, { kind: 'state', to: 1, data: { step: 9 } }, 1100);
    rooms.close(third, 1200);
    joiner(rooms, code, { ...others, seat: 2 });
    say(rooms, host, { kind: 'over' }, 1300);
    say(rooms, host, { kind: 'open', open: false }, 1400);
    say(rooms, host, { kind: 'leave' }, 1500);
    expect(back.inbox).toEqual([
      { kind: 'joined', code, player: 1, present: [0, 1, 2], rejoin: true },
      { kind: 'state', data: { step: 9 } },
      { kind: 'gone', player: 2 },
      { kind: 'returned', player: 2 },
      { kind: 'closed' },
    ]);
  });

  it('creates a room as before, which nobody finds in the list', () => {
    const rooms = table();
    const { host, guest, code } = pair(rooms, V);
    expect(host.inbox).toEqual([
      { kind: 'created', code, player: 0 },
      { kind: 'arrived', player: 1 },
    ]);
    expect(guest.inbox).toEqual([{ kind: 'joined', code, player: 1, present: [0, 1] }]);
    const reader = conn();
    rooms.open(reader);
    say(rooms, reader, { kind: 'list', version: V, site: SITE });
    expect(reader.inbox).toEqual([{ kind: 'rooms', list: [] }]);
  });
});
