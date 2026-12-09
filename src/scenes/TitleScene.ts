import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS, VISUALS } from '../assets/manifest';
import { HERO_KINDS } from '../core/heroes';
import type { HeroKind } from '../core/types';
import { addVisual, heroVisual, type VisualObject } from '../render/visuals';
import { cardAt, offerCards, OFFER_MARGIN, type CardRect } from '../ui/offerLayout';
import {
  rectContains,
  selectOptionsButton,
  selectTitleSpan,
  type ButtonRect,
} from '../ui/optionsLayout';
import { HERO_TEXT, TEXT } from '../ui/text';
import { GameScene, TOUCH_SEEN, type GameStartData } from './GameScene';
import { openOptions, type OptionsClosedData } from './OptionsScene';

/** Start data of the character select: the hero highlighted first (Dash without one). */
export interface TitleStartData {
  readonly highlight?: HeroKind;
}

const HIGHLIGHT_WIDTH = 4;
const CARD_PADDING = 14;
/** Room for the hero's square at the top left of a card: the largest hero's side. */
const HERO_BOX = Math.max(
  VISUALS['hero.dash'].size,
  VISUALS['hero.brick'].size,
  VISUALS['hero.orbit'].size,
);
const LINE_GAP = 6;
/** Smallest the title gets when it must make room for the Options button in the corner. */
const TITLE_MIN_SIZE = 16;

const KEY = Phaser.Input.Keyboard.KeyCodes;

interface HeroCard {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly hero: VisualObject;
  readonly name: Phaser.GameObjects.Text;
  readonly weapon: Phaser.GameObjects.Text;
  readonly passive: Phaser.GameObjects.Text;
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
 * Character select (the title screen): the game's name, one card per hero (its square, name, weapon
 * line and passive line), a hint and an Options button. The arrows or A/D move the highlight and
 * Enter or Space starts the run with it; a tap or click on a card starts the run with that hero; O
 * or the Options button opens Options over the select. Only input that starts in this scene counts
 * (review note c): auto-repeat and key events older than the scene or than the last Options close
 * are ignored, and a pointer must go down and up on the same card or button.
 */
export class TitleScene extends Phaser.Scene {
  static readonly KEY = 'title';

  private highlight = 0;
  constructor() {
    super(TitleScene.KEY);
  }

  init(data: TitleStartData): void {
    this.highlight = Math.max(0, HERO_KINDS.indexOf(data.highlight ?? 'dash'));
  }

  create(): void {
    // The clock of KeyboardEvent.timeStamp: a key pressed before this moment never acts here.
    // Raised when Options closes, so the key that closed it never acts here.
    let ignoreKeysBefore = performance.now();
    const title = this.add.text(0, 0, TEXT.title, textStyle(32, TEXT_STYLE.color, true));
    title.setOrigin(0.5, 1);
    const hint = this.add
      .text(0, 0, TEXT.selectHint, {
        ...textStyle(16, TEXT_STYLE.mutedColor, false),
        align: 'center',
      })
      .setOrigin(0.5, 0);
    const cards: HeroCard[] = HERO_KINDS.map((kind, i) => {
      const card: HeroCard = {
        back: this.add.rectangle(0, 0, 1, 1, UI_COLORS.card).setOrigin(0, 0),
        hero: addVisual(this, heroVisual(kind), 0, 0),
        name: this.add.text(0, 0, HERO_TEXT[kind].name, textStyle(20, TEXT_STYLE.color, true)),
        weapon: this.add.text(0, 0, HERO_TEXT[kind].weapon, textStyle(14, TEXT_STYLE.color, false)),
        passive: this.add.text(
          0,
          0,
          HERO_TEXT[kind].passive,
          textStyle(14, TEXT_STYLE.mutedColor, false),
        ),
      };
      card.name.setOrigin(0, 0.5);
      this.tweens.add({ targets: card.hero, angle: 360, duration: 3200 + i * 400, repeat: -1 });
      return card;
    });
    const optionsBack = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button).setOrigin(0, 0);
    const optionsLabel = this.add
      .text(0, 0, TEXT.options, textStyle(20, TEXT_STYLE.color, true))
      .setOrigin(0.5);
    let optionsRect: ButtonRect = { x: 0, y: 0, width: 0, height: 0 };
    /** A pointer pressed on the Options button: it opens Options if lifted over the button. */
    let optionsPress: number | null = null;
    let rects: CardRect[] = [];
    /** A pointer pressed on a card: it starts that hero's run if it is lifted over the same card. */
    let press: { readonly pointerId: number; readonly index: number } | null = null;

    const showHighlight = (): void => {
      cards.forEach((card, i) => {
        if (i === this.highlight)
          card.back.setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
        else card.back.setStrokeStyle();
      });
    };

