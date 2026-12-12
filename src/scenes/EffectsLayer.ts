import Phaser from 'phaser';
import { EFFECT_STYLE, GLOW_TEXTURE, LIGHTING } from '../assets/manifest';
import type { RunState } from '../core/types';
import {
  assignSteadyLights,
  LIGHT_CAP,
  type SteadyKind,
  type SteadySource,
  TRAIL_CAP,
} from '../render/effects/budget';
import type { EffectsEngine, EffectsFrame } from '../render/effects/engine';
import { paintPulseGrowth } from '../render/effects/growth';
import { drawMoments } from '../render/effects/moments';
import { particleLook } from '../render/effects/particles';
import { paintOverclockHeroes, paintShells, paintZipStreaks } from '../render/effects/skills';
import { type HeroAt, paintWeaponEffects } from '../render/effects/weapons';

/** A light of the field as one frame places it. */
export interface PlacedLight {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly color: number;
  readonly intensity: number;
}

/**
 * A fixed set of `LIGHT_CAP` lights, created once and only moved, recoloured and switched on or off
 * each frame (specs/017-power-glow research.md R1, FR-006).
 */
export interface LightPool {
  /** Shows exactly `lights` (at most `LIGHT_CAP`) and hides the rest. */
  show(lights: readonly PlacedLight[]): void;
}

/**
 * The field's lights as measured on the throttled phone (research.md R1, R10): Phaser 4's point
 * lights light only the characters (heroes and enemies, small areas), while the floor is lit by an
 * additive soft glow of the same colour and reach (the fake-light fallback), since per-pixel lighting
 * of the whole floor doubled the frame time.
 */
class FieldLightPool implements LightPool {
  private readonly lights: Phaser.GameObjects.Light[];
  /** One floor glow per light, in the ground layer over the grid. */
  readonly glows: Phaser.GameObjects.Image[];

  constructor(scene: Phaser.Scene) {
    this.glows = Array.from({ length: LIGHT_CAP }, () =>
      scene.add.image(0, 0, GLOW_TEXTURE.key).setBlendMode(Phaser.BlendModes.ADD).setVisible(false),
    );
    scene.lights.enable().setAmbientColor(LIGHTING.ambient);
    this.lights = Array.from({ length: LIGHT_CAP }, () =>
      scene.lights
        .addLight(0, 0, LIGHTING.heroRadius, 0xffffff, 0)
        .setZNormal(LIGHTING.zNormal)
        .setVisible(false),
    );
  }

  show(placed: readonly PlacedLight[]): void {
    this.lights.forEach((light, i) => {
      const p = placed[i];
      const glow = this.glows[i]!;
      if (p === undefined) {
        light.setVisible(false);
        glow.setVisible(false);
        return;
      }
      glow
        .setPosition(p.x, p.y)
        .setDisplaySize(2 * p.radius, 2 * p.radius)
        .setTint(p.color)
        .setAlpha(Math.min(1, p.intensity * LIGHTING.floorGlow))
        .setVisible(true);
      light
        .setPosition(p.x, p.y)
        .setRadius(p.radius)
        .setZNormal(LIGHTING.zNormal)
        .setColor(p.color)
        .setIntensity(p.intensity)
        .setVisible(true);
    });
  }
}

/** A steady light source of this frame: a Satellite, a Tagalong drone or Emberstep's newest tile. */
interface SteadyLight extends SteadySource, PlacedLight {
  kind: SteadyKind;
  distance: number;
  x: number;
  y: number;
  radius: number;
  color: number;
  intensity: number;
}

/** Effect kinds whose flash light takes its colour and reach from their manifest style. */
const FLASH_STYLE: Partial<Record<string, { readonly halo: number; readonly haloSize: number }>> =
  EFFECT_STYLE;
/** Ticks a flash light takes to fade out, at most (research.md R7). */
const FLASH_TICKS = 8;

/**
 * The effects as drawn (research.md R13): two additive Graphics redrawn every frame, `floorFx` in
 * the ground layer under the characters and `airFx` over every weapon, plus the light pool. Both
 * Graphics belong to the world camera only.
 */
export class EffectsLayer {
  readonly floorFx: Phaser.GameObjects.Graphics;
  readonly airFx: Phaser.GameObjects.Graphics;
  /** The floor glows of the lights, for the ground layer right over the grid. */
  readonly floorGlows: readonly Phaser.GameObjects.Image[];
  private readonly lights: LightPool;
  private readonly placed: PlacedLight[] = [];
  /** The steady sources of this frame; records are reused from frame to frame. */
  private readonly steady: SteadyLight[] = [];
  private steadyCount = 0;
  /** Trails of moving sources drawn this frame. */
  private trails = 0;

  constructor(scene: Phaser.Scene) {
    EffectsLayer.createGlowTexture(scene);
    this.floorFx = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.airFx = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const lights = new FieldLightPool(scene);
    this.floorGlows = lights.glows;
    this.lights = lights;
  }

