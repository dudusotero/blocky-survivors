/** The parts of a key event's target that tell whether the player is typing text. */
export interface KeyTargetLike {
  readonly tagName?: string;
  readonly isContentEditable?: boolean;
}

/**
 * Whether a key event's target takes typed text (an input, a textarea or a contenteditable
 * element, such as the room code field), so page-wide shortcuts like M for mute leave it alone.
 */
export function isTextEntryTarget(target: KeyTargetLike | null | undefined): boolean {
  if (target === null || target === undefined) return false;
  if (target.isContentEditable === true) return true;
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA';
}
