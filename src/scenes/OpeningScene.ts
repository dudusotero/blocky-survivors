import Phaser from 'phaser';
import type { Sound } from '../audio/sound';
import { openingTime } from '../audio/theme';
import { BACKGROUND_COLOR, EFFECT_STYLE, OPENING_THEME, UI_COLORS } from '../assets/manifest';
import {
  EMPTY_DRAWN,
  type DrawnFrame,
  type OpeningSnapshot,
  type TitleScreenSnapshot,
} from '../debug/api';
import { OpeningDrawing } from '../render/opening/draw';
import { holdPose, poseShot } from '../render/opening/poses';
import { OPENING_LENGTH, SHOTS, shotAt, type Shot, type ShotName } from '../render/opening/shots';
import type { Effects } from '../render/effects/service';
import { advanceIdle, createIdle, restartIdle } from '../ui/openingIdle';
import { openingLayout, type OpeningLayout } from '../ui/openingLayout';
import { TEXT } from '../ui/text';
import { type LinkPress, pressLink, releaseLink, TITLE_LINKS } from '../ui/titleLinks';
import { loadAtlases } from './atlases';
import { TitleScene } from './TitleScene';
import { TitleScreenView } from './TitleScreenView';

/** The theme's state as the opening reports it (specs/025-title-opening data-model.md). */
export type OpeningMusic = OpeningSnapshot['music'];

/**
 * The status of the opening and its title screen, shared by the page (`src/main.ts`): the M listener
 * reads `playing` and `titleScreen`, and the debug API reports all of it (contracts/debug-api.md
 * `snapshot().opening`, `snapshot().titleScreen`).
 */
export interface OpeningStatus {
  playing: boolean;
  shot: ShotName | null;
  time: number | null;
  music: OpeningMusic;
  /** The title screen as drawn; null unless it is shown, so never while `playing` is true. */
  titleScreen: TitleScreenSnapshot | null;
}

export function createOpeningStatus(): OpeningStatus {
  return { playing: false, shot: null, time: null, music: 'off', titleScreen: null };
}

/** Seconds of the theme's fade when the opening is skipped (FR-005). */
export const THEME_FADE_SECONDS = 0.5;

/** How the opening ends: a key, tap or click; its natural end; or a hidden page. */
type OpeningEnd = 'skip' | 'natural' | 'hidden';

/**
 * The scene's phase (specs/028-opening-first data-model.md `Opening phases`): the opening plays, the
 * title screen is held, or the select is starting and nothing here acts any more.
 */
