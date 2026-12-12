import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS } from '../assets/manifest';
import type { Sound } from '../audio/sound';
import type { Effects } from '../render/effects/service';
import { VOLUME_STEPS } from '../save/soundSettings';
import {
  MENU_MARGIN,
  optionsLayout,
  rectContains,
  type ButtonRect,
  type OptionsLayout,
} from '../ui/optionsLayout';
import { TEXT } from '../ui/text';

/** The scene paused under Options, which Back returns to. */
export type OptionsFrom = 'title' | 'game';

export interface OptionsStartData {
  readonly from?: OptionsFrom;
}

/**
 * Data the scene under Options gets with its `RESUME` event: the moment Options closed, on the
 * clock of `KeyboardEvent.timeStamp`. That scene ignores key events older than it, so the key that
 * closed Options never also acts underneath (research.md R10).
 */
export interface OptionsClosedData {
  readonly closedAt: number;
}

/** Highlighted row: the volume, the mute toggle, the Reduce effects toggle or Back. */
const ROW_VOLUME = 0;
const ROW_MUTE = 1;
const ROW_REDUCE = 2;
const ROW_BACK = 3;

type Target = 'minus' | 'plus' | 'mute' | 'reduce' | 'back';

const HIGHLIGHT_WIDTH = 4;
const DIM_ALPHA = 0.96;
/** Room between the volume row's highlight outline and its label. */
const LABEL_PADDING = 12;
const CELL_GAP = 4;
const CELL_HEIGHT = 24;
/** Alpha of the filled volume cells while mute is on: the volume is kept but not heard. */
const MUTED_CELL_ALPHA = 0.35;

const KEY = Phaser.Input.Keyboard.KeyCodes;

function textStyle(size: number, color: string = TEXT_STYLE.color, bold = true) {
  return {
    fontFamily: TEXT_STYLE.fontFamily,
    fontStyle: bold ? 'bold' : 'normal',
    color,
    fontSize: `${size}px`,
    align: 'center',
  };
}

/** Opens Options over `scene` (the character select or the paused run), which pauses meanwhile. */
export function openOptions(scene: Phaser.Scene, from: OptionsFrom): void {
  const data: OptionsStartData = { from };
  scene.scene.pause(from);
  scene.scene.launch(OptionsScene.KEY, data);
  scene.scene.bringToTop(OptionsScene.KEY);
}

/**
 * Closes Options over the paused run, as Back does, for a run that has to go on
 * (specs/033-open-rooms FR-006). Both happen at the next frame; a second call before it is harmless.
 */
export function closeOptions(scene: Phaser.Scene): void {
  const data: OptionsClosedData = { closedAt: performance.now() };
  scene.scene.resume(undefined, data);
  scene.scene.stop(OptionsScene.KEY);
}

/**
 * The Options screen (FR-005): effects volume with − and + and a bar of `VOLUME_STEPS` cells, a
 * mute toggle, the Reduce effects toggle (specs/017-power-glow FR-005) and Back, over the paused
 * select or pause screen. Keys: Up/Down or W/S move the highlight, Left/Right or A/D change the
 * volume from any row, Enter or Space toggle mute or Reduce effects or pick Back, Escape goes back;
 * every handled key stops there. A tap acts when lifted over the button it
 * went down on. The sound and effects settings are drawn every frame, since M changes mute from
 * outside.
 */
export class OptionsScene extends Phaser.Scene {
  static readonly KEY = 'options';

  private readonly gameSound: Sound;
  private readonly effects: Effects;
  private from: OptionsFrom = 'title';
  private highlight = ROW_VOLUME;

  constructor(sound: Sound, effects: Effects) {
    super(OptionsScene.KEY);
    this.gameSound = sound;
    this.effects = effects;
  }

  init(data: OptionsStartData): void {
    this.from = data.from ?? 'title';
    this.highlight = ROW_VOLUME;
  }

