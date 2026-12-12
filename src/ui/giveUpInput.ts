/** Button highlighted on the give-up confirmation; it starts on Back. */
export type GiveUpHighlight = 'giveUp' | 'back';

/**
 * Key names the scene maps its key codes (`KeyboardEvent.keyCode`, as `GameScene.onKeyDown`
 * reads them) to for the confirmation (specs/010-give-up/research.md R8). Any other key, O, Q and M
 * included, has no name and does nothing here (M stays the global mute).
 */
export type GiveUpKeyName =
  'Y' | 'N' | 'Escape' | 'P' | 'Left' | 'Up' | 'A' | 'Right' | 'Down' | 'D' | 'Enter' | 'Space';

/** What a key does on the confirmation. */
export type GiveUpKeyAction =
  | { readonly action: 'giveUp' }
  | { readonly action: 'back' }
  | { readonly action: 'highlight'; readonly highlight: GiveUpHighlight }
  | { readonly action: 'none' };

const GIVE_UP: GiveUpKeyAction = { action: 'giveUp' };
const BACK: GiveUpKeyAction = { action: 'back' };
const NONE: GiveUpKeyAction = { action: 'none' };

/**
 * Maps a key on the give-up confirmation to its action (FR-002): Y gives up; N, Escape and P go
 * back to the pause screen; Left, Up and A highlight Give up; Right, Down and D highlight Back;
 * Enter and Space act on the highlighted button; any other key (`null`) does nothing. The input
 * delay is the scene's concern.
 */
export function giveUpKey(key: GiveUpKeyName | null, highlight: GiveUpHighlight): GiveUpKeyAction {
  switch (key) {
    case 'Y':
      return GIVE_UP;
    case 'N':
    case 'Escape':
    case 'P':
      return BACK;
    case 'Left':
    case 'Up':
    case 'A':
      return { action: 'highlight', highlight: 'giveUp' };
    case 'Right':
    case 'Down':
    case 'D':
      return { action: 'highlight', highlight: 'back' };
    case 'Enter':
    case 'Space':
      return highlight === 'giveUp' ? GIVE_UP : BACK;
    default:
      return NONE;
  }
}

/** What a key does on the friend's pause screen in a room (specs/021-online-coop FR-005). */
export type FriendPausedKeyAction = 'leave' | 'pause' | 'none';

/**
 * Maps a key on "Your friend paused": Q opens the Leave confirmation; P and Escape hold this
 * player's own pause too (the run then waits for both to resume); any other key does nothing.
 */
export function friendPausedKey(key: 'Q' | 'P' | 'Escape' | null): FriendPausedKeyAction {
  if (key === 'Q') return 'leave';
  if (key === 'P' || key === 'Escape') return 'pause';
  return 'none';
}

/**
 * Maps a key on the waiting screen (specs/031-coop-wait-reconnect FR-005): Q opens the Leave
 * confirmation; every other key, P and Escape included, does nothing, since the run stands still.
 */
export function waitingForGoneKey(
  key: 'Q' | 'P' | 'Escape' | null,
): Exclude<FriendPausedKeyAction, 'pause'> {
  return key === 'Q' ? 'leave' : 'none';
}
