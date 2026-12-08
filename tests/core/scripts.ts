import { MOVE_AXIS_MAX } from '../../src/core/balance';
import type { InputCommand, RunState } from '../../src/core/types';

/**
 * Input script for player 0: while an offer is pending, choose `pick(offerLength)`; otherwise walk
 * at full speed toward the nearest gem, or stand still when there is none.
 */
export function walkToGems(
  state: RunState,
  pick: (offerLength: number) => number = () => 0,
): InputCommand[] {
  const player = state.players[0]!;
  if (player.offer !== null) return [{ moveX: 0, moveY: 0, choice: pick(player.offer.length) }];
  let best: { dx: number; dy: number; d: number } | undefined;
  for (const gem of state.gems) {
    const dx = gem.x - player.x;
    const dy = gem.y - player.y;
    const d = dx * dx + dy * dy;
    if (best === undefined || d < best.d) best = { dx, dy, d };
  }
  if (best === undefined || best.d === 0) return [{ moveX: 0, moveY: 0 }];
  const length = Math.sqrt(best.d);
  return [
    {
      moveX: Math.round((best.dx / length) * MOVE_AXIS_MAX),
      moveY: Math.round((best.dy / length) * MOVE_AXIS_MAX),
    },
  ];
}
