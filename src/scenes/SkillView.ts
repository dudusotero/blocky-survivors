import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS, VISUALS } from '../assets/manifest';
import { SKILL_STATS } from '../core/skills';
import type { Player } from '../core/types';
import type { ButtonRect } from '../ui/optionsLayout';
import {
  filledPolygons,
  SKILL_HINT_SIZE,
  skillButton,
  skillFill,
  skillIndicator,
  type SkillPart,
} from '../ui/skillLayout';
import { TEXT } from '../ui/text';

/**
 * The local hero's skill in the HUD (specs/029-hero-skills FR-004, research.md R8): the indicator
 * with its "Space" hint or the round button. The scene decides when it shows and which one, the
 * layout in src/ui/ where; this view only draws the player's skill.
 */

/** Opacity of the dark plate behind the icon. */
const PLATE_ALPHA = 0.85;
/** Corner of the indicator's square plate. */
const PLATE_RADIUS = 6;
/** Opacity of the empty icon, of the part filled during the recharge and of the ready icon. */
const EMPTY_ALPHA = 0.25;
const FILLING_ALPHA = 0.65;
const READY_ALPHA = 1;
/** Width of the ring while the effect runs, drawn inside the part's edge. */
const RING_WIDTH = { indicator: 3, button: 5 } as const;
/** Room between the part's edge and its icon. */
const ICON_INSET = { indicator: 5, button: 17 } as const;
/** Everything is drawn this much fainter while the hero is down. */
const DOWN_ALPHA = 0.4;

export class SkillView {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly hint: Phaser.GameObjects.Text;
  private button: ButtonRect = skillButton(0, 0);

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
    this.hint = scene.add
      .text(0, 0, TEXT.skillKey, {
        fontFamily: TEXT_STYLE.fontFamily,
        fontStyle: 'bold',
        color: TEXT_STYLE.color,
        fontSize: `${SKILL_HINT_SIZE}px`,
      })
      .setOrigin(0.5)
      .setVisible(false);
  }

  objects(): Phaser.GameObjects.GameObject[] {
    return [this.graphics, this.hint];
  }

  layout(width: number, height: number): void {
    this.button = skillButton(width, height);
    const { hint } = skillIndicator();
    this.hint.setPosition(hint.x + hint.width / 2, hint.y + hint.height / 2);
  }

  /** Draws `player`'s skill as `part`, or nothing with null. */
  draw(part: SkillPart | null, player: Player | undefined): void {
    const g = this.graphics;
    g.clear();
    this.hint.setVisible(part === 'indicator' && player !== undefined);
    if (part === null || player === undefined) return;
    const rect = part === 'button' ? this.button : skillIndicator().icon;
    const dim = player.health > 0 ? 1 : DOWN_ALPHA;
    this.hint.setAlpha(dim);
    const half = rect.width / 2;
    const cx = rect.x + half;
    const cy = rect.y + half;

    g.fillStyle(UI_COLORS.button, PLATE_ALPHA * dim);
    if (part === 'button') g.fillCircle(cx, cy, half);
    else g.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, PLATE_RADIUS);

    const { color, polygons } = VISUALS[`skill.${SKILL_STATS[player.hero].name}`];
    const inset = ICON_INSET[part];
    const side = rect.width - 2 * inset;
    const paint = (fill: number, alpha: number): void => {
      g.fillStyle(color, alpha * dim);
      for (const polygon of filledPolygons(polygons, fill)) {
        g.fillPoints(
          polygon.map(
            ([x, y]) =>
              new Phaser.Math.Vector2(rect.x + inset + x * side, rect.y + inset + y * side),
          ),
          true,
        );
      }
    };
    const fill = skillFill(player);
    if (fill < 1) paint(1, EMPTY_ALPHA);
    paint(fill, fill < 1 ? FILLING_ALPHA : READY_ALPHA);

    if ((player.skill?.effect ?? 0) > 0) {
      const ring = RING_WIDTH[part];
      g.lineStyle(ring, UI_COLORS.buttonText, dim);
      if (part === 'button') g.strokeCircle(cx, cy, half - ring / 2);
      else {
        const inner = rect.width - ring;
        g.strokeRoundedRect(rect.x + ring / 2, rect.y + ring / 2, inner, inner, PLATE_RADIUS);
      }
    }
  }
}
