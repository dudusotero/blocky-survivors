import { EMPTY_COMMAND, type InputCommand } from '../core/types';
import { axesFromJoystick, JOYSTICK_DEAD_ZONE, JOYSTICK_RADIUS } from './command';

/** The parts of a pointer the joystick reads (a Phaser pointer has them all). */
export interface JoystickPointer {
  readonly id: number;
  /** Position in CSS pixels on the screen. */
  readonly x: number;
  readonly y: number;
  /** True when the pointer comes from a touch screen; mouse pointers never move the joystick. */
  readonly wasTouch: boolean;
}

/**
 * Touch joystick adapter: it appears under the first touch on the left half of the screen, the
 * drag from that point is the local player's movement command, and it hides on release. It only
 * ever reacts to touch pointers, so it never appears on desktop.
 */
export class TouchJoystick {
  /** Where the touch started (the joystick base), in screen pixels. */
  originX = 0;
  originY = 0;
  /** Where the knob is drawn: the drag offset, held inside `JOYSTICK_RADIUS`. */
  knobX = 0;
  knobY = 0;
  private pointerId: number | null = null;
  private dragX = 0;
  private dragY = 0;

  /** True while a touch is steering. */
  get active(): boolean {
    return this.pointerId !== null;
  }

  /**
   * Takes `pointer` if it is a touch on the left half of a screen `screenWidth` pixels wide and no
   * other touch is steering. Returns whether it took the pointer.
   */
  press(pointer: JoystickPointer, screenWidth: number): boolean {
    if (this.active || !pointer.wasTouch || pointer.x >= screenWidth / 2) return false;
    this.pointerId = pointer.id;
    this.originX = pointer.x;
    this.originY = pointer.y;
    this.setDrag(0, 0);
    return true;
  }

  /** Follows the steering pointer; other pointers are ignored. */
  move(pointer: JoystickPointer): void {
    if (pointer.id !== this.pointerId) return;
    this.setDrag(pointer.x - this.originX, pointer.y - this.originY);
  }

  /** Hides the joystick when the steering pointer is released; other pointers are ignored. */
  release(pointer: JoystickPointer): void {
    if (pointer.id === this.pointerId) this.reset();
  }

  /** Hides the joystick whatever pointer holds it (pause, resize, a new run). */
  reset(): void {
    this.pointerId = null;
    this.setDrag(0, 0);
  }

  /** Movement command from the current drag; no input while hidden. */
  command(): InputCommand {
    if (!this.active) return EMPTY_COMMAND;
    return axesFromJoystick(this.dragX, this.dragY, JOYSTICK_RADIUS, JOYSTICK_DEAD_ZONE);
  }

  private setDrag(dx: number, dy: number): void {
    this.dragX = dx;
    this.dragY = dy;
    const length = Math.sqrt(dx * dx + dy * dy);
    const scale = length > JOYSTICK_RADIUS ? JOYSTICK_RADIUS / length : 1;
    this.knobX = this.originX + dx * scale;
    this.knobY = this.originY + dy * scale;
  }
}