type Phase = 'playing' | 'held' | 'left';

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
 * The opening and the title screen (specs/025-title-opening, specs/028-opening-first research.md R1):
 * the first scene of a page load, except in test mode or for a room link (`firstScreen`). While
 * `playing` it runs its clock through the ten shots of `SHOTS`; at `OPENING_LENGTH`, on the first key
 * press, tap or click, or when the page is hidden it becomes the title screen, the logo shot's last
 * frame `held`. There 15 s without input play the opening again, and a key press, tap or click starts
 * the select, after which this scene never starts again in the page load. Each input takes one step
 * only. View only: it never creates or steps a run.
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
  private phase: Phase = 'left';
  /** Time without input on the title screen (specs/028-opening-first research.md R6). */
  private readonly idle = createIdle();
  /** Input older than this never acts: raised whenever a phase starts (research.md R5). */
  private ignoreBefore = 0;
  /** The theme's start time on the audio clock, null when the opening plays silent. */
  private themeStartAt: number | null = null;
  /** Counts openings, so a theme that stops late never changes a later opening's status. */
  private runs = 0;
  /** The objects of the current shot or held frame, the layout and which shot they belong to. */
  private drawing: OpeningDrawing | null = null;
  private layout: OpeningLayout | null = null;
  private builtShot: Shot | null = null;
  /** The title screen's version and links, and the press that started on a link (research.md R7). */
  private view: TitleScreenView | null = null;
  private linkPress: LinkPress | null = null;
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

  /** The opening and the select draw the atlases, so they load before the opening (FR-001). */
  preload(): void {
    loadAtlases(this);
  }

  create(): void {
    this.createDrawing();
    this.listenForInput();
    this.listenForPage();
    this.play();
    // Fetched once per page load, after the first opening's first frame, never delaying it (FR-007).
    this.gameSound.loadTheme(OPENING_THEME);
  }

  /** Plays the opening from its start, at page load and after 15 s without input (FR-001, FR-006). */
  private play(): void {
    this.phase = 'playing';
    this.ignoreBefore = performance.now();
    this.clock = 0;
    this.builtShot = null;
    this.flashCue = null;
    this.shownTime = -1;
    this.linkPress = null;
    this.view?.hide();
    this.status.titleScreen = null;
    this.status.playing = true;
    this.startTheme();
    this.status.time = 0;
    this.status.shot = shotAt(0)?.name ?? null;
    this.showTime(0);
  }

  /**
   * Ends the opening on the title screen (FR-002, FR-003). A skip fades the theme out over 0.5 s
   * (`fading`, then `off` once it has stopped); the natural end and a hidden page stop it at once.
   */
  private hold(how: OpeningEnd): void {
    if (this.phase !== 'playing') return;
    this.phase = 'held';
    this.ignoreBefore = performance.now();
    restartIdle(this.idle);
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
    // A skip in the middle of the logo shot may leave a flash or its shake running.
    this.flashCue = null;
    this.flash?.setVisible(false);
    this.cameras.main.resetFX();
    this.showTitleScreen();
  }

  /**
   * Draws the held frame, the version and the links from the current layout and reports them as
   * drawn. A press on a link is dropped: its link may have moved.
   */
  private showTitleScreen(): void {
    const { layout, drawing, view } = this;
    if (layout === null || drawing === null || view === null) return;
    this.linkPress = null;
    const promptText = TEXT.openingPrompt;
    drawing.build(holdPose(layout, promptText));
    this.crt?.setVisible(true);
    const version = view.show(layout.footer);
    const [name, prompt] = drawing.textRects();
    if (name === undefined || prompt === undefined) return;
    this.status.titleScreen = {
      width: layout.width,
      height: layout.height,
      name,
      prompt,
      promptText,
      version,
      links: TITLE_LINKS.map((link, i) => ({ ...link, rect: layout.footer.links[i]! })),
    };
  }

  /** Leaves the title screen for the select, as a fresh page load shows it (FR-005). */
  private leave(): void {
    this.phase = 'left';
    // Kept until the select takes over in the next frame, so an M pressed before then never mutes.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.status.titleScreen = null;
    });
    this.scene.start(TitleScene.KEY);
  }

  /**
   * A key press (not an auto-repeat), tap or click ends the opening, or leaves the title screen, and
   * does nothing else (research.md R5): input older than the phase never acts, and one event acts
   * once, though Phaser replays its key queue and reports a two-finger tap as two presses.
   *
   * A press on one of the title screen's links stays there instead; the link opens when that press is
   * released on it, inside the real input event, because phones block a new tab opened from the
   * start of a touch (specs/028-opening-first FR-004, research.md R7).
   */
  private listenForInput(): void {
    const handled = new WeakSet<Event>();
    const act = (event: Event, press: LinkPress | null = null): void => {
      if (event.timeStamp < this.ignoreBefore || handled.has(event)) return;
      handled.add(event);
      if (this.phase === 'held' && press !== null) this.linkPress = press;
      else if (this.phase === 'playing') this.hold('skip');
      else if (this.phase === 'held') this.leave();
    };
    // Every key, pointer press and pointer move counts as input for the idle count (FR-006).
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      restartIdle(this.idle);
      if (!event.repeat) act(event);
    });
    // The press's own time: Phaser keeps `downTime` stale after a lost mouse up (PR #185 review).
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      restartIdle(this.idle);
      const links = this.layout?.footer.links ?? [];
      act(pointer.event, pressLink(links, pointer.id, pointer.x, pointer.y));
    });
    const onRelease = (pointer: Phaser.Input.Pointer): void => {
      const press = this.linkPress;
      if (this.phase !== 'held' || press === null || press.pointerId !== pointer.id) return;
      this.linkPress = null;
      const links = this.layout?.footer.links ?? [];
      // Only a tap or the main mouse button follows a link; a touch's `button` is always 0.
      const canceled = pointer.wasCanceled || pointer.button !== 0;
      const url = releaseLink(press, links, pointer.id, pointer.x, pointer.y, canceled);
      if (url !== null) window.open(url, '_blank', 'noopener');
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onRelease);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onRelease);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, () => restartIdle(this.idle));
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

  /**
   * A page that becomes hidden ends the opening at once and changes nothing on the title screen; a
   * page shown again counts its 15 s from 0 (FR-006; research.md R6).
   */
  private listenForPage(): void {
    const onHidden = (): void => this.hold('hidden');
    const onVisible = (): void => restartIdle(this.idle);
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.game.events.on(Phaser.Core.Events.VISIBLE, onVisible);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.game.events.off(Phaser.Core.Events.VISIBLE, onVisible);
    });
  }

  /**
   * What both phases draw with: an opaque background, the objects of the current shot or of the held
   * frame, the flash and the CRT look; a resize lays the current one out again from the new size.
   */
  private createDrawing(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND_COLOR);
    this.layout = openingLayout(this.scale.width, this.scale.height);
    this.drawing = new OpeningDrawing(this);
    this.view = new TitleScreenView(this);
    this.flash = this.add
      .rectangle(0, 0, 1, 1, EFFECT_STYLE.shatter.core)
      .setOrigin(0, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(300_000)
      .setVisible(false);
    this.crt = this.add.graphics().setDepth(200_000).setVisible(false);
    this.drawCrt();
    const onResize = (size: Phaser.Structs.Size): void => {
      this.layout = openingLayout(size.width, size.height);
      this.builtShot = null;
      this.drawCrt();
      if (this.phase === 'playing') this.showTime(this.clock);
      else if (this.phase === 'held') this.showTitleScreen();
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.drawing?.destroy();
      this.drawing = null;
      this.view?.hide();
      this.view = null;
      this.layout = null;
      this.builtShot = null;
      this.flash = null;
      this.crt = null;
    });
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

  /**
   * The CRT look of the logo shot and the title screen: a dark scanline every few px and edges
   * darkened most at the corners.
   */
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
    if (this.phase === 'held') {
      if (advanceIdle(this.idle, delta)) this.play();
      return;
    }
    if (this.phase !== 'playing') return;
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
      this.hold('natural');
      return;
    }
    this.status.time = this.clock;
    this.status.shot = shotAt(this.clock)?.name ?? null;
    this.showTime(this.clock);
  }

  /**
   * What the opening or the title screen draws, for test mode (contracts/debug-api.md `drawn()`):
   * the characters it shows now; the other fields are empty.
   */
  drawnFrame(): DrawnFrame {
    return { ...EMPTY_DRAWN, characters: this.drawing?.drawn() ?? [] };
  }
}