  create(): void {
    // The clock of KeyboardEvent.timeStamp: the key that opened Options never acts here.
    const createdAt = performance.now();
    const dim = this.add.rectangle(0, 0, 1, 1, UI_COLORS.overlay, DIM_ALPHA).setOrigin(0, 0);
    const title = this.add.text(0, 0, TEXT.options, textStyle(32)).setOrigin(0.5);
    const volumeLabel = this.add.text(0, 0, TEXT.volume, textStyle(20)).setOrigin(0, 0.5);
    const button = (label: string, size: number) => ({
      back: this.add.rectangle(0, 0, 1, 1, UI_COLORS.button).setOrigin(0, 0),
      label: this.add.text(0, 0, label, textStyle(size)).setOrigin(0.5),
    });
    const minus = button('−', 28);
    const plus = button('+', 28);
    const mute = button('', 22);
    const reduce = button('', 22);
    const back = button(TEXT.back, 22);
    const cells = Array.from({ length: VOLUME_STEPS }, () =>
      this.add.rectangle(0, 0, 1, CELL_HEIGHT, UI_COLORS.button).setOrigin(0, 0.5),
    );
    // Outlines the volume row while it is highlighted (the buttons carry their own outline).
    const volumeFrame = this.add.rectangle(0, 0, 1, 1).setOrigin(0, 0);
    const hint = this.add
      .text(0, 0, TEXT.optionsHint, textStyle(16, TEXT_STYLE.mutedColor, false))
      .setOrigin(0.5, 0);

    let layout: OptionsLayout = optionsLayout(this.scale.width, this.scale.height);
    let press: { readonly pointerId: number; readonly target: Target } | null = null;

    const place = (
      parts: { back: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text },
      rect: ButtonRect,
    ): void => {
      parts.back.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
      parts.label.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2);
    };

    const applyLayout = (width: number, height: number): void => {
      layout = optionsLayout(width, height);
      dim.setSize(width, height);
      title.setFontSize(layout.title.size).setPosition(layout.title.x, layout.title.y);
      const v = layout.volume;
      volumeLabel.setPosition(v.label.x + LABEL_PADDING, v.label.y + v.label.height / 2);
      place(minus, v.minus);
      place(plus, v.plus);
      place(mute, layout.mute);
      place(reduce, layout.reduceEffects);
      place(back, layout.back);
      const cellWidth = (v.bar.width - (VOLUME_STEPS - 1) * CELL_GAP) / VOLUME_STEPS;
      cells.forEach((cell, i) => {
        cell
          .setPosition(v.bar.x + i * (cellWidth + CELL_GAP), v.bar.y + v.bar.height / 2)
          .setSize(cellWidth, CELL_HEIGHT);
      });
      volumeFrame
        .setPosition(v.label.x, v.label.y)
        .setSize(v.plus.x + v.plus.width - v.label.x, v.label.height);
      // The keyboard hint goes under Back when it fits (it never does on a short phone in landscape).
      hint.setWordWrapWidth(Math.max(1, width - 2 * MENU_MARGIN));
      const hintY = layout.back.y + layout.back.height + 16;
      hint.setPosition(width / 2, hintY).setVisible(hintY + hint.height <= height - MENU_MARGIN);
      // A press that started before the resize no longer matches the buttons.
      press = null;
    };

    const redraw = (): void => {
      const settings = this.gameSound.settings();
      mute.label.setText(`${TEXT.mute}: ${settings.muted ? TEXT.on : TEXT.off}`);
      reduce.label.setText(`${TEXT.reduceEffects}: ${this.effects.reduce() ? TEXT.on : TEXT.off}`);
      cells.forEach((cell, i) => {
        const filled = i < settings.volume;
        cell
          .setFillStyle(filled ? UI_COLORS.cardHighlight : UI_COLORS.button)
          .setAlpha(filled && settings.muted ? MUTED_CELL_ALPHA : 1);
      });
      const outline = (shape: Phaser.GameObjects.Rectangle, row: number): void => {
        if (row === this.highlight) shape.setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
        else shape.setStrokeStyle();
      };
      outline(volumeFrame, ROW_VOLUME);
      outline(mute.back, ROW_MUTE);
      outline(reduce.back, ROW_REDUCE);
      outline(back.back, ROW_BACK);
    };
    this.redraw = redraw;

