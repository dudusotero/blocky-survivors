import { REVIVE_TICKS } from '../core/balance';
import { HERO_STATS } from '../core/heroes';
import type { RunState } from '../core/types';

/**
 * The co-op marks drawn in the world (specs/022-coop-revive-four research.md R13): the revive ring
 * around a down friend's hero and the tag above each other player's hero. Pure view rules, no
 * Phaser: unit-tested in tests/render/coopMarks.test.ts.
 */

/** Style of the revive ring: radius around the hero's centre, line width, colours and opacities. */
export const REVIVE_RING = {
  radius: 28,
  width: 4,
  /** The full circle under the arc, so a ring at 0 still shows where to stand. */
  trackColor: 0xffffff,
  trackAlpha: 0.25,
  /** The swept arc, the level-up green of the experience bar. */
  color: 0x8cf05a,
  alpha: 1,
} as const;

/**
 * Style of a player tag: font size in CSS pixels (the scene divides it by the camera zoom, so the tag
 * reads the same on a phone), colour, and gap above the hero's top or the ring, in world units.
 */
export const PLAYER_TAG = {
  fontSize: 12,
  color: '#ffffff',
  gap: 6,
} as const;

/** One revive ring to draw. */
export interface ReviveRingMark {
  readonly player: number;
  /** Swept part of the turn: `revive / REVIVE_TICKS`, 0 to 1. */
  readonly share: number;
}

/**
 * The rings of a run: one per down, not away player while it runs, only with more than one player
 * (a gone or left player is away, so it has none; FR-001, FR-004).
 */
export function reviveRingMarks(state: RunState): ReviveRingMark[] {
  if (state.players.length < 2 || state.phase !== 'running') return [];
  return state.players
    .filter((p) => p.health <= 0 && !p.away)
    .map((p) => ({ player: p.id, share: Math.min(1, p.revive / REVIVE_TICKS) }));
}

/** One tag to draw: "P2" above player 2's hero. */
export interface PlayerTagMark {
  readonly player: number;
  readonly text: string;
  /** Distance from the hero's centre up to the tag's bottom, in world units. */
  readonly above: number;
}

/** The tags of a run: one above each other player's hero, only with more than one player (FR-002). */
export function playerTagMarks(state: RunState, localId: number): PlayerTagMark[] {
  if (state.players.length < 2) return [];
  return state.players
    .filter((p) => p.id !== localId)
    .map((p) => ({
      player: p.id,
      text: `P${p.id + 1}`,
      above: tagAbove(p.hero),
    }));
}

/**
 * Distance from a hero's centre up to its tag's bottom, in world units: clear of a revive ring
 * around the same hero. The local hero, which has no tag, keeps its chat bubble at the same height
 * (specs/027-coop-quick-chat research.md R8).
 */
export function tagAbove(hero: keyof typeof HERO_STATS): number {
  return (
    Math.max(HERO_STATS[hero].half, REVIVE_RING.radius + REVIVE_RING.width / 2) + PLAYER_TAG.gap
  );
}
