import Phaser from 'phaser';
import type { Sound } from '../audio/sound';
import { EMPTY_DRAWN, type DrawnFrame, type OpeningSnapshot } from '../debug/api';
import { OPENING_LENGTH, shotAt, type ShotName } from '../render/opening/shots';
import type { Effects } from '../render/effects/service';
import type { OptionsClosedData } from './OptionsScene';

/** The theme's state as the opening reports it (specs/025-title-opening data-model.md). */
export type OpeningMusic = OpeningSnapshot['music'];

/**
 * The opening's status, shared by the page (`src/main.ts`): the M listener reads `playing` and the
 * debug API reports all of it (contracts/debug-api.md `snapshot().opening`).
 */
export interface OpeningStatus {
  playing: boolean;
  shot: ShotName | null;
  time: number | null;
  music: OpeningMusic;
}

export function createOpeningStatus(): OpeningStatus {
  return { playing: false, shot: null, time: null, music: 'off' };
}

/**
 * The opening (specs/025-title-opening research.md R1, R2): launched over the paused character select
 * after it has been idle, it runs its clock through the ten shots of `SHOTS` and ends at
 * `OPENING_LENGTH` or on the first key press, tap or click. Ending stops this scene and resumes the
 * select with the moment of the end as its `closedAt`, so the ending input never acts on the select.
 * View only: it never creates or steps a run.
 */
export class OpeningScene extends Phaser.Scene {
  static readonly KEY = 'opening';

  /** The page's sound and effects, for the theme and the flashes. */
  readonly gameSound: Sound;
  readonly effects: Effects;
  private readonly status: OpeningStatus;
  /** Seconds since the opening started, from the scene's frame deltas. */
  private clock = 0;
  private ended = true;

  constructor(sound: Sound, effects: Effects, status: OpeningStatus) {
    super(OpeningScene.KEY);
    this.gameSound = sound;
    this.effects = effects;
    this.status = status;
  }

  create(): void {
    this.clock = 0;
    this.ended = false;
    this.status.playing = true;
    this.status.music = 'silent';
    this.status.time = 0;
    this.status.shot = shotAt(0)?.name ?? null;
    // Input older than the opening never ends it.
    const startedAt = performance.now();

    // The first key press (not an auto-repeat), tap or click ends the opening and does nothing else.
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      if (event.repeat || event.timeStamp < startedAt) return;
      this.end();
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.downTime < startedAt) return;
      this.end();
    });
  }

  override update(_time: number, delta: number): void {
    if (this.ended) return;
    this.clock += delta / 1000;
    if (this.clock >= OPENING_LENGTH) {
      this.end();
      return;
    }
    this.status.time = this.clock;
    this.status.shot = shotAt(this.clock)?.name ?? null;
  }

  /**
   * What the opening draws, for test mode (contracts/debug-api.md `drawn()`); nothing yet.
   */
  drawnFrame(): DrawnFrame {
    return EMPTY_DRAWN;
  }

  /** Back to the select: this scene stops, the select resumes and drops input older than now. */
  private end(): void {
    if (this.ended) return;
    this.ended = true;
    this.status.playing = false;
    this.status.shot = null;
    this.status.time = null;
    this.status.music = 'off';
    const data: OptionsClosedData = { closedAt: performance.now() };
    this.scene.stop();
    this.scene.resume('title', data);
  }
}
