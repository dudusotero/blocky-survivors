import type Phaser from 'phaser';
import { VISUALS, type Visual, type VisualKey } from '../assets/manifest';
import { PULSE_INTERVAL } from '../core/balance';
import { HERO_STATS } from '../core/heroes';
import type { HeroKind, Player } from '../core/types';
import { pulseHalf } from '../core/upgrades';

/** Game object that draws a visual key: a flat shape today, a sprite once art replaces it. */
export type VisualObject = Phaser.GameObjects.Rectangle;

/** Adds the game object for `key` at (x, y). Scenes draw entities only through this helper. */
export function addVisual(scene: Phaser.Scene, key: VisualKey, x: number, y: number): VisualObject {
  const visual: Visual = VISUALS[key];
  return scene.add.rectangle(x, y, visual.size, visual.size, visual.color, visual.alpha ?? 1);
}

/** Visual key of a hero kind. */
export function heroVisual(hero: HeroKind): VisualKey {
  return `hero.${hero}`;
}

/** Ticks the Pulse flash stays on screen after each pulse, less than `PULSE_INTERVAL` (research.md R8). */
export const PULSE_FLASH_TICKS = 6;

/**
 * Whether the Pulse flash shows at `tick` for a Pulse whose next pulse is `cooldown` ticks away: for
 * `PULSE_FLASH_TICKS` ticks from each pulse (the cooldown was just reset to `PULSE_INTERVAL`),
 * never before the first pulse.
 */
export function pulseFlashShown(cooldown: number, tick: number): boolean {
  return tick >= PULSE_INTERVAL && PULSE_INTERVAL - cooldown < PULSE_FLASH_TICKS;
}

/**
 * Draws Brick's Pulse around `player` drawn at (x, y): `area` (an `effect.pulse` object) always
 * shows while the hero lives, sized to the core's `2 × pulseHalf`, and `flash` (an
 * `effect.pulseFlash` object) shows over it right after each pulse. Both stay hidden for heroes
 * without Pulse and once the hero is down.
 */
export function drawPulse(
  area: VisualObject,
  flash: VisualObject,
  player: Player,
  x: number,
  y: number,
  tick: number,
): void {
  if (HERO_STATS[player.hero].weapon !== 'pulse' || player.health <= 0) {
    area.setVisible(false);
    flash.setVisible(false);
    return;
  }
  const side = 2 * pulseHalf(player);
  area
    .setPosition(x, y)
    .setScale(side / VISUALS['effect.pulse'].size)
    .setVisible(true);
  flash
    .setPosition(x, y)
    .setScale(side / VISUALS['effect.pulseFlash'].size)
    .setVisible(pulseFlashShown(player.cooldown, tick));
}

/**
 * Placement of a `weapon.tether` object (a square of side `VISUALS['weapon.tether'].size`) drawn
 * from (fromX, fromY) to (toX, toY): centred between them, stretched along x to the distance and
 * rotated to the direction. View-only math (`Math.atan2` is allowed outside `src/core/`).
 */
export function tetherTransform(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): { x: number; y: number; scaleX: number; rotation: number } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  return {
    x: fromX + dx / 2,
    y: fromY + dy / 2,
    scaleX: Math.sqrt(dx * dx + dy * dy) / VISUALS['weapon.tether'].size,
    rotation: Math.atan2(dy, dx),
  };
}

/** Draws `tether` (a `weapon.tether` object) from (fromX, fromY) to (toX, toY) and shows it. */
export function drawTether(
  tether: VisualObject,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): void {
  const t = tetherTransform(fromX, fromY, toX, toY);
  tether.setPosition(t.x, t.y).setScale(t.scaleX, 1).setRotation(t.rotation).setVisible(true);
}

/** An entity with an id, its position at this tick and at the previous one. */
export interface Positioned {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly px: number;
  readonly py: number;
}

/** Position to draw `entity` at, `alpha` (0..1) of the way from its previous to its current tick. */
export function interpolate(entity: Positioned, alpha: number): { x: number; y: number } {
  return {
    x: entity.px + (entity.x - entity.px) * alpha,
    y: entity.py + (entity.y - entity.py) * alpha,
  };
}

interface Slot {
  readonly object: VisualObject;
  /** Id of the entity this object draws, or -1 while free. */
  id: number;
  /** Frame number of the last `sync` that drew this slot. */
  seen: number;
}

/**
 * A fixed number of game objects for one visual key, created once and reused, so drawing never
 * creates or destroys objects. Each frame `sync` matches the objects to entities by id: an entity
 * keeps its object for as long as it lives, unused objects are hidden.
 */
export class VisualPool {
  readonly objects: readonly VisualObject[];
  private readonly slots: Slot[];
  private readonly byId = new Map<number, Slot>();
  private frame = 0;

  constructor(scene: Phaser.Scene, key: VisualKey, capacity: number) {
    this.slots = [];
    for (let i = 0; i < capacity; i++) {
      const object = addVisual(scene, key, 0, 0).setVisible(false);
      this.slots.push({ object, id: -1, seen: -1 });
    }
    this.objects = this.slots.map((slot) => slot.object);
  }

  /** Draws `entities` (at most the pool capacity) at their interpolated positions. */
  sync(entities: readonly Positioned[], alpha: number): void {
    this.frame += 1;
    const frame = this.frame;
    // Mark the slots whose entity still exists, release the others, then draw.
    for (const entity of entities) {
      const slot = this.byId.get(entity.id);
      if (slot !== undefined) slot.seen = frame;
    }
    for (const slot of this.slots) {
      if (slot.id >= 0 && slot.seen !== frame) {
        this.byId.delete(slot.id);
        slot.id = -1;
        slot.object.setVisible(false);
      }
    }
    let free = 0;
    for (const entity of entities) {
      let slot = this.byId.get(entity.id);
      if (slot === undefined) {
        while (free < this.slots.length && this.slots[free]!.id >= 0) free += 1;
        slot = this.slots[free];
        if (slot === undefined) continue; // more entities than the pool holds: not drawn
        slot.id = entity.id;
        slot.seen = frame;
        this.byId.set(entity.id, slot);
      }
      const { x, y } = interpolate(entity, alpha);
      slot.object.setPosition(x, y).setVisible(true);
    }
  }

  /** Hides every object and forgets all entities. */
  clear(): void {
    this.byId.clear();
    for (const slot of this.slots) {
      slot.id = -1;
      slot.seen = -1;
      slot.object.setVisible(false);
    }
  }
}
