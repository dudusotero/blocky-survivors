import { describe, expect, it } from 'vitest';
import { createHarness } from './harness';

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
});
