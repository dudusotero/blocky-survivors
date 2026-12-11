import { REVIVE_HEALTH_SHARE, REVIVE_RADIUS, REVIVE_TICKS } from './balance';
import { recordEvent } from './events';
import { maxHealth } from './stats';
import type { RunState } from './types';

/**
 * Revive step of an ordinary tick (specs/022-coop-revive-four FR-001, research.md R1), run after
 * contact damage and regeneration and only with more than one player. For each down hero in id
 * order: an away hero keeps progress 0; otherwise its progress rises by one while at least one
 * living hero's centre is within `REVIVE_RADIUS` of its centre (several count once) and falls by one,
 * never below 0, otherwise. At `REVIVE_TICKS` the hero is back with `REVIVE_HEALTH_SHARE` of its max
 * health, its progress returns to 0 and the step records a `revive` event for it; its build, level,
 * experience and offers are untouched. The heroes that count as living are those living when the
 * step starts, so a hero revived here helps nobody else before the next tick.
 */
export function updateReviving(state: RunState): void {
  if (state.players.length < 2) return;
  const limit = REVIVE_RADIUS * REVIVE_RADIUS;
  const living = state.players.filter((player) => player.health > 0);
  for (const player of state.players) {
    if (player.health > 0) continue;
    if (player.away) {
      player.revive = 0;
      continue;
    }
    const near = living.some((other) => {
      const dx = other.x - player.x;
      const dy = other.y - player.y;
      return dx * dx + dy * dy <= limit;
    });
    player.revive = near ? player.revive + 1 : Math.max(0, player.revive - 1);
    if (player.revive >= REVIVE_TICKS) {
      player.health = maxHealth(player) * REVIVE_HEALTH_SHARE;
      player.revive = 0;
      recordEvent(state, 'revive', player.id);
    }
  }
}
