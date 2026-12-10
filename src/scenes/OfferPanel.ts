import Phaser from 'phaser';
import { type IconKey, TEXT_STYLE, UI_COLORS, VISUALS } from '../assets/manifest';
import { OFFER_SIZE } from '../core/balance';
import { isBreatherAlone } from '../core/offers';
import type { Card } from '../core/types';
import type { DrawnIcon } from '../debug/api';
import { addIcon, iconVisual } from '../render/visuals';
import {
  breatherScreen,
  CHECKBOX_LABEL_FONT,
  offerCardParts,
  offerCards,
  OFFER_MARGIN,
  type CardRect,
} from '../ui/offerLayout';
import { cardText, TEXT } from '../ui/text';

const DIM_ALPHA = 0.75;
const HIGHLIGHT_WIDTH = 4;
const BOX_STROKE = 2;
const TICK_WIDTH = 3;

interface CardObjects {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly icon: Phaser.GameObjects.Image;
  /** The icon the card shows. */
  key: IconKey;
  readonly name: Phaser.GameObjects.Text;
  readonly level: Phaser.GameObjects.Text;
  readonly description: Phaser.GameObjects.Text;
}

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
  };
}

/**
 * The level-up offer screen: a dimmed field, a title, one card per offered card (32 px item icon,
 * name, NEW or the level it leads to, and what changes; Breather without a label) with a highlight,
 * and a hint. A Breather-alone offer also shows the auto-pick checkbox (box, label and key) between
 * the card and the hint (specs/014-auto-pick-breather FR-001, research.md R5). Created once, drawn
 * by the UI camera; it shows what the scene gives it and never changes the run.
 */
export class OfferPanel {
  readonly container: Phaser.GameObjects.Container;
  /** Card rectangles of the offer shown, in CSS pixels (for tap hit tests). */
  cards: CardRect[] = [];
  /** Touch rectangle of the auto-pick checkbox, or null when the offer shown has an item card. */
  checkbox: CardRect | null = null;
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly cardObjects: CardObjects[] = [];
  private readonly checkRow: Phaser.GameObjects.Rectangle;
  private readonly checkBox: Phaser.GameObjects.Rectangle;
  private readonly checkTick: Phaser.GameObjects.Graphics;
  private readonly checkLabel: Phaser.GameObjects.Text;
  private readonly checkKeyBack: Phaser.GameObjects.Rectangle;
  private readonly checkKey: Phaser.GameObjects.Text;
  private breatherAlone = false;
  private ticked = false;
  private count = 0;
  private width = 1;
  private height = 1;

  constructor(scene: Phaser.Scene) {
    this.dim = scene.add.rectangle(0, 0, 1, 1, UI_COLORS.overlay, DIM_ALPHA).setOrigin(0, 0);
    this.title = scene.add
      .text(0, 0, TEXT.levelUp, { ...textStyle(32, TEXT_STYLE.color, true), align: 'center' })
      .setOrigin(0.5, 1);
    this.hint = scene.add
      .text(0, 0, TEXT.offerHint, {
        ...textStyle(16, TEXT_STYLE.mutedColor, false),
        align: 'center',
      })
      .setOrigin(0.5, 0);
    this.checkRow = scene.add.rectangle(0, 0, 1, 1, UI_COLORS.card).setOrigin(0, 0);
    this.checkBox = scene.add
      .rectangle(0, 0, 1, 1, UI_COLORS.overlay)
      .setOrigin(0, 0)
      .setStrokeStyle(BOX_STROKE, UI_COLORS.cardHighlight);
    this.checkTick = scene.add.graphics();
    this.checkLabel = scene.add
      .text(0, 0, TEXT.autoBreatherLabel, textStyle(CHECKBOX_LABEL_FONT, TEXT_STYLE.color, false))
      .setOrigin(0, 0.5);
    this.checkKeyBack = scene.add
      .rectangle(0, 0, 1, 1, UI_COLORS.button)
      .setOrigin(0, 0)
      .setStrokeStyle(1, UI_COLORS.joystickBase, 0.5);
    this.checkKey = scene.add
      .text(0, 0, TEXT.autoBreatherKey, textStyle(CHECKBOX_LABEL_FONT, TEXT_STYLE.color, true))
      .setOrigin(0.5, 0.5);
    const objects: Phaser.GameObjects.GameObject[] = [
      this.dim,
      this.title,
      this.hint,
      this.checkRow,
      this.checkBox,
      this.checkTick,
      this.checkLabel,
      this.checkKeyBack,
      this.checkKey,
    ];
    for (let i = 0; i < OFFER_SIZE; i++) {
      const card: CardObjects = {
        back: scene.add.rectangle(0, 0, 1, 1, UI_COLORS.card).setOrigin(0, 0),
        icon: addIcon(scene, 'icon.bolt', 0, 0),
        key: 'icon.bolt',
        name: scene.add.text(0, 0, '', textStyle(20, TEXT_STYLE.color, true)),
        level: scene.add.text(0, 0, '', textStyle(14, TEXT_STYLE.mutedColor, false)),
        description: scene.add.text(0, 0, '', textStyle(15, TEXT_STYLE.color, false)),
      };
      this.cardObjects.push(card);
      objects.push(card.back, card.icon, card.name, card.level, card.description);
    }
    this.container = scene.add.container(0, 0, objects).setVisible(false);
  }

