import { MAX_PLAYERS } from './protocol';

// Co-op quick chat (specs/027-coop-quick-chat data-model.md "Send rule" and "Bubble table",
// research.md R2, R3): the one-message-a-second rule of a sending page and the bubbles a screen
// shows. View and network data only, never in a run; no clock: every call takes the time in ms.

/** Least time between two chat sends of one page (FR-004). */
export const CHAT_INTERVAL_MS = 1000;
/** How long a bubble shows (FR-005), in real time. */
export const BUBBLE_MS = 3000;

/** Whether a page whose last accepted send was at `lastSentAt` (null: never) may send at `now`. */
export function chatAllowed(lastSentAt: number | null, now: number): boolean {
  return lastSentAt === null || now - lastSentAt >= CHAT_INTERVAL_MS;
}

/** One bubble: player `player`'s preset message `msg`, shown at `shownAt` ms. */
export interface ChatBubble {
  readonly player: number;
  readonly msg: number;
  readonly shownAt: number;
}

/** A bubble still showing, with the seconds it has left (0 to 3). */
export interface ActiveBubble extends ChatBubble {
  readonly timeLeft: number;
}

/** The bubbles of one screen: at most one per player id 0 to 3. */
export interface ChatBubbles {
  /** Shows `msg` for `player` from `now`, replacing that player's older bubble. */
  show(player: number, msg: number, now: number): void;
  /** The bubbles still showing at `now`, by player id. */
  active(now: number): ActiveBubble[];
  /** Empties the table (the screen stops showing chat). */
  clear(): void;
}

export function createChatBubbles(): ChatBubbles {
  const entries: (ChatBubble | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
  return {
    show(player, msg, now) {
      if (player < 0 || player >= MAX_PLAYERS) return;
      entries[player] = { player, msg, shownAt: now };
    },
    active(now) {
      const list: ActiveBubble[] = [];
      for (const entry of entries) {
        if (entry === null || now >= entry.shownAt + BUBBLE_MS) continue;
        list.push({ ...entry, timeLeft: (entry.shownAt + BUBBLE_MS - now) / 1000 });
      }
      return list;
    },
    clear() {
      entries.fill(null);
    },
  };
}
