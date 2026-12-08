import { describe, expect, it } from 'vitest';
import { MOVE_AXIS_MAX } from '../../src/core/balance';
import { EMPTY_COMMAND } from '../../src/core/types';
import { JOYSTICK_RADIUS } from '../../src/input/command';
import { TouchJoystick } from '../../src/input/joystick';

const WIDTH = 390;
const touch = (x: number, y: number, id = 1) => ({ id, x, y, wasTouch: true });

describe('TouchJoystick', () => {
  it('appears under a touch on the left half and steers in the drag direction', () => {
    const joystick = new TouchJoystick();
    expect(joystick.press(touch(100, 600), WIDTH)).toBe(true);
    expect(joystick.active).toBe(true);
    expect([joystick.originX, joystick.originY]).toEqual([100, 600]);
    expect(joystick.command()).toEqual(EMPTY_COMMAND);

    joystick.move(touch(100 + JOYSTICK_RADIUS * 2, 600));
    expect(joystick.command()).toEqual({ moveX: MOVE_AXIS_MAX, moveY: 0 });
    // The knob stays on the joystick's rim however far the thumb goes.
    expect([joystick.knobX, joystick.knobY]).toEqual([100 + JOYSTICK_RADIUS, 600]);
  });

  it('hides and gives no input on release', () => {
    const joystick = new TouchJoystick();
    joystick.press(touch(100, 600), WIDTH);
    joystick.move(touch(100, 500));
    joystick.release(touch(100, 500));
    expect(joystick.active).toBe(false);
    expect(joystick.command()).toEqual(EMPTY_COMMAND);
  });

  it('never reacts to the mouse or to touches on the right half', () => {
    const joystick = new TouchJoystick();
    expect(joystick.press({ id: 0, x: 100, y: 600, wasTouch: false }, WIDTH)).toBe(false);
    expect(joystick.press(touch(WIDTH / 2, 600), WIDTH)).toBe(false);
    expect(joystick.active).toBe(false);
  });

  it('follows only the touch that opened it', () => {
    const joystick = new TouchJoystick();
    joystick.press(touch(100, 600, 1), WIDTH);
    expect(joystick.press(touch(120, 600, 2), WIDTH)).toBe(false);
    joystick.move(touch(100, 700, 2));
    joystick.release(touch(100, 700, 2));
    expect(joystick.active).toBe(true);
    expect(joystick.command()).toEqual(EMPTY_COMMAND);
  });
});
