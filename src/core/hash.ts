import type { RunState } from './types';

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * 32-bit FNV-1a over the UTF-16 code units of `JSON.stringify(state)`, as an unsigned integer.
 * Key order is fixed by construction. Number formatting follows ECMAScript's shortest round-trip
 * rule, which all major engines implement the same way (the cross-browser hash check by Web QA is
 * the proof). Meant for desync checks and the debug snapshot, not for every frame.
 */
export function hashState(state: RunState): number {
  const text = JSON.stringify(state);
  let hash = FNV_OFFSET;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}
