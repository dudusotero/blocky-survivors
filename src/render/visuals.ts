import type Phaser from 'phaser';
import { VISUALS, type Visual, type VisualKey } from '../assets/manifest';
import { pulseHalf, pulseTicks, weaponSlot } from '../core/stats';
import type { HeroKind, HopwireStrike, ItemKind, Player } from '../core/types';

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

/** Visual key of an item's icon, or of Breather's. */
export function iconVisual(item: ItemKind | 'breather'): VisualKey {
  return `icon.${item}`;
}

/** Makes an existing `object` draw `key` instead (size, color and opacity from the manifest). */
export function setVisual(object: VisualObject, key: VisualKey): VisualObject {
  const visual: Visual = VISUALS[key];
  return object.setSize(visual.size, visual.size).setFillStyle(visual.color, visual.alpha ?? 1);
}

/**
 * Ticks the Pulse flash stays on screen after each pulse, less than the shortest interval between
 * pulses (`PULSE_MIN_TICKS`, research.md R8).
 */
export const PULSE_FLASH_TICKS = 6;

/**
 * Whether the Pulse flash shows at `tick` for a Pulse of `interval` ticks whose next pulse is
 * `timer` ticks away: for `PULSE_FLASH_TICKS` ticks from each pulse (the timer was just reset to
 * the interval), never before the run's first pulse.
 */
export function pulseFlashShown(timer: number, interval: number, tick: number): boolean {
  return tick >= interval && interval - timer < PULSE_FLASH_TICKS;
}

/**
 * Draws the Pulse around `player` drawn at (x, y): `area` (an `effect.pulse` object) always shows
 * while the hero lives, sized to the core's `2 × pulseHalf`, and `flash` (an `effect.pulseFlash`
 * object) shows over it right after each pulse. Both stay hidden while the hero holds no Pulse and
 * once the hero is down.
 */
export function drawPulse(
  area: VisualObject,
  flash: VisualObject,
  player: Player,
  x: number,
  y: number,
  tick: number,
): void {
  const slot = weaponSlot(player, 'pulse');
  if (slot === undefined || player.health <= 0) {
    area.setVisible(false);
    flash.setVisible(false);
    return;
  }
  const side = 2 * pulseHalf(player, slot);
  area
    .setPosition(x, y)
    .setScale(side / VISUALS['effect.pulse'].size)
    .setVisible(true);
  flash
    .setPosition(x, y)
    .setScale(side / VISUALS['effect.pulseFlash'].size)
    .setVisible(pulseFlashShown(slot.timer, pulseTicks(player, slot), tick));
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
  size: number = VISUALS['weapon.tether'].size,
): { x: number; y: number; scaleX: number; rotation: number } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  return {
    x: fromX + dx / 2,
    y: fromY + dy / 2,
    scaleX: Math.sqrt(dx * dx + dy * dy) / size,
    rotation: Math.atan2(dy, dx),
  };
}

/**
 * Draws `tether` (a line object of the visual `key`, `weapon.tether` by default) from (fromX, fromY)
 * to (toX, toY) and shows it.
 */
export function drawTether(
  tether: VisualObject,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  key: VisualKey = 'weapon.tether',
): void {
  const t = tetherTransform(fromX, fromY, toX, toY, VISUALS[key].size);
  tether.setPosition(t.x, t.y).setScale(t.scaleX, 1).setRotation(t.rotation).setVisible(true);
}

/** Ticks Hopwire's links stay on screen after each strike (specs/011-new-weapons-1 FR-002). */
export const HOPWIRE_LINK_TICKS = 12;

/** One straight link of a Hopwire strike, in world units. */
export interface Link {
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
}

/**
 * The links to draw at run tick `tick` for a Hopwire summary: from the holder to the first hit
 * enemy and between hit enemies, for `HOPWIRE_LINK_TICKS` ticks after the strike (the strike
 * happens during tick `lastStrike.tick`, which the run shows next as `lastStrike.tick + 1`); none
 * before the first strike or after that.
 */
export function hopwireLinks(
  summary: { readonly lastStrike: HopwireStrike | null },
  tick: number,
): Link[] {
  const strike = summary.lastStrike;
  if (strike === null) return [];
  const age = tick - strike.tick;
  if (age < 1 || age > HOPWIRE_LINK_TICKS) return [];
  const links: Link[] = [];
  for (let i = 1; i < strike.points.length; i++) {
    const from = strike.points[i - 1]!;
    const to = strike.points[i]!;
    links.push({ fromX: from.x, fromY: from.y, toX: to.x, toY: to.y });
  }
  return links;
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
