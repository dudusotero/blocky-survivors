import { describe, expect, it } from 'vitest';
import { EMPTY_COMMAND, type InputCommand } from '../../src/core/types';
import { SkillPress } from '../../src/input/skillPress';
import { BATCH_STEPS, createSession, INPUT_DELAY } from '../../src/net/session';

describe('a press of the hero skill (specs/029-hero-skills research.md R7)', () => {
  it('waits through a frame without a tick and is handed out once', () => {
    const press = new SkillPress();
    expect(press.take()).toBe(false);
    press.press();
    // A frame without a tick takes nothing.
    expect(press.pending).toBe(true);
    expect(press.take()).toBe(true);
    expect(press.pending).toBe(false);
    expect(press.take()).toBe(false);
  });

  it('counts two presses before a tick as one', () => {
    const press = new SkillPress();
    press.press();
    press.press();
    expect(press.take()).toBe(true);
    expect(press.take()).toBe(false);
  });

  it('drops the press on clear', () => {
    const press = new SkillPress();
    press.press();
    press.clear();
    expect(press.pending).toBe(false);
    expect(press.take()).toBe(false);
  });

  it('keeps the press while a stalled run makes no command, then sends it exactly once', () => {
    const session = createSession(0, 2, 0);
    const press = new SkillPress();
    const sent: InputCommand[] = [];
    const produce = (): void => {
      const message = press.produce(session, EMPTY_COMMAND);
      if (message !== null) sent.push(...message.list);
    };
    /** One frame: runs a step if it can, then fills the horizon; returns whether it ran. */
    const frame = (): boolean => {
      const ready = session.ready(0, [0, 1]);
      if (ready) session.take();
      produce();
      return ready;
    };
    // The run starts with empty commands for the delay's steps; the friend's own never come: it stalls.
    for (let i = 0; i < INPUT_DELAY; i++) expect(frame()).toBe(true);
    const horizon = session.producedUpTo;
    press.press();
    expect([frame(), frame()]).toEqual([false, false]);
    expect(session.producedUpTo).toBe(horizon);
    expect(press.pending).toBe(true);

    const list = Array.from({ length: 2 * BATCH_STEPS }, () => EMPTY_COMMAND);
    expect(session.receive(1, { kind: 'cmds', from: INPUT_DELAY, list }, 0)).toBe(true);
    for (let i = 0; i < list.length; i++) {
      expect(frame()).toBe(true);
      expect(press.pending).toBe(false);
    }
    // The first command made after the stall carries it, and no other.
    const carrying = sent.flatMap((command, i) => (command.skill ? [INPUT_DELAY + i] : []));
    expect(carrying).toEqual([horizon]);
  });
});
