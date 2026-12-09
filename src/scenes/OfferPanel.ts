import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS } from '../assets/manifest';
import { OFFER_SIZE } from '../core/balance';
import type { Card } from '../core/types';
import { addVisual, iconVisual, setVisual, type VisualObject } from '../render/visuals';
import { offerCards, OFFER_MARGIN, type CardRect } from '../ui/offerLayout';
import { cardText, TEXT } from '../ui/text';

const DIM_ALPHA = 0.75;
const HIGHLIGHT_WIDTH = 4;
const CARD_PADDING = 14;
/** Room the item icon takes left of the card's name. */
const ICON_SPACE = 32;

interface CardObjects {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly icon: VisualObject;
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
 * The level-up offer screen: a dimmed field, a title, one card per offered card (item icon, name,
 * NEW or the level it leads to, and what changes; Breather without a label) with a highlight, and a
 * hint. Created once, drawn by the UI camera; it
 * shows what the scene gives it and never changes the run.
 */
export class OfferPanel {
  readonly container: Phaser.GameObjects.Container;
  /** Card rectangles of the offer shown, in CSS pixels (for tap hit tests). */
  cards: CardRect[] = [];
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly cardObjects: CardObjects[] = [];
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
    const objects: Phaser.GameObjects.GameObject[] = [this.dim, this.title, this.hint];
    for (let i = 0; i < OFFER_SIZE; i++) {
      const card: CardObjects = {
        back: scene.add.rectangle(0, 0, 1, 1, UI_COLORS.card).setOrigin(0, 0),
        icon: addVisual(scene, 'slot.empty', 0, 0),
        name: scene.add.text(0, 0, '', textStyle(20, TEXT_STYLE.color, true)),
        level: scene.add.text(0, 0, '', textStyle(14, TEXT_STYLE.mutedColor, false)),
        description: scene.add.text(0, 0, '', textStyle(15, TEXT_STYLE.color, false)),
      };
      this.cardObjects.push(card);
      objects.push(card.back, card.icon, card.name, card.level, card.description);
    }
    this.container = scene.add.container(0, 0, objects).setVisible(false);
  }

  /** Shows `offer` with the first card highlighted. */
  show(offer: readonly Card[]): void {
    this.count = Math.min(offer.length, this.cardObjects.length);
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
      setVisual(card.icon, iconVisual(offered.item));
      card.name.setText(text.name);
      card.level.setText(text.label);
      card.description.setText(text.description);
    });
    this.layout(this.width, this.height);
    this.setHighlight(0);
    this.container.setVisible(true);
  }

  hide(): void {
    this.container.setVisible(false);
    this.count = 0;
    this.cards = [];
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
    this.cards = offerCards(width, height, this.count);
    const first = this.cards[0];
    const last = this.cards[this.cards.length - 1];
    if (first === undefined || last === undefined) return;
    this.title.setPosition(width / 2, first.y - 16);
    this.hint
      .setWordWrapWidth(Math.max(1, width - 2 * OFFER_MARGIN))
      .setPosition(width / 2, last.y + last.height + 16);
    this.cards.forEach((rect, i) => {
      const card = this.cardObjects[i];
      if (card === undefined) return;
      const x = rect.x + CARD_PADDING;
      const y = rect.y + CARD_PADDING;
      card.back.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
      card.icon.setPosition(x + card.icon.width / 2, y + 12);
      card.name.setPosition(x + ICON_SPACE, y);
      card.level.setPosition(x, y + 28);
      card.description
        .setWordWrapWidth(Math.max(1, rect.width - 2 * CARD_PADDING))
        .setPosition(x, y + 50);
    });
  }
}