  /** Starts a frame: clears both Graphics and forgets the last frame's steady sources and trails. */
  begin(): void {
    this.floorFx.clear();
    this.airFx.clear();
    this.steadyCount = 0;
    this.trails = 0;
  }

  /** Adds a steady light source of this frame (research.md R7); it gets a light by priority. */
  addSteady(
    kind: SteadyKind,
    x: number,
    y: number,
    distance: number,
    light: { readonly color: number; readonly radius: number; readonly intensity: number },
  ): void {
    const record = this.steady[this.steadyCount] ?? ({} as SteadyLight);
    record.kind = kind;
    record.x = x;
    record.y = y;
    record.distance = distance;
    record.color = light.color;
    record.radius = light.radius;
    record.intensity = light.intensity;
    this.steady[this.steadyCount++] = record;
  }

  /**
   * Whether a moving source (Bolt, Satellite, Skimmer tile) may draw its trail this frame: while
   * trails, with the effects' own, stay under `TRAIL_CAP` (FR-006).
   */
  takeTrail(engine: EffectsEngine): boolean {
    if (this.trails + engine.ownTrails() >= TRAIL_CAP) return false;
    this.trails++;
    return true;
  }

  /**
   * Draws one frame: the heroes' lights (always kept), the steady lights by priority, then the flash
   * lights of live effects, the started weapon effects' shapes, Pulse's growth moments and every live particle as an
   * additive square, then the skills (Zip's streak, Bulwark's shell and Overclock's glow on its hero,
   * at constant brightness with `reduce`) and the shared moments (gem glows and streaks, level-up
   * beams); tells the engine how many heroes' and steady lights and trails it drew, for the live
   * counts. Call `begin()` first, before the weapons paint their glows.
   */
  draw(
    engine: EffectsEngine,
    frame: EffectsFrame,
    heroes: readonly PlacedLight[],
    state: RunState,
    heroAt: HeroAt,
    reduce: boolean,
  ): void {
    const placed = this.placed;
    placed.length = 0;
    for (const hero of heroes) if (placed.length < LIGHT_CAP) placed.push(hero);
    const sources = this.steady.slice(0, this.steadyCount);
    for (const light of assignSteadyLights(sources, heroes.length)) placed.push(light);
    const steady = placed.length;
    const at = frame.tick + frame.alpha;
    for (const effect of frame.effects) {
      if (effect.light !== 'flash' || placed.length >= LIGHT_CAP) continue;
      // Pulse's warm flash rides on its grid light-up (research.md R9).
      const style =
        effect.kind === 'pulseGrid' ? EFFECT_STYLE.pulseFlash : FLASH_STYLE[effect.kind];
      const fade =
        1 - Math.min(1, (at - effect.startTick) / Math.min(FLASH_TICKS, effect.duration));
      placed.push({
        x: effect.x,
        y: effect.y,
        radius: style?.haloSize ?? 160,
        color: style?.halo ?? effect.colors[0] ?? 0xffffff,
        intensity: 1.2 * Math.max(0, fade),
      });
    }
    this.lights.show(placed);
    engine.setFrameLights(steady);
    engine.setFrameTrails(this.trails);

    paintWeaponEffects(this.floorFx, this.airFx, frame, state, heroAt);
    paintPulseGrowth(this.floorFx, frame, state, heroAt);
    const air = this.airFx;
    for (const p of frame.particles) {
      if (!p.active) continue;
      const look = particleLook(p, at - p.startTick);
      if (look.alpha <= 0) continue;
      const h = look.size / 2;
      const c = Math.cos(look.rotation) * h;
      const s = Math.sin(look.rotation) * h;
      air.fillStyle(p.color, look.alpha);
      // A square turned by its rotation, as two triangles.
      const ax = look.x - c + s;
      const ay = look.y - s - c;
      const cx = look.x + c - s;
      const cy = look.y + s + c;
      air.fillTriangle(ax, ay, look.x + c + s, look.y + s - c, cx, cy);
      air.fillTriangle(ax, ay, cx, cy, look.x - c - s, look.y - s + c);
    }
    paintZipStreaks(air, frame);
    paintShells(air, state, at, reduce, heroAt);
    paintOverclockHeroes(this.floorFx, state, heroAt);
    drawMoments(this.floorFx, air, frame, state);
  }

  /** The soft round falloff texture, generated once (research.md R2). */
  private static createGlowTexture(scene: Phaser.Scene): void {
    if (scene.textures.exists(GLOW_TEXTURE.key)) return;
    const size = GLOW_TEXTURE.size;
    const texture = scene.textures.createCanvas(GLOW_TEXTURE.key, size, size);
    if (texture === null) return;
    const ctx = texture.getContext();
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    texture.refresh();
  }
}
