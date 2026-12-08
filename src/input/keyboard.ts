import Phaser from 'phaser';
import type { InputCommand } from '../core/types';
import { axesFromKeys } from './command';

type MoveKeys = Record<
  'W' | 'A' | 'S' | 'D' | 'UP' | 'LEFT' | 'DOWN' | 'RIGHT',
  Phaser.Input.Keyboard.Key
>;

/** Keyboard adapter: WASD and the arrow keys as the local player's movement command. */
export class KeyboardInput {
  private readonly keys: MoveKeys | undefined;

  constructor(scene: Phaser.Scene) {
    const codes = Phaser.Input.Keyboard.KeyCodes;
    this.keys = scene.input.keyboard?.addKeys(
      {
        W: codes.W,
        A: codes.A,
        S: codes.S,
        D: codes.D,
        UP: codes.UP,
        LEFT: codes.LEFT,
        DOWN: codes.DOWN,
        RIGHT: codes.RIGHT,
      },
      true,
    ) as MoveKeys | undefined;
  }

  /** Movement command from the keys held right now. */
  command(): InputCommand {
    const k = this.keys;
    if (k === undefined) return axesFromKeys(false, false, false, false);
    return axesFromKeys(
      k.A.isDown || k.LEFT.isDown,
      k.D.isDown || k.RIGHT.isDown,
      k.W.isDown || k.UP.isDown,
      k.S.isDown || k.DOWN.isDown,
    );
  }
}
