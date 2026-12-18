import { describe, expect, it } from 'vitest';
import { linkRefused } from '../../src/ui/openListInput';
import {
  browserOf,
  chooseCard,
  createAndJoin,
  createHarness,
  FRAME_MS,
  type Harness,
  leave,
  runFrames,
  runSteps,
  startRun,
} from './harness';

// The small cases of open rooms (specs/034-open-room-cases) between pages, as scenarios033.test.ts.

describe('US1 a dead link', () => {
  /** The last page opens the link `code`; what the relay answers, and whether the field is emptied. */
  function open(h: Harness, code: string, seat?: number) {
    const { coop } = h.browsers.at(-1)!;
    coop.joinRoom(code, seat);
    expect(linkRefused(coop.view())).toBe(false);
    h.pump();
    return { notice: coop.view().notice, refused: linkRefused(coop.view()) };
  }

  it('AS2: every refusal empties the field: a closed room, a full one, one whose run is on', () => {
    const h = createHarness(3);
    const code = createAndJoin(h, undefined, 2)!;
    expect(startRun(h)).toBe(true);
    expect(open(h, code)).toEqual({ notice: 'started', refused: true });
    leave(h, 'guest');
    leave(h, 'host');
    h.pump();
    expect(open(h, code)).toEqual({ notice: 'notFound', refused: true });

    const full = createHarness(5);
    expect(open(full, createAndJoin(full, undefined, 4)!)).toEqual({
      notice: 'full',
      refused: true,
    });
  });

  it('does so for the reasons of another version and an ended run too, and not for a join that works', () => {
    const { coop } = createHarness(1).host;
    for (const notice of ['version', 'ended'] as const) {
      expect(linkRefused({ ...coop.view(), notice })).toBe(true);
      // A reloaded page that still asks for its seat, or has it and waits for the run.
      expect(linkRefused({ ...coop.view(), notice, busy: true })).toBe(false);
      expect(linkRefused({ ...coop.view(), notice, awaitingState: true })).toBe(false);
    }
    const h = createHarness(2);
    expect(open(h, createAndJoin(h, undefined, 1)!)).toEqual({ notice: null, refused: false });
  });
});

describe('US1 a lost highlight', () => {
  it('AS4: joining the empty field says "Room not found" and sends nothing', () => {
    const { host } = createHarness(1);
    host.coop.joinRoom('');
    expect(host.coop.view()).toMatchObject({ notice: 'notFound', busy: false, role: null });
    expect(host.conn).toBeNull();
  });
});

describe('US2 the own 30 s are used up while the other still chooses', () => {
  /**
   * Both get a choice at one tick; P1's hold counts from then, P2's begins later, as after a return
   * to the run. Returns when P1's card has been taken.
   */
  function waiting(): Harness {
    const h = createHarness(2);
    createAndJoin(h, undefined, 1);
    h.host.coop.setOpen(true);
    h.pump();
    h.guest.coop.joinRoom(h.host.coop.view().code!);
    h.pump();
    expect(startRun(h, undefined, { invulnerable: true })).toBe(true);
    runSteps(h, 30);
    // P2's page leaves its own hold alone, as while its clock says it has time left.
    h.guest.coop.setHoldListener(null);
    for (const me of h.browsers) for (const player of me.state!.players) player.offersOwed = 1;
    runFrames(h, Math.round(31000 / FRAME_MS));
    expect(h.host.state!.players.map(({ offer }) => offer !== null)).toEqual([false, true]);
    expect(h.host.coop.hold().usedUp(0)).toBe(true);
    return h;
  }

  it('AS2: leaving then takes the player out, and the other one plays on after the choice', () => {
    const h = waiting();
    const { tick } = h.guest.state!;
    leave(h, 'host');
    h.pump();
    expect(h.host.coop.view().role).toBeNull();
    chooseCard(h, 'guest', 0);
    runFrames(h, 120);
    expect(h.guest.coop.roster().map(({ status }) => status)).toEqual(['left', 'here']);
    expect(h.guest.state!.tick).toBeGreaterThan(tick);
  });

  it('AS3: the choice ends the wait, and with it what offers Leave', () => {
    const h = waiting();
    const { tick } = h.host.state!;
    chooseCard(h, 'guest', 0);
    runFrames(h, 120);
    expect(h.host.coop.hold().usedUp(0)).toBe(false);
    for (const who of ['host', 'guest'] as const) {
      expect(browserOf(h, who).state!.tick).toBeGreaterThan(tick);
    }
  });
});
