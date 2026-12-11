import { describe, expect, it } from 'vitest';
import { createAndJoin, createHarness, dropConnection, runSteps, startRun } from './harness';

// specs/021-online-coop data-model.md "Coop service": one create or join at a time.

describe('coop service', () => {
  it('opens one room on a double create, without Connection lost', () => {
    const h = createHarness();
    h.host.coop.createRoom();
    h.host.coop.createRoom();
    h.host.coop.joinRoom('ABCD');
    h.pump();
    const view = h.host.coop.view();
    expect(view.role).toBe('host');
    expect(view.code).not.toBeNull();
    expect(view.notice).toBeNull();
    expect(view.connection).toBe('open');
    h.guest.coop.joinRoom(view.code!);
    h.pump();
    expect(h.guest.coop.view().code).toBe(view.code);
    expect(h.host.coop.view().players[1].present).toBe(true);
  });

  it('forgets the room after Connection lost, so a new room can be created (PR #151 review)', () => {
    const h = createHarness();
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 10);
    dropConnection(h, 'host');
    const lost = h.host.coop.view();
    expect(lost).toMatchObject({ code: null, role: null, notice: 'connectionLost' });
    expect(lost.players.map((seat) => seat.present)).toEqual([false, false]);
    expect(h.host.coop.session).toBeNull();
    h.host.coop.clearNotice();
    h.host.coop.createRoom();
    h.pump();
    expect(h.host.coop.view()).toMatchObject({ role: 'host', connection: 'open', notice: null });
    expect(h.host.coop.view().code).not.toBeNull();
  });

  it('lets a guest leave a closed room and join a new one', () => {
    const h = createHarness();
    createAndJoin(h);
    h.host.coop.leave();
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ roomOpen: false, notice: 'closed' });
    h.guest.coop.leave();
    h.host.coop.createRoom();
    h.pump();
    h.guest.coop.joinRoom(h.host.coop.view().code!);
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ role: 'guest', roomOpen: true });
  });
});
