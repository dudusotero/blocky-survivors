import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS } from '../assets/manifest';
import type { GiveUpHighlight } from '../ui/giveUpInput';
import { rectContains, type ButtonRect } from '../ui/optionsLayout';
import { giveUpLayout } from '../ui/pauseLayout';
import { TEXT } from '../ui/text';

const HIGHLIGHT_WIDTH = 4;

function textStyle(
  size: number,
  color: string,
  bold: boolean,
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: TEXT_STYLE.fontFamily,
    fontStyle: bold ? 'bold' : 'normal',
    color,
    fontSize: `${size}px`,
    align: 'center',
  };
}

/** The texts a panel shows; `back` false hides the Back button (the friend's pause screen). */
export interface PanelTexts {
  readonly heading: string;
  readonly hint: string;
  readonly confirm: string;
  readonly back: boolean;
}

/**
 * The give-up confirmation (specs/010-give-up research.md R7, R11): the heading "Give up this
 * run?", the hint and the Give up and Back buttons with a highlight, drawn by the UI camera in
 * place of the pause screen. It shows what the scene asks and never changes the run. In a room
 * the same panel is the Leave confirmation and, with Back hidden, the friend's pause screen
 * (specs/021-online-coop FR-005).
 */
export class GiveUpPanel {
  readonly container: Phaser.GameObjects.Container;
  /** Button rectangles as laid out, in CSS pixels (for tap hit tests and the snapshot). */
  rects: { giveUp: ButtonRect; back: ButtonRect } = {
    giveUp: { x: 0, y: 0, width: 0, height: 0 },
    back: { x: 0, y: 0, width: 0, height: 0 },
  };
  /** Highlighted button; it starts on Back each time the confirmation opens. */
  highlight: GiveUpHighlight = 'back';
  private readonly heading: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly buttons: Record<GiveUpHighlight, Phaser.GameObjects.Rectangle>;
  private readonly labels: Record<GiveUpHighlight, Phaser.GameObjects.Text>;
  private backShown = true;

  constructor(scene: Phaser.Scene) {
    this.heading = scene.add
      .text(0, 0, TEXT.giveUpHeading, textStyle(32, TEXT_STYLE.color, true))
      .setOrigin(0.5);
    this.hint = scene.add
      .text(0, 0, TEXT.giveUpHint, textStyle(16, TEXT_STYLE.mutedColor, false))
      .setOrigin(0.5, 0);
    this.buttons = {
      giveUp: scene.add.rectangle(0, 0, 1, 1, UI_COLORS.button),
      back: scene.add.rectangle(0, 0, 1, 1, UI_COLORS.button),
    };
    this.labels = {
      giveUp: scene.add
        .text(0, 0, TEXT.giveUp, textStyle(20, TEXT_STYLE.color, true))
        .setOrigin(0.5),
      back: scene.add.text(0, 0, TEXT.back, textStyle(20, TEXT_STYLE.color, true)).setOrigin(0.5),
    };
    this.container = scene.add
      .container(0, 0, [
        this.heading,
        this.hint,
        this.buttons.giveUp,
        this.labels.giveUp,
        this.buttons.back,
        this.labels.back,
      ])
      .setVisible(false);
  }

  get shown(): boolean {
    return this.container.visible;
  }

  /** Shows the confirmation with Back highlighted (the confirm button when Back is hidden). */
  show(): void {
    this.setHighlight(this.backShown ? 'back' : 'giveUp');
    this.container.setVisible(true);
  }

  /** Replaces the texts; call `layout` after it. */
  setTexts(texts: PanelTexts): void {
    this.heading.setText(texts.heading);
    this.hint.setText(texts.hint);
    this.labels.giveUp.setText(texts.confirm);
    this.backShown = texts.back;
    this.buttons.back.setVisible(texts.back);
    this.labels.back.setVisible(texts.back);
    if (!texts.back) this.highlight = 'giveUp';
  }

  /** Shows or hides the hint (the keys hint of a screen that has seen a touch is hidden). */
  setHintVisible(visible: boolean): void {
    this.hint.setVisible(visible);
  }

  /** Whether the Back button is part of this panel. */
  get hasBack(): boolean {
    return this.backShown;
  }

  hide(): void {
    this.container.setVisible(false);
  }

  setHighlight(highlight: GiveUpHighlight): void {
    this.highlight = highlight;
    for (const name of ['giveUp', 'back'] as const) {
      if (name === highlight)
        this.buttons[name].setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
      else this.buttons[name].setStrokeStyle();
    }
  }

  /** The button under (x, y) in screen pixels, or null. */
  buttonAt(x: number, y: number): GiveUpHighlight | null {
    if (rectContains(this.rects.giveUp, x, y)) return 'giveUp';
    if (this.backShown && rectContains(this.rects.back, x, y)) return 'back';
    return null;
  }

  /** Drawn bounds of the heading and the hint, in CSS pixels. */
  textBounds(): { heading: ButtonRect; hint: ButtonRect } {
    return { heading: bounds(this.heading), hint: bounds(this.hint) };
  }

  /**
   * Places the confirmation for a `width` × `height` screen, clear of `hero` (its square) and of
   * `art` (the box of its art); keeps the highlight.
   */
  layout(width: number, height: number, hero: ButtonRect, art: ButtonRect): void {
    const measure = {
      headingWidth: (fontSize: number) => this.heading.setFontSize(fontSize).width,
      hintHeight: (wrapWidth: number) => this.hint.setWordWrapWidth(Math.max(1, wrapWidth)).height,
    };
    const layout = giveUpLayout(width, height, measure, hero, art);
    this.heading
      .setFontSize(layout.heading.fontSize)
      .setPosition(layout.heading.x, layout.heading.y);
    this.hint.setWordWrapWidth(layout.hint.wrapWidth).setPosition(layout.hint.x, layout.hint.y);
    this.rects = layout.buttons;
    if (!this.backShown) {
      // Alone, the confirm button sits in the middle of the room both buttons take.
      const { giveUp, back } = layout.buttons;
      const left = Math.min(giveUp.x, back.x);
      const right = Math.max(giveUp.x + giveUp.width, back.x + back.width);
      this.rects = { giveUp: { ...giveUp, x: (left + right - giveUp.width) / 2 }, back };
    }
    for (const name of ['giveUp', 'back'] as const) {
      const rect = this.rects[name];
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      this.buttons[name].setSize(rect.width, rect.height).setPosition(x, y);
      this.labels[name].setPosition(x, y);
    }
    this.setHighlight(this.highlight);
  }
}

/** A text's drawn bounds (the UI camera is unzoomed and unscrolled, so world = screen). */
export function bounds(text: Phaser.GameObjects.Text): ButtonRect {
  const b = text.getBounds();
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}
