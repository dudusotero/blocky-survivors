import { describe, expect, it } from 'vitest';
import { MOVE_AXIS_MAX } from '../../src/core/balance';
import { EMPTY_COMMAND } from '../../src/core/types';
import { JOYSTICK_RADIUS } from '../../src/input/command';
import { TouchJoystick } from '../../src/input/joystick';

const WIDTH = 390;
const touch = (x: number, y: number, id = 1) => ({ id, x, y, wasTouch: true });

describe('TouchJoystick', () => {
  it('appears under a touch on either half and steers in the drag direction', () => {
    const joystick = new TouchJoystick();
    expect(joystick.press(touch(100, 600))).toBe(true);
    expect(joystick.active).toBe(true);
    expect([joystick.originX, joystick.originY]).toEqual([100, 600]);
    expect(joystick.command()).toEqual(EMPTY_COMMAND);

    joystick.move(touch(100 + JOYSTICK_RADIUS * 2, 600));
    expect(joystick.command()).toEqual({ moveX: MOVE_AXIS_MAX, moveY: 0 });
    // The knob stays on the joystick's rim however far the thumb goes.
    expect([joystick.knobX, joystick.knobY]).toEqual([100 + JOYSTICK_RADIUS, 600]);
  });

  it('takes a touch at x = 300 and at the last pixel of a 390 px screen', () => {
    for (const x of [300, WIDTH - 1]) {
      const joystick = new TouchJoystick();
      expect(joystick.press(touch(x, 700))).toBe(true);
      expect([joystick.originX, joystick.originY]).toEqual([x, 700]);
      joystick.move(touch(x - JOYSTICK_RADIUS, 700));
      expect(joystick.command()).toEqual({ moveX: -MOVE_AXIS_MAX, moveY: 0 });
    }
  });

  it('hides and gives no input on release', () => {
    const joystick = new TouchJoystick();
    joystick.press(touch(100, 600));
    joystick.move(touch(100, 500));
    joystick.release(touch(100, 500));
    expect(joystick.active).toBe(false);
    expect(joystick.command()).toEqual(EMPTY_COMMAND);
  });

  it('never reacts to the mouse, anywhere on the screen', () => {
    const joystick = new TouchJoystick();
    for (const x of [100, 300, WIDTH - 1]) {
      expect(joystick.press({ id: 0, x, y: 600, wasTouch: false })).toBe(false);
    }
    expect(joystick.active).toBe(false);
  });

  it('follows only the touch that opened it', () => {
    const joystick = new TouchJoystick();
    joystick.press(touch(300, 600, 1));
    joystick.move(touch(300, 600 - JOYSTICK_RADIUS, 1));
    const view = () => [
      joystick.originX,
      joystick.originY,
      joystick.knobX,
      joystick.knobY,
      joystick.command(),
    ];
    const steering = view();
    expect(joystick.press(touch(100, 600, 2))).toBe(false);
    joystick.move(touch(100, 700, 2));
    joystick.release(touch(100, 700, 2));
    expect(joystick.active).toBe(true);
    expect(view()).toEqual(steering);
    expect(steering[4]).toEqual({ moveX: 0, moveY: -MOVE_AXIS_MAX });
  });
});
