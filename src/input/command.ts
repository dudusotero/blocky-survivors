import { MOVE_AXIS_MAX } from '../core/balance';
import { EMPTY_COMMAND, type InputCommand } from '../core/types';

/** Touch joystick radius in CSS pixels: an offset this long is full speed. */
export const JOYSTICK_RADIUS = 64;
/** Offsets up to this many CSS pixels from the joystick origin count as no input. */
export const JOYSTICK_DEAD_ZONE = 8;

/** Rounds to an integer axis value; `+ 0` turns `-0` into `0` so commands compare and serialize alike. */
function toAxis(value: number): number {
  return Math.round(value) + 0;
}

/**
 * Keyboard state as a command: each axis is full (`±MOVE_AXIS_MAX`) while one of its keys is held,
 * and opposite keys cancel. World y grows downward, so `up` is negative.
 */
export function axesFromKeys(
  left: boolean,
  right: boolean,
  up: boolean,
  down: boolean,
): InputCommand {
  const moveX = (right ? MOVE_AXIS_MAX : 0) - (left ? MOVE_AXIS_MAX : 0);
  const moveY = (down ? MOVE_AXIS_MAX : 0) - (up ? MOVE_AXIS_MAX : 0);
  return moveX === 0 && moveY === 0 ? EMPTY_COMMAND : { moveX, moveY };
}

/**
 * Joystick offset from its origin as a command: the offset divided by `radius`, scaled to
 * `MOVE_AXIS_MAX`, rounded to integers and clamped so the vector length is at most `MOVE_AXIS_MAX`.
 * Offsets inside `deadZone` give no input.
 */
export function axesFromJoystick(
  offsetX: number,
  offsetY: number,
  radius: number,
  deadZone: number = JOYSTICK_DEAD_ZONE,
): InputCommand {
  const length = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
  if (radius <= 0 || length <= deadZone) return EMPTY_COMMAND;
  let x = (offsetX / radius) * MOVE_AXIS_MAX;
  let y = (offsetY / radius) * MOVE_AXIS_MAX;
  const scaled = Math.sqrt(x * x + y * y);
  if (scaled > MOVE_AXIS_MAX) {
    x = (x * MOVE_AXIS_MAX) / scaled;
    y = (y * MOVE_AXIS_MAX) / scaled;
  }
  let moveX = toAxis(x);
  let moveY = toAxis(y);
  // Rounding can push the length just past the maximum; step the larger axis back toward zero.
  while (moveX * moveX + moveY * moveY > MOVE_AXIS_MAX * MOVE_AXIS_MAX) {
    if (Math.abs(moveX) >= Math.abs(moveY)) moveX -= Math.sign(moveX);
    else moveY -= Math.sign(moveY);
  }
  return moveX === 0 && moveY === 0 ? EMPTY_COMMAND : { moveX, moveY };
}

/** Which of one key set's four direction keys are held. */
export interface HeldKeys {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
}

/**
 * The movement command from WASD and the arrow keys (specs/027-coop-quick-chat research.md R5):
 * with `arrowsMove` false (the chat list is open and the arrows drive it) only WASD move.
 */
export function heldAxes(wasd: HeldKeys, arrows: HeldKeys, arrowsMove: boolean): InputCommand {
  const a = arrowsMove;
  return axesFromKeys(
    wasd.left || (a && arrows.left),
    wasd.right || (a && arrows.right),
    wasd.up || (a && arrows.up),
    wasd.down || (a && arrows.down),
  );
}
