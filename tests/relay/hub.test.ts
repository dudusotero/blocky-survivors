import { describe, expect, it } from 'vitest';
import { BEAT_MS, createHub } from '../../relay/hub';
import { SILENCE_MS, createRooms, type Connection } from '../../relay/rooms';

// specs/023-relay-online data-model.md "Relay hub", research.md R5: the Worker's beat comes from
// incoming frames, never from a timer.

interface TestConn extends Connection {
  readonly inbox: { kind: string }[];
  closed: boolean;
}

function conn(): TestConn {
  const inbox: { kind: string }[] = [];
  return {
    inbox,
    closed: false,
    send(text) {
      inbox.push(JSON.parse(text) as { kind: string });
    },
    close() {
      this.closed = true;
    },
  };
}

function setup() {
  let next = 0;
  const hub = createHub(
    createRooms((n) => {
      next += 1;
      return next % n;
    }),
  );
  return hub;
}

const alives = (c: TestConn) => c.inbox.filter((m) => m.kind === 'alive').length;
const say = (message: object) => JSON.stringify(message);

describe('relay hub', () => {
  it('hands frames to the room table', () => {
    const hub = setup();
    const host = conn();
    const guest = conn();
    expect(hub.open(host, 0)).toBe(true);
    expect(hub.open(guest, 0)).toBe(true);
    hub.frame(host, say({ kind: 'create', version: '1' }), 0);
    const created = host.inbox.find((m) => m.kind === 'created') as unknown as { code: string };
    hub.frame(guest, say({ kind: 'join', code: created.code, version: '1' }), 10);
    expect(guest.inbox.some((m) => m.kind === 'joined')).toBe(true);
    hub.frame(host, say({ kind: 'fwd', data: { kind: 'hi' } }), 20);
    expect(guest.inbox.at(-1)).toEqual({ kind: 'fwd', from: 0, data: { kind: 'hi' } });
  });

  it('beats on a frame at least a second after the last beat, to every open connection', () => {
    const hub = setup();
    const a = conn();
    const b = conn();
    hub.open(a, 0);
    hub.open(b, 0);
    hub.frame(a, say({ kind: 'alive' }), 0);
    expect([alives(a), alives(b)]).toEqual([1, 1]);
    hub.frame(a, say({ kind: 'alive' }), BEAT_MS - 1);
    expect([alives(a), alives(b)]).toEqual([1, 1]);
    hub.frame(b, say({ kind: 'alive' }), BEAT_MS);
    expect([alives(a), alives(b)]).toEqual([2, 2]);
    hub.close(b, BEAT_MS + 10);
    hub.frame(a, say({ kind: 'alive' }), 2 * BEAT_MS);
    expect([alives(a), alives(b)]).toEqual([3, 2]);
  });

  it('never beats without frames', () => {
    const hub = setup();
    const a = conn();
    hub.open(a, 0);
    hub.open(conn(), 60000);
    hub.close(a, 120000);
    expect(alives(a)).toBe(0);
  });

  it('counts silence only at a beat: a seated connection silent 5 s is gone at the next one', () => {
    const hub = setup();
    const host = conn();
    const other = conn();
    hub.open(host, 0);
    hub.open(other, 0);
    hub.frame(host, say({ kind: 'create', version: '1' }), 0);
    // `other` is in no room, so it is never gone for silence; its frames drive the beat.
    hub.frame(other, say({ kind: 'alive' }), 4500);
    expect(host.closed).toBe(false);
    // Silent over 5 s, but the frame comes less than a second after the last beat: no count yet.
    hub.frame(other, say({ kind: 'alive' }), SILENCE_MS + 200);
    expect(host.closed).toBe(false);
    hub.frame(other, say({ kind: 'alive' }), 4500 + BEAT_MS);
    expect(host.closed).toBe(true);
    // A closed connection hears no more beats.
    const before = alives(host);
    hub.frame(other, say({ kind: 'alive' }), SILENCE_MS + 2000);
    expect(alives(host)).toBe(before);
    expect(alives(other)).toBeGreaterThan(0);
  });
});