  /** Shows `offer` with the first card highlighted (and, for Breather alone, the checkbox unticked). */
  show(offer: readonly Card[]): void {
    this.count = Math.min(offer.length, this.cardObjects.length);
    this.breatherAlone = isBreatherAlone(offer);
    for (const part of [
      this.checkRow,
      this.checkBox,
      this.checkTick,
      this.checkLabel,
      this.checkKeyBack,
      this.checkKey,
    ]) {
      part.setVisible(this.breatherAlone);
    }
    this.cardObjects.forEach((card, i) => {
      const offered = offer[i];
      const shown = offered !== undefined && i < this.count;
      card.back.setVisible(shown);
      card.icon.setVisible(shown);
      card.name.setVisible(shown);
      card.level.setVisible(shown);
      card.description.setVisible(shown);
      if (offered === undefined) return;
      const text = cardText(offered);
      card.key = iconVisual(offered.item);
      card.icon.setFrame(VISUALS[card.key].still);
      card.name.setText(text.name);
      card.level.setText(text.label);
      card.description.setText(text.description);
    });
    this.layout(this.width, this.height);
    this.setTicked(false);
    this.setHighlight(0);
    this.container.setVisible(true);
  }

  hide(): void {
    this.container.setVisible(false);
    this.count = 0;
    this.cards = [];
    this.checkbox = null;
    this.breatherAlone = false;
  }

  /** Whether the checkbox is drawn ticked. */
  get isTicked(): boolean {
    return this.ticked;
  }

  /** Draws the checkbox ticked or not (view state only; the scene sends it with the choice). */
  setTicked(ticked: boolean): void {
    this.ticked = ticked;
    this.drawTick();
  }

  private drawTick(): void {
    this.checkTick.clear();
    if (!this.ticked || this.checkbox === null) return;
    const { x, y, width: size } = this.checkBox;
    this.checkTick
      .lineStyle(TICK_WIDTH, UI_COLORS.cardHighlight)
      .beginPath()
      .moveTo(x + size * 0.2, y + size * 0.52)
      .lineTo(x + size * 0.42, y + size * 0.74)
      .lineTo(x + size * 0.8, y + size * 0.28)
      .strokePath();
  }

  setHighlight(index: number): void {
    this.cardObjects.forEach((card, i) => {
      if (i === index) card.back.setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
      else card.back.setStrokeStyle();
    });
  }

  /** Places the panel for a `width` × `height` screen. */
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.dim.setSize(width, height);
    this.hint.setWordWrapWidth(Math.max(1, width - 2 * OFFER_MARGIN));
    if (this.breatherAlone) {
      const screen = breatherScreen(width, height);
      this.cards = [screen.card];
      this.checkbox = screen.checkbox;
      this.title.setPosition(width / 2, screen.titleBottom);
      this.hint.setPosition(width / 2, screen.hintTop);
      const { checkbox, box, label, key } = screen;
      this.checkRow.setPosition(checkbox.x, checkbox.y).setSize(checkbox.width, checkbox.height);
      this.checkBox.setPosition(box.x, box.y).setSize(box.width, box.height);
      this.checkLabel
        .setWordWrapWidth(Math.max(1, label.width))
        .setPosition(label.x, label.y + label.height / 2);
      this.checkKeyBack.setPosition(key.x, key.y).setSize(key.width, key.height);
      this.checkKey.setPosition(key.x + key.width / 2, key.y + key.height / 2);
      this.drawTick();
    } else {
      this.cards = offerCards(width, height, this.count);
      this.checkbox = null;
      const first = this.cards[0];
      const last = this.cards[this.cards.length - 1];
      if (first === undefined || last === undefined) return;
      this.title.setPosition(width / 2, first.y - 16);
      this.hint.setPosition(width / 2, last.y + last.height + 16);
    }
    this.cards.forEach((rect, i) => {
      const card = this.cardObjects[i];
      if (card === undefined) return;
      const parts = offerCardParts(rect);
      card.back.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
      // Top-left origin on whole pixels, so the 32 px art keeps one pixel per CSS pixel.
      card.icon.setOrigin(0, 0).setPosition(Math.round(parts.icon.x), Math.round(parts.icon.y));
      card.name.setPosition(parts.name.x, parts.name.y);
      card.level.setPosition(parts.level.x, parts.level.y);
      card.description
        .setWordWrapWidth(Math.max(1, parts.description.width))
        .setPosition(parts.description.x, parts.description.y);
    });
  }

  /** The card icons drawn, for test mode (specs/013-pixel-art/contracts/debug-api.md). */
  drawnIcons(): DrawnIcon[] {
    if (!this.container.visible) return [];
    return this.cardObjects.slice(0, this.count).map((card) => ({
      key: card.key,
      texture: card.icon.texture.key,
      frame: card.icon.frame.name,
      place: 'card' as const,
      size: card.icon.displayWidth,
    }));
  }
}
