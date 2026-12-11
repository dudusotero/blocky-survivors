import { describe, expect, it } from 'vitest';
import { MOVE_AXIS_MAX } from '../../src/core/balance';
import { EMPTY_COMMAND } from '../../src/core/types';
import { axesFromJoystick, axesFromKeys, heldAxes, JOYSTICK_RADIUS } from '../../src/input/command';

const MAX = MOVE_AXIS_MAX;

describe('axesFromKeys', () => {
  it('gives full axes per held key, with y growing downward', () => {
    expect(axesFromKeys(false, true, false, false)).toEqual({ moveX: MAX, moveY: 0 });
    expect(axesFromKeys(true, false, false, false)).toEqual({ moveX: -MAX, moveY: 0 });
    expect(axesFromKeys(false, false, true, false)).toEqual({ moveX: 0, moveY: -MAX });
    expect(axesFromKeys(false, false, false, true)).toEqual({ moveX: 0, moveY: MAX });
    expect(axesFromKeys(false, true, true, false)).toEqual({ moveX: MAX, moveY: -MAX });
  });

  it('cancels opposite keys and gives no input without keys', () => {
    expect(axesFromKeys(true, true, false, false)).toEqual(EMPTY_COMMAND);
    expect(axesFromKeys(true, true, true, true)).toEqual(EMPTY_COMMAND);
    expect(axesFromKeys(false, false, false, false)).toEqual(EMPTY_COMMAND);
  });
});

describe('axesFromJoystick', () => {
  const length = (c: { moveX: number; moveY: number }) => Math.sqrt(c.moveX ** 2 + c.moveY ** 2);

  it('gives no input inside the dead zone', () => {
    expect(axesFromJoystick(0, 0, JOYSTICK_RADIUS)).toEqual(EMPTY_COMMAND);
    expect(axesFromJoystick(5, -5, JOYSTICK_RADIUS)).toEqual(EMPTY_COMMAND);
  });

  it('scales the offset by the radius to integer axes', () => {
    expect(axesFromJoystick(32, 0, JOYSTICK_RADIUS)).toEqual({ moveX: 64, moveY: 0 });
    expect(axesFromJoystick(0, -64, JOYSTICK_RADIUS)).toEqual({ moveX: 0, moveY: -MAX });
  });

  it('clamps past the radius so every direction has the same top length', () => {
    expect(axesFromJoystick(200, 0, JOYSTICK_RADIUS)).toEqual({ moveX: MAX, moveY: 0 });
    for (const [x, y] of [
      [100, 100],
      [-63, 64],
      [45.3, 45.3],
      [-300, 7],
    ] as const) {
      const command = axesFromJoystick(x, y, JOYSTICK_RADIUS);
      expect(Number.isInteger(command.moveX) && Number.isInteger(command.moveY)).toBe(true);
      expect(length(command)).toBeLessThanOrEqual(MAX);
      expect(length(command)).toBeGreaterThan(MAX - 1.5);
    }
  });
});

describe('heldAxes (specs/027-coop-quick-chat research.md R5)', () => {
  const none = { left: false, right: false, up: false, down: false };
  const right = { ...none, right: true };
  const up = { ...none, up: true };
  const arrows = (['left', 'right', 'up', 'down'] as const).map((key) => ({
    ...none,
    [key]: true,
  }));

  it('moves with WASD and the arrows while the arrows move the hero', () => {
    expect(heldAxes(right, none, true)).toEqual({ moveX: MAX, moveY: 0 });
    expect(heldAxes(none, up, true)).toEqual({ moveX: 0, moveY: -MAX });
  });

  it('moves with WASD only while the chat list takes the arrows', () => {
    for (const held of arrows) {
      expect(heldAxes(none, held, true)).not.toEqual(EMPTY_COMMAND);
      expect(heldAxes(none, held, false)).toEqual(EMPTY_COMMAND);
    }
    expect(heldAxes(right, up, false)).toEqual({ moveX: MAX, moveY: 0 });
  });
});
