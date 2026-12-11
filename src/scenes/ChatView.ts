import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS } from '../assets/manifest';
import type { ChatBubbleSnapshot, ChatSnapshot } from '../debug/api';
import type { ActiveBubble } from '../net/chat';
import { MAX_PLAYERS } from '../net/protocol';
import type { PlacedBubble, PlacedRoomBubble } from '../ui/chatBubbleLayout';
import type { ChatInputState } from '../ui/chatInput';
import { CHAT_TEXT_SIZE, type ChatItemRect } from '../ui/chatLayout';
import { THUMB } from '../ui/hudLayout';
import type { ButtonRect } from '../ui/optionsLayout';
import { CHAT_MESSAGES, chatBubbleText } from '../ui/text';

/**
 * The co-op chat as a run and the room screen draw it (specs/027-coop-quick-chat research.md R9,
 * R11): the bubbles, and the chat button with its list. The scenes decide when each shows and the
 * layouts in src/ui/ where; everything is pooled.
 */

/** Text size, padding, box opacity and corner of a bubble. */
const BUBBLE_TEXT_SIZE = 14;
const BUBBLE_PAD = 6;
const BUBBLE_ALPHA = 0.85;
const BUBBLE_RADIUS = 6;
/** Opacity of the band behind the list on the room screen, so it reads over the hero cards. */
const BACKDROP_ALPHA = 0.85;

function style(size: number): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: TEXT_STYLE.fontFamily,
    fontStyle: 'bold',
    color: TEXT_STYLE.color,
    fontSize: `${size}px`,
    align: 'center',
  };
}

/** Up to one bubble "P1: Help!" per player, as a dark rounded box under its text. */
export class ChatBubblesView {
  private readonly boxes: Phaser.GameObjects.Graphics;
  private readonly texts: readonly Phaser.GameObjects.Text[];

  constructor(scene: Phaser.Scene) {
    this.boxes = scene.add.graphics();
    this.texts = Array.from({ length: MAX_PLAYERS }, () =>
      scene.add.text(0, 0, '', style(BUBBLE_TEXT_SIZE)).setOrigin(0.5).setVisible(false),
    );
  }

  objects(): Phaser.GameObjects.GameObject[] {
    return [this.boxes, ...this.texts];
  }

  /** Sets the text of `player`'s bubble to preset `msg` and gives the size of its box. */
  measure(player: number, msg: number): { readonly width: number; readonly height: number } {
    const text = this.texts[player]!.setText(chatBubbleText(player, msg));
    return {
      width: Math.ceil(text.width) + 2 * BUBBLE_PAD,
      height: Math.ceil(text.height) + 2 * BUBBLE_PAD,
    };
  }

  /** Draws the measured bubbles at their places and hides every other one. */
  draw(placed: readonly (PlacedBubble | PlacedRoomBubble)[]): void {
    this.boxes.clear();
    for (const text of this.texts) text.setVisible(false);
    if (placed.length === 0) return;
    this.boxes.fillStyle(UI_COLORS.overlay, BUBBLE_ALPHA);
    for (const { player, rect } of placed) {
      this.boxes.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, BUBBLE_RADIUS);
      this.texts[player]
        ?.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2)
        .setVisible(true);
    }
  }
}

/** The chat button (a speech bubble on a square like the pause button's) and the eight messages. */
export class ChatControls {
  private readonly button: Phaser.GameObjects.Container;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly backdrop: Phaser.GameObjects.Rectangle;
  private readonly boxes: readonly Phaser.GameObjects.Rectangle[];
  private readonly labels: readonly Phaser.GameObjects.Text[];

  constructor(scene: Phaser.Scene) {
    const speech = scene.add.graphics();
    speech.fillStyle(UI_COLORS.buttonText, 1);
    speech.fillRoundedRect(-THUMB / 4 - 2, -THUMB / 4 + 2, THUMB / 2 + 4, THUMB / 3, 5);
    speech.fillTriangle(-THUMB / 8, THUMB / 12 + 1, -THUMB / 8, THUMB / 4 + 1, 2, THUMB / 12 + 1);
    this.button = scene.add
      .container(0, 0, [scene.add.rectangle(0, 0, THUMB, THUMB, UI_COLORS.button), speech])
      .setVisible(false);
    this.boxes = CHAT_MESSAGES.map(() =>
      scene.add.rectangle(0, 0, 1, 1, UI_COLORS.button).setOrigin(0, 0),
    );
    this.labels = CHAT_MESSAGES.map((text) =>
      scene.add.text(0, 0, text, style(CHAT_TEXT_SIZE)).setOrigin(0.5),
    );
    this.backdrop = scene.add
      .rectangle(0, 0, 1, 1, UI_COLORS.overlay, BACKDROP_ALPHA)
      .setOrigin(0, 0)
      .setVisible(false);
    this.panel = scene.add
      .container(0, 0, [this.backdrop, ...this.boxes, ...this.labels])
      .setVisible(false);
  }

  objects(): Phaser.GameObjects.GameObject[] {
    return [this.button, this.panel];
  }

  /** Places the button and the list, with a dark band at `band` behind the list (the room screen). */
  layout(button: ButtonRect, items: readonly ChatItemRect[], band: ButtonRect | null = null): void {
    this.backdrop.setVisible(band !== null);
    if (band !== null) this.backdrop.setPosition(band.x, band.y).setSize(band.width, band.height);
    this.button.setPosition(button.x + button.width / 2, button.y + button.height / 2);
    for (const { id, rect } of items) {
      this.boxes[id]?.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
      this.labels[id]?.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2);
    }
  }

  /** Shows the button while `shown`, and the open list with its highlighted message outlined. */
  draw(shown: boolean, chat: ChatInputState): void {
    this.button.setVisible(shown);
    this.panel.setVisible(shown && chat.open);
    if (!chat.open) return;
    this.boxes.forEach((box, id) => {
      if (id === chat.highlight) box.setStrokeStyle(3, UI_COLORS.cardHighlight);
      else box.setStrokeStyle();
    });
  }
}

/** The chat as drawn, for test mode (contracts/debug-api.md); `button` is null while hidden. */
export function chatSnapshot(
  button: ButtonRect | null,
  chat: ChatInputState,
  items: readonly ChatItemRect[],
  active: readonly ActiveBubble[],
  placed: readonly (PlacedBubble | PlacedRoomBubble)[],
): ChatSnapshot {
  const open = button !== null && chat.open;
  return {
    open,
    highlight: open ? chat.highlight : null,
    button,
    list: open ? items.map(({ id, rect }) => ({ id, text: CHAT_MESSAGES[id] ?? '', rect })) : null,
    bubbles: placed.flatMap(({ player, place, rect }): ChatBubbleSnapshot[] => {
      const bubble = active.find((b) => b.player === player);
      if (bubble === undefined) return [];
      return [
        {
          player,
          tag: `P${player + 1}`,
          message: bubble.msg,
          text: chatBubbleText(player, bubble.msg),
          timeLeft: bubble.timeLeft,
          place,
          rect,
        },
      ];
    }),
  };
}
