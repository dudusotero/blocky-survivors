import type Phaser from 'phaser';

/** Read-only view of the game for automated checks and developers. */
export interface DebugSnapshot {
  /** Key of the scene drawn on top, for example `title`. */
  readonly scene: string | undefined;
  /** Seed of the game rules (`?seed=<n>`, or picked at load). */
  readonly seed: number;
}

/**
 * Debug and test API, installed only with `?debug=1` as `window.__blocky`. Features extend the
 * snapshot with the run state and a state hash, and add pause and step controls.
 */
export interface DebugApi {
  snapshot(): DebugSnapshot;
}

declare global {
  interface Window {
    __blocky?: DebugApi;
  }
}

export function installDebugApi(getScene: () => string | undefined, seed: number): DebugApi {
  const api: DebugApi = Object.freeze({
    snapshot: () => Object.freeze({ scene: getScene(), seed }),
  });
  window.__blocky = api;
  return api;
}

/** Key of the active scene drawn last, that is, on top. */
export function topSceneKey(game: Phaser.Game): string | undefined {
  return game.scene.getScenes(true, true)[0]?.scene.key;
}