    // Lay out from the current size: cards stacked in portrait, side by side otherwise.
    const layout = (width: number, height: number): void => {
      rects = offerCards(width, height, cards.length);
      const first = rects[0];
      const last = rects[rects.length - 1];
      if (first === undefined || last === undefined) return;
      hint
        .setWordWrapWidth(Math.max(1, width - 2 * OFFER_MARGIN))
        .setPosition(width / 2, last.y + last.height + 16);
      optionsRect = selectOptionsButton(width, height, hint.y + hint.height);
      optionsBack
        .setPosition(optionsRect.x, optionsRect.y)
        .setSize(optionsRect.width, optionsRect.height);
      optionsLabel.setPosition(
        optionsRect.x + optionsRect.width / 2,
        optionsRect.y + optionsRect.height / 2,
      );
      // The title is centred on the screen; when that would run under the Options button in the
      // corner (a short screen), it is centred in the width left of the button and shrinks to fit.
      let size = Math.round(Math.max(28, Math.min(48, width * 0.06)));
      title.setFontSize(size).setPosition(width / 2, first.y - 16);
      const overlaps =
        title.x + title.width / 2 > optionsRect.x &&
        title.y - title.height < optionsRect.y + optionsRect.height &&
        optionsRect.y < title.y;
      if (overlaps) {
        const span = selectTitleSpan(width, optionsRect);
        while (title.width > span.right - span.left && size > TITLE_MIN_SIZE) {
          size -= 2;
          title.setFontSize(size);
        }
        title.setX((span.left + span.right) / 2);
      }
      rects.forEach((rect, i) => {
        const card = cards[i];
        if (card === undefined) return;
        const x = rect.x + CARD_PADDING;
        const y = rect.y + CARD_PADDING;
        const textWidth = Math.max(1, rect.width - 2 * CARD_PADDING);
        card.back.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
        card.hero.setPosition(x + HERO_BOX / 2, y + HERO_BOX / 2);
        card.name.setPosition(x + HERO_BOX + 12, y + HERO_BOX / 2);
        card.weapon.setWordWrapWidth(textWidth).setPosition(x, y + HERO_BOX + LINE_GAP);
        card.passive
          .setWordWrapWidth(textWidth)
          .setPosition(x, card.weapon.y + card.weapon.height + LINE_GAP / 2);
      });
      // A press that started before the resize no longer matches the cards.
      press = null;
      optionsPress = null;
    };

    layout(this.scale.width, this.scale.height);
    showHighlight();
    const onResize = (size: Phaser.Structs.Size): void => layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    // Back from Options: keys older than its close and any press from before it are dropped.
    const onResume = (_sys: Phaser.Scenes.Systems, data?: OptionsClosedData): void => {
      ignoreKeysBefore = Math.max(ignoreKeysBefore, data?.closedAt ?? performance.now());
      press = null;
      optionsPress = null;
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
    });

    let started = false;
    const start = (index: number): void => {
      const hero = HERO_KINDS[index];
      if (started || hero === undefined) return;
      started = true;
      const data: GameStartData = { hero };
      this.scene.start(GameScene.KEY, data);
    };
    const showOptions = (): void => {
      if (started) return;
      press = null;
      optionsPress = null;
      openOptions(this, 'title');
    };

    const handledKeys = new WeakSet<KeyboardEvent>();
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      // A held key (auto-repeat) or a key pressed before the select appeared, for example Enter
      // still held from the game-over screen or replayed from Phaser's queue, never acts.
      // An event Phaser replays from its queue when several land in a frame acts only once.
      if (event.repeat || event.timeStamp < ignoreKeysBefore || handledKeys.has(event)) return;
      handledKeys.add(event);
      const code = event.keyCode;
      if (code === KEY.LEFT || code === KEY.UP || code === KEY.A) {
        this.highlight = Math.max(0, this.highlight - 1);
        showHighlight();
      } else if (code === KEY.RIGHT || code === KEY.DOWN || code === KEY.D) {
        this.highlight = Math.min(cards.length - 1, this.highlight + 1);
        showHighlight();
      } else if (code === KEY.ENTER || code === KEY.SPACE) {
        start(this.highlight);
      } else if (code === KEY.O) {
        showOptions();
      }
    });

    // A card is chosen only by the same pointer going down and up on it inside the select, so a
    // finger already down when the select appeared never chooses.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // A touch is the first sign of a touch screen: the run then shows its pause button.
      if (pointer.wasTouch) this.registry.set(TOUCH_SEEN, true);
      optionsPress = rectContains(optionsRect, pointer.x, pointer.y) ? pointer.id : null;
      const index = cardAt(rects, pointer.x, pointer.y);
      press = index >= 0 ? { pointerId: pointer.id, index } : null;
      if (index >= 0) {
        this.highlight = index;
        showHighlight();
      }
    });
    const onUp = (pointer: Phaser.Input.Pointer): void => {
      if (optionsPress !== null && optionsPress === pointer.id) {
        optionsPress = null;
        if (!pointer.wasCanceled && rectContains(optionsRect, pointer.x, pointer.y)) showOptions();
        return;
      }
      const pressed = press;
      if (pressed === null || pressed.pointerId !== pointer.id) return;
      press = null;
      // A cancelled touch (Phaser reports it as a pointer up) never chooses.
      if (pointer.wasCanceled) return;
      if (cardAt(rects, pointer.x, pointer.y) === pressed.index) start(pressed.index);
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onUp);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);
  }
}
