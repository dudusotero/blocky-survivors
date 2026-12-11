import Phaser from 'phaser';
import type { Sound } from '../audio/sound';
import { openingTime } from '../audio/theme';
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

/** Seconds of the theme's fade when the opening is skipped (FR-005). */
export const THEME_FADE_SECONDS = 0.5;

/** How the opening ends: a key, tap or click; its natural end; or a hidden page. */
type OpeningEnd = 'skip' | 'natural' | 'hidden';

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
  /**
   * Seconds since the opening started: the theme's playback position while it plays, else the sum
   * of the scene's frame deltas (specs/025-title-opening research.md R8).
   */
  private clock = 0;
  private ended = true;
  /** The theme's start time on the audio clock, null when the opening plays silent. */
  private themeStartAt: number | null = null;
  /** Counts openings, so a theme that stops late never changes a later opening's status. */
  private runs = 0;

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
    this.startTheme();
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
    this.listenForHiddenPage();
  }

  /**
   * Starts the theme with the opening (FR-005): `playing` when it started, else `silent` (before the
   * first input, without Web Audio, theme not decoded yet, muted or at volume 0).
   */
  private startTheme(): void {
    const run = ++this.runs;
    this.themeStartAt = this.gameSound.startTheme(() => {
      // The theme stopped (its end, the skip's fade, or a hidden page): no theme plays any more.
      if (this.runs !== run) return;
      if (this.status.music === 'playing' || this.status.music === 'fading') {
        this.status.music = 'off';
      }
    });
    this.status.music = this.themeStartAt === null ? 'silent' : 'playing';
  }

  /** A page that becomes hidden ends the opening at once (FR-002; research.md R11). */
  private listenForHiddenPage(): void {
    const onHidden = (): void => this.end('hidden');
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
    });
  }

  override update(_time: number, delta: number): void {
    if (this.ended) return;
    // On the theme's beats while it plays; on the frame clock otherwise (research.md R8). A context
    // suspended or interrupted without a hidden page (a phone call) freezes the audio clock: the
    // opening then goes on silent on the frame clock, and the theme stops.
    const running = this.gameSound.running();
    this.clock = openingTime(
      this.themeStartAt,
      this.gameSound.now(),
      this.clock + delta / 1000,
      this.status.music === 'playing',
      running,
    );
    if (this.status.music === 'playing' && !running) {
      this.status.music = 'silent';
      this.themeStartAt = null;
      this.gameSound.fadeTheme(0);
    }
    if (this.clock >= OPENING_LENGTH) {
      this.end('natural');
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

  /**
   * Back to the select: this scene stops, the select resumes and drops input older than now. A skip
   * fades the theme out over 0.5 s (`fading`, then `off` once it has stopped); the natural end and a
   * hidden page stop it at once (FR-005).
   */
  private end(how: OpeningEnd = 'skip'): void {
    if (this.ended) return;
    this.ended = true;
    this.status.playing = false;
    this.status.shot = null;
    this.status.time = null;
    const themePlays = this.status.music === 'playing';
    if (how === 'skip' && themePlays) {
      this.status.music = 'fading';
      this.gameSound.fadeTheme(THEME_FADE_SECONDS);
    } else {
      this.status.music = 'off';
      if (themePlays) this.gameSound.fadeTheme(0);
    }
    this.themeStartAt = null;
    const data: OptionsClosedData = { closedAt: performance.now() };
    this.scene.stop();
    this.scene.resume('title', data);
  }
}