    applyLayout(this.scale.width, this.scale.height);
    redraw();
    const onResize = (size: Phaser.Structs.Size): void => applyLayout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });

    let closed = false;
    const close = (): void => {
      if (closed) return;
      closed = true;
      const data: OptionsClosedData = { closedAt: performance.now() };
      this.scene.resume(this.from, data);
      this.scene.stop();
    };
    const changeVolume = (delta: number): void => {
      this.gameSound.setVolume(this.gameSound.settings().volume + delta);
    };
    const act = (target: Target): void => {
      if (target === 'minus') changeVolume(-1);
      else if (target === 'plus') changeVolume(1);
      else if (target === 'mute') this.gameSound.toggleMute();
      else if (target === 'reduce') this.effects.toggle();
      else close();
    };

    const handledKeys = new WeakSet<KeyboardEvent>();
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      if (closed || event.repeat || event.timeStamp < createdAt || handledKeys.has(event)) return;
      handledKeys.add(event);
      const code = event.keyCode;
      let handled = true;
      if (code === KEY.UP || code === KEY.W) {
        this.highlight = Math.max(ROW_VOLUME, this.highlight - 1);
      } else if (code === KEY.DOWN || code === KEY.S) {
        this.highlight = Math.min(ROW_BACK, this.highlight + 1);
      } else if (code === KEY.LEFT || code === KEY.A) {
        changeVolume(-1);
      } else if (code === KEY.RIGHT || code === KEY.D) {
        changeVolume(1);
      } else if (code === KEY.ENTER || code === KEY.SPACE) {
        if (this.highlight === ROW_MUTE) act('mute');
        else if (this.highlight === ROW_REDUCE) act('reduce');
        else if (this.highlight === ROW_BACK) act('back');
      } else if (code === KEY.ESC) {
        close();
      } else {
        handled = false;
      }
      // A key Options uses acts only here, never on the scene underneath.
      if (handled) event.stopPropagation();
      redraw();
    });

    const targetAt = (x: number, y: number): Target | null => {
      if (rectContains(layout.volume.minus, x, y)) return 'minus';
      if (rectContains(layout.volume.plus, x, y)) return 'plus';
      if (rectContains(layout.mute, x, y)) return 'mute';
      if (rectContains(layout.reduceEffects, x, y)) return 'reduce';
      if (rectContains(layout.back, x, y)) return 'back';
      return null;
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const target = closed ? null : targetAt(pointer.x, pointer.y);
      press = target === null ? null : { pointerId: pointer.id, target };
      if (target === 'mute') this.highlight = ROW_MUTE;
      else if (target === 'reduce') this.highlight = ROW_REDUCE;
      else if (target === 'back') this.highlight = ROW_BACK;
      else if (target !== null) this.highlight = ROW_VOLUME;
      redraw();
    });
    const onUp = (pointer: Phaser.Input.Pointer): void => {
      const pressed = press;
      if (pressed === null || pressed.pointerId !== pointer.id) return;
      press = null;
      // A cancelled touch (Phaser reports it as a pointer up) never acts.
      if (closed || pointer.wasCanceled) return;
      if (targetAt(pointer.x, pointer.y) === pressed.target) act(pressed.target);
      redraw();
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onUp);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);
  }

  /** Draws the current settings and highlight; set by `create`. */
  private redraw: () => void = () => undefined;

  override update(): void {
    // M toggles mute from outside this scene, so the settings are drawn every frame.
    this.redraw();
  }
}
