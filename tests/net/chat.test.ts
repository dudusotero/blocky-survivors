import { describe, expect, it } from 'vitest';
import { BUBBLE_MS, CHAT_INTERVAL_MS, chatAllowed, createChatBubbles } from '../../src/net/chat';

// specs/027-coop-quick-chat data-model.md "Send rule" and "Bubble table" (task T003, SC-001).

describe('send rule', () => {
  it('allows one send a second', () => {
    expect(CHAT_INTERVAL_MS).toBe(1000);
    expect(chatAllowed(null, 0)).toBe(true);
    expect(chatAllowed(5000, 5900)).toBe(false);
    expect(chatAllowed(5000, 6000)).toBe(true);
  });
});

describe('bubble table', () => {
  it('shows a bubble for 3 s', () => {
    const bubbles = createChatBubbles();
    bubbles.show(1, 2, 1000);
    expect(bubbles.active(1000)).toEqual([{ player: 1, msg: 2, shownAt: 1000, timeLeft: 3 }]);
    expect(bubbles.active(1000 + BUBBLE_MS - 1)).toHaveLength(1);
    expect(bubbles.active(1000 + BUBBLE_MS)).toEqual([]);
  });

  it('replaces a player older bubble with the newer message', () => {
    const bubbles = createChatBubbles();
    bubbles.show(0, 0, 0);
    bubbles.show(0, 5, 2000);
    expect(bubbles.active(3500)).toEqual([{ player: 0, msg: 5, shownAt: 2000, timeLeft: 1.5 }]);
  });

  it('lists bubbles in player id order and clears them', () => {
    const bubbles = createChatBubbles();
    bubbles.show(3, 1, 0);
    bubbles.show(0, 4, 10);
    bubbles.show(2, 7, 20);
    expect(bubbles.active(100).map((b) => b.player)).toEqual([0, 2, 3]);
    bubbles.clear();
    expect(bubbles.active(100)).toEqual([]);
  });
});
