import Phaser from 'phaser';
import type { Sound } from '../audio/sound';
import { openingTime } from '../audio/theme';
import { BACKGROUND_COLOR, EFFECT_STYLE, UI_COLORS } from '../assets/manifest';
import { EMPTY_DRAWN, type DrawnFrame, type OpeningSnapshot } from '../debug/api';
import { OpeningDrawing } from '../render/opening/draw';
import { poseShot } from '../render/opening/poses';
import { OPENING_LENGTH, SHOTS, shotAt, type Shot, type ShotName } from '../render/opening/shots';
import type { Effects } from '../render/effects/service';
import { openingLayout, type OpeningLayout } from '../ui/openingLayout';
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

/** A light flash of the opening (research.md R10): when, and its strength at the start. */
interface FlashCue {
  readonly at: number;
  readonly strength: number;
  /** The logo's slam also shakes the camera. */
  readonly shake: boolean;
}

/** Seconds a flash takes to fade out. */
const FLASH_FADE = 0.15;
/** The logo's camera shake: milliseconds and intensity. */
const SHAKE_MS = 250;
const SHAKE_INTENSITY = 0.008;
/** The CRT look of the logo shot: a scanline every this many px, and the edge darkening's bands. */
const SCANLINE_STEP = 3;
const VIGNETTE_BANDS = 8;

/** The burst's flash, the logo's slam with its shake, and a flash per lightning strike. */
const FLASH_CUES: readonly FlashCue[] = SHOTS.flatMap((shot) =>
  shot.hits.flatMap((hit): FlashCue[] => {
    if (hit.kind === 'flash') return [{ at: hit.at, strength: 0.85, shake: false }];
    if (hit.kind === 'slam') return [{ at: hit.at, strength: 0.85, shake: true }];
    if (hit.kind === 'lightning') return [{ at: hit.at, strength: 0.35, shake: false }];
    return [];
  }),
);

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
  /** The current shot's objects, its layout and which shot they belong to. */
  private drawing: OpeningDrawing | null = null;
  private layout: OpeningLayout | null = null;
  private builtShot: Shot | null = null;
  /** The full-screen additive flash, the CRT overlay of the logo shot, and the last time shown. */
  private flash: Phaser.GameObjects.Rectangle | null = null;
  private crt: Phaser.GameObjects.Graphics | null = null;
  private flashCue: FlashCue | null = null;
  private shownTime = -1;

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
    // The press's own time: Phaser keeps `downTime` stale after a lost mouse up (PR #185 review).
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.event.timeStamp < startedAt) return;
      this.end();
    });
    this.listenForHiddenPage();
    this.createShots();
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

  /**
   * The shots' drawing (tasks.md T019, T020): an opaque background over the paused select, the
   * current shot built at its cut and posed every frame, the flashes and the logo's CRT look; a
   * resize lays the current shot out again from the new size.
   */
  private createShots(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND_COLOR);
    this.layout = openingLayout(this.scale.width, this.scale.height);
    this.drawing = new OpeningDrawing(this);
    this.builtShot = null;
    this.flashCue = null;
    this.shownTime = -1;
    this.flash = this.add
      .rectangle(0, 0, 1, 1, EFFECT_STYLE.shatter.core)
      .setOrigin(0, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(300_000)
      .setVisible(false);
    this.crt = this.add.graphics().setDepth(200_000).setVisible(false);
    const onResize = (size: Phaser.Structs.Size): void => {
      this.layout = openingLayout(size.width, size.height);
      this.builtShot = null;
      this.drawCrt();
      if (!this.ended) this.showTime(this.status.time ?? 0);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.drawing?.destroy();
      this.drawing = null;
      this.layout = null;
      this.builtShot = null;
      this.flash = null;
      this.crt = null;
    });
    this.drawCrt();
    this.showTime(0);
  }

  /** Draws the opening at `time` seconds: the shot's pose, the flashes and the CRT look. */
  private showTime(time: number): void {
    const layout = this.layout;
    const drawing = this.drawing;
    if (layout === null || drawing === null) return;
    const shot = shotAt(time);
    if (shot !== null) {
      const pose = poseShot(shot, time, layout);
      if (shot !== this.builtShot) {
        drawing.build(pose);
        this.builtShot = shot;
      } else {
        drawing.apply(pose);
      }
    }
    this.crt?.setVisible(shot?.name === 'logo');
    this.showFlashes(this.shownTime, time);
    this.shownTime = time;
  }

  /**
   * Starts each flash (and the slam's shake) whose time passed since the last frame, unless Reduce
   * effects is on, counting each in `effects.started`; fades the current one over `FLASH_FADE`.
   */
  private showFlashes(from: number, to: number): void {
    if (!this.effects.reduce()) {
      for (const cue of FLASH_CUES) {
        if (cue.at <= from || cue.at > to) continue;
        this.flashCue = cue;
        this.effects.count('flash');
        if (cue.shake) {
          this.cameras.main.shake(SHAKE_MS, SHAKE_INTENSITY);
          this.effects.count('shake');
        }
      }
    }
    const flash = this.flash;
    const cue = this.flashCue;
    if (flash === null) return;
    const left = cue === null ? 0 : 1 - (to - cue.at) / FLASH_FADE;
    if (cue === null || left <= 0) {
      flash.setVisible(false);
      return;
    }
    flash
      .setSize(this.scale.width, this.scale.height)
      .setAlpha(cue.strength * left)
      .setVisible(true);
  }

  /** The logo shot's CRT look: a dark scanline every few px and edges darkened most at the corners. */
  private drawCrt(): void {
    const crt = this.crt;
    if (crt === null) return;
    const { width, height } = this.scale;
    crt.clear();
    crt.fillStyle(UI_COLORS.overlay, 0.22);
    for (let y = 0; y < height; y += SCANLINE_STEP) crt.fillRect(0, y, width, 1);
    const band = Math.ceil(Math.min(width, height) * 0.025);
    for (let i = 0; i < VIGNETTE_BANDS; i++) {
      const inset = i * band;
      crt.lineStyle(band, UI_COLORS.overlay, 0.3 * (1 - i / VIGNETTE_BANDS));
      crt.strokeRect(
        inset + band / 2,
        inset + band / 2,
        width - 2 * inset - band,
        height - 2 * inset - band,
      );
    }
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
    this.showTime(this.clock);
  }

  /**
   * What the opening draws, for test mode (contracts/debug-api.md `drawn()`): the characters it
   * shows now; the other fields are empty.
   */
  drawnFrame(): DrawnFrame {
    return { ...EMPTY_DRAWN, characters: this.drawing?.drawn() ?? [] };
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
