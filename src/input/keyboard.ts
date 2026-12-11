import Phaser from 'phaser';
import type { InputCommand } from '../core/types';
import { heldAxes } from './command';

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

  /**
   * Movement command from the keys held right now; with `arrowsMove` false (the co-op chat list is
   * open) the arrow keys drive the list and only WASD move (specs/027-coop-quick-chat R5).
   */
  command(arrowsMove = true): InputCommand {
    const k = this.keys;
    const none = { left: false, right: false, up: false, down: false };
    if (k === undefined) return heldAxes(none, none, arrowsMove);
    return heldAxes(
      { left: k.A.isDown, right: k.D.isDown, up: k.W.isDown, down: k.S.isDown },
      { left: k.LEFT.isDown, right: k.RIGHT.isDown, up: k.UP.isDown, down: k.DOWN.isDown },
      arrowsMove,
    );
  }
}
