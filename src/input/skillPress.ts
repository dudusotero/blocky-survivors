import type { InputCommand } from '../core/types';

/** What `SkillPress.produce` needs of the lockstep session (`src/net/session.ts`). */
interface Producer<Message> {
  readonly producedUpTo: number;
  produce(input: InputCommand, skill: boolean): Message;
}

/**
 * A press of the hero skill on its way from Space or the skill button to a command
 * (specs/029-hero-skills research.md R7): it waits until exactly one command has carried it, so it
 * is never lost in a frame without a tick and never used twice. The scene calls `press` only while
 * the play controls are shown and `clear` once they stop being shown and at the start of a run.
 */
export class SkillPress {
  private waiting = false;

  /** Whether a press waits for a command. */
  get pending(): boolean {
    return this.waiting;
  }

  /** Space or the skill button was pressed; presses before the next command count as one. */
  press(): void {
    this.waiting = true;
  }

  clear(): void {
    this.waiting = false;
  }

  /** Hands the press to the command of the tick about to run, once. */
  take(): boolean {
    const pressed = this.waiting;
    this.waiting = false;
    return pressed;
  }

  /**
   * Produces the local commands of a run in a room, the first one carrying the press. A call that
   * makes no command, as while the run stalls, drops the flag, so the press stays until one was made.
   */
  produce<Message>(session: Producer<Message>, input: InputCommand): Message {
    const before = session.producedUpTo;
    const message = session.produce(input, this.waiting);
    if (session.producedUpTo > before) this.waiting = false;
    return message;
  }
}
