import type Phaser from 'phaser';
import {
  BOSS_EYES,
  BOSS_HUD_STYLE,
  DANGER_RED,
  EFFECT_STYLE,
  TEXT_STYLE,
  WARNING_STYLE,
} from '../assets/manifest';
import { isBossKind } from '../core/enemies';
import type { BossKind, Enemy, RunState } from '../core/types';
import type { BossHudSnapshot } from '../debug/api';
import { bossPose } from '../render/bossPose';
import {
  burnAlpha,
  pathLength,
  pathMiddle,
  pathQuads,
  type Quad,
  warningCentre,
  warningContour,
  warningFill,
  warningPulse,
} from '../render/warningShape';
import { bossArrow, bossHudLayout, edgeBand } from '../ui/bossHudLayout';
import { bossBanner, bossName } from '../ui/text';
import type { PlacedLight } from './EffectsLayer';

/** Fills the four-cornered `quad` on `g` with its current fill style. */
function fillQuad(g: Phaser.GameObjects.Graphics, quad: Quad): void {
  const [a, b, c, d] = quad;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.lineTo(c.x, c.y);
  g.lineTo(d.x, d.y);
  g.closePath();
  g.fillPath();
}

/** The danger red as a CSS colour, for the banner text. */
const DANGER_CSS = `#${DANGER_RED.toString(16).padStart(6, '0')}`;
/** Length and half width of the arrow's triangle, in CSS pixels. */
const ARROW_LENGTH = 14;
const ARROW_WIDTH = 10;

/** What the boss HUD shows in a frame: `bossHud` without the timer and pause rectangles. */
export type BossHudView = Pick<BossHudSnapshot, 'banner' | 'bar' | 'arrow'>;

/** The boss HUD's view before any frame: nothing shown. */
export const NO_BOSS_HUD: BossHudView = { banner: null, bar: null, arrow: null };

/**
 * The bosses as drawn beyond their sprites (specs/019-bosses-anvil research.md R13, R17): one
 * Graphics on the floor, under the characters, redrawn every frame with each locked area's dashed
 * danger-red contour and its growing fill, both pulsing; the boss's pose cues; and the boss HUD of
 * the interface camera (the alarm banner and edge pulse, the arrow to a boss out of view and the
 * boss health bar). Reads the run state only.
 */
