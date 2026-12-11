import { describe, expect, it } from 'vitest';
import {
  createAndJoin,
  createHarness,
  dropConnection,
  runFrames,
  runSteps,
  startRun,
} from './harness';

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
    expect(h.host.coop.view().players[1]!.present).toBe(true);
  });

  it('forgets the room after Connection lost, so a new room can be created (PR #151 review)', () => {
    const h = createHarness();
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 10);
    dropConnection(h, 'host');
    const lost = h.host.coop.view();
    expect(lost).toMatchObject({ code: null, role: null, notice: 'connectionLost' });
    expect(lost.players.map((seat) => seat.present)).toEqual([false, false, false, false]);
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

  it("starts the next run only once the friend is back in the room, never over the friend's run (PR #151 review)", () => {
    const h = createHarness();
    createAndJoin(h);
    expect(startRun(h)).toBe(true);
    runSteps(h, 20);
    const setup = {
      seed: 2,
      heroes: ['dash', 'orbit'] as const,
      build: [],
      invulnerable: false,
      down: [],
    };
    h.host.coop.back();
    h.pump();
    expect(h.host.coop.view().inRoom[1]).toBe(false);
    expect(h.host.coop.start({ ...setup, heroes: [...setup.heroes] })).toBe(false);
    expect(h.guest.coop.view().runs).toBe(1);
    h.guest.coop.back();
    h.pump();
    expect(h.host.coop.view().inRoom[1]).toBe(true);
    expect(h.host.coop.start({ ...setup, heroes: [...setup.heroes] })).toBe(true);
    h.pump();
    expect(h.guest.coop.view().runs).toBe(2);
  });

  it('holds the shared pause for a run that starts while the page is hidden (PR #152 review)', () => {
    const h = createHarness();
    createAndJoin(h);
    h.guest.coop.setPageHidden(true);
    startRun(h);
    expect(h.guest.coop.sessionView()!.pausedBy).toEqual([1]);
    // The hidden page runs no frame: the host holds at the pause, never counting the guest gone.
    for (let n = 0; n < 600; n += 1) {
      h.now += 16;
      const session = h.host.coop.session!;
      h.host.coop.tick();
      if (session.ready(h.now)) session.take();
      h.host.coop.send(session.produce({ moveX: 0, moveY: 0 }));
      h.pump();
    }
    expect(h.host.coop.sessionView()).toMatchObject({ pausedBy: [1], status: ['here', 'here'] });
    h.guest.coop.setPageHidden(false);
    h.guest.coop.resume();
    h.pump();
    runFrames(h, 30);
    expect(h.host.coop.sessionView()!.pausedBy).toEqual([]);
    expect(h.guest.state!.tick).toBeGreaterThan(0);
  });
});