export class BossLayer {
  readonly floor: Phaser.GameObjects.Graphics;
  private hud!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.floor = scene.add.graphics();
  }

  /** Creates the boss HUD's objects for the interface camera and returns them. */
  createHud(scene: Phaser.Scene): Phaser.GameObjects.GameObject[] {
    const style = (size: number, color: string) => ({
      fontFamily: TEXT_STYLE.fontFamily,
      fontStyle: 'bold',
      color,
      fontSize: `${size}px`,
      align: 'center',
    });
    this.hud = scene.add.graphics();
    this.nameText = scene.add
      .text(0, 0, '', style(BOSS_HUD_STYLE.nameFontPx, TEXT_STYLE.color))
      .setOrigin(0.5, 0)
      .setVisible(false);
    this.bannerText = scene.add
      .text(0, 0, '', style(BOSS_HUD_STYLE.bannerFontPx, DANGER_CSS))
      .setOrigin(0.5)
      .setVisible(false);
    return [this.hud, this.nameText, this.bannerText];
  }

  /**
   * Draws every burning path and every warning of `state` at run time `at` (the tick plus the
   * frame's share of the next one) and appends one danger-red light per burn and per warning, at
   * the area's centre, to `lights`.
   */
  draw(state: RunState, at: number, lights: PlacedLight[]): void {
    const g = this.floor;
    g.clear();
    // Burning paths, flickering, under the warnings (specs/024-bosses-streak-glyph research.md R12).
    for (const burn of state.burns) {
      g.fillStyle(DANGER_RED, burnAlpha(Math.floor(at)));
      for (const part of pathQuads(burn, burn.halfWidth, pathLength(burn))) fillQuad(g, part);
      const middle = pathMiddle(burn);
      lights.push({
        x: middle.x,
        y: middle.y,
        radius: WARNING_STYLE.light.radius,
        color: DANGER_RED,
        intensity: WARNING_STYLE.light.intensity,
      });
    }
    const pulse = warningPulse(at);
    for (const warning of state.warnings) {
      const fill = warningFill(warning, at);
      g.fillStyle(DANGER_RED, WARNING_STYLE.fillAlpha * pulse);
      if (fill.kind === 'circle') {
        if (fill.radius > 0) g.fillCircle(fill.x, fill.y, fill.radius);
      } else if (fill.kind === 'lane') {
        fillQuad(g, fill.corners);
      } else {
        for (const part of fill.parts) fillQuad(g, part);
      }
      g.lineStyle(WARNING_STYLE.contourWidth, DANGER_RED, WARNING_STYLE.contourAlpha * pulse);
      for (const dash of warningContour(warning, at)) {
        g.lineBetween(dash.x1, dash.y1, dash.x2, dash.y2);
      }
      const centre = warningCentre(warning);
      lights.push({
        x: centre.x,
        y: centre.y,
        radius: WARNING_STYLE.light.radius,
        color: DANGER_RED,
        intensity: WARNING_STYLE.light.intensity * pulse,
      });
    }
  }

  /**
   * Applies the pose cues of the boss whose body is `enemy` to its placed `image` at run time `at`
   * (research.md R17): a shake and two glowing eyes (a small additive glow in `air` and a light
   * each in `lights`) before a Charge, a rise before a Slam and a drop at its impact.
   */
  pose(
    image: Phaser.GameObjects.Image,
    enemy: Enemy,
    state: RunState,
    at: number,
    air: Phaser.GameObjects.Graphics,
    lights: PlacedLight[],
  ): void {
    if (!isBossKind(enemy.kind)) return;
    const boss = state.bosses.find((b) => b.id === enemy.id);
    if (boss === undefined) return;
    const warning = state.warnings.find((w) => w.boss === boss.id) ?? null;
    const pose = bossPose(boss, at, warning);
    image.setPosition(image.x + pose.dx, image.y + pose.dy);
    if (!pose.eyes) return;
    const glow = EFFECT_STYLE.attackWarn;
    const pulse = warningPulse(at);
    const side = image.flipX ? -1 : 1;
    for (const eye of BOSS_EYES[enemy.kind as BossKind]) {
      const x = image.x + side * eye.x;
      const y = image.y + eye.y;
      air.fillStyle(glow.halo, 0.6 * pulse);
      air.fillRect(x - glow.haloSize / 2, y - glow.haloSize / 2, glow.haloSize, glow.haloSize);
      air.fillStyle(glow.core, pulse);
      air.fillRect(x - glow.size / 2, y - glow.size / 2, glow.size, glow.size);
      lights.push({ x, y, color: DANGER_RED, ...WARNING_STYLE.eyeLight });
    }
  }

  /**
   * Draws the boss HUD on a `width` × `height` screen and returns what it shows: the banner and the
   * edge pulse while the alarm runs (`alarm ≤ tick < arrive`), the magenta health bar with the
   * boss's name while a boss lives, and the arrow while that boss's centre, at `bossScreen` in CSS
   * pixels, is outside the screen. `shown` false (results, pause screen, offer) hides it all but
   * still reports it.
   */
  drawHud(
    state: RunState,
    width: number,
    height: number,
    bossScreen: { readonly x: number; readonly y: number } | null,
    shown: boolean,
  ): BossHudView {
    const g = this.hud;
    g.clear();
    const layout = bossHudLayout(width, height);
    const next = state.bossNext;
    const alarm =
      next.alarm !== null && next.arrive !== null && next.side !== null && state.tick >= next.alarm
        ? state.tick < next.arrive
          ? next.side
          : null
        : null;
    const banner = alarm === null ? null : { text: bossBanner(bossName(next.kind)), side: alarm };
    const boss = state.bosses[0];
    const body = boss === undefined ? undefined : state.enemies.find((e) => e.id === boss.id);
    const bar =
      boss === undefined || body === undefined
        ? null
        : {
            rect: layout.bar,
            name: bossName(boss.kind),
            share: Math.max(0, Math.min(1, body.health / boss.maxHealth)),
          };
    const arrowAt =
      bar === null || bossScreen === null
        ? null
        : bossArrow(bossScreen.x, bossScreen.y, width, height, layout.avoid);

    this.bannerText.setVisible(shown && banner !== null);
    this.nameText.setVisible(shown && bar !== null);
    if (shown && banner !== null) {
      this.bannerText.setText(banner.text).setPosition(layout.banner.x, layout.banner.y);
      const style = BOSS_HUD_STYLE.edgeAlpha;
      const wave =
        0.5 + 0.5 * Math.cos(((state.tick % style.periodTicks) / style.periodTicks) * 2 * Math.PI);
      const edge = edgeBand(banner.side, width, height);
      g.fillStyle(DANGER_RED, style.low + (style.high - style.low) * wave);
      g.fillRect(edge.x, edge.y, edge.width, edge.height);
    }
    if (shown && bar !== null) {
      const r = bar.rect;
      g.fillStyle(BOSS_HUD_STYLE.barBack, 1);
      g.fillRect(r.x, r.y, r.width, r.height);
      g.fillStyle(BOSS_HUD_STYLE.barFill, 1);
      g.fillRect(r.x, r.y, Math.round(r.width * bar.share), r.height);
      this.nameText.setText(bar.name).setPosition(r.x + r.width / 2, layout.name.y);
    }
    if (shown && arrowAt !== null) {
      const { x, y, dx, dy } = arrowAt;
      const tipX = x + (dx * ARROW_LENGTH) / 2;
      const tipY = y + (dy * ARROW_LENGTH) / 2;
      const baseX = x - (dx * ARROW_LENGTH) / 2;
      const baseY = y - (dy * ARROW_LENGTH) / 2;
      g.fillStyle(DANGER_RED, 1);
      g.fillTriangle(
        tipX,
        tipY,
        baseX - dy * ARROW_WIDTH,
        baseY + dx * ARROW_WIDTH,
        baseX + dy * ARROW_WIDTH,
        baseY - dx * ARROW_WIDTH,
      );
    }
    return {
      banner,
      bar,
      arrow: arrowAt === null ? null : { x: arrowAt.x, y: arrowAt.y },
    };
  }

  /** Clears the drawing (a new run). */
  clear(): void {
    this.floor.clear();
    this.hud?.clear();
    this.nameText?.setVisible(false);
    this.bannerText?.setVisible(false);
  }
}
