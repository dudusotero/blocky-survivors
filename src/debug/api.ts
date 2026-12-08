import type Phaser from 'phaser';
import { hashState } from '../core/hash';
import type { EnemyKind, GameEventKind, HeroKind, UpgradeKind, UpgradeLevels } from '../core/types';
import { xpToNext } from '../core/upgrades';
import type { GameSession } from '../scenes/GameScene';

/** The current run as automated checks see it (contracts/debug-api.md). */
export interface RunSnapshot {
  readonly tick: number;
  /** `paused` while the scene does not step the run; `over` wins once the run has ended. */
  readonly phase: 'running' | 'paused' | 'over';
  readonly players: readonly {
    readonly id: number;
    /** The player's hero, fixed for the run. */
    readonly hero: HeroKind;
    readonly x: number;
    readonly y: number;
    readonly health: number;
    /** Starts at 1. */
    readonly level: number;
    /** Experience toward the next level. */
    readonly xp: number;
    /** Experience the current level needs. */
    readonly xpToNext: number;
    /** Level of each upgrade, in kind order; all ten kinds for every hero. */
    readonly upgrades: Readonly<UpgradeLevels>;
    /** The pending offer with the level each upgrade would reach, or null when none is shown. */
    readonly offer: readonly { readonly kind: UpgradeKind; readonly level: number }[] | null;
  }[];
  /** Enemies alive, all kinds together. */
  readonly enemies: number;
  /** Enemies alive of each kind; the three counts add up to `enemies`. */
  readonly enemiesByKind: Readonly<Record<EnemyKind, number>>;
  readonly kills: number;
  /** Gems on the field, at most 200. */
  readonly gems: number;
  /** `hashState` of the core state, unsigned 32-bit. */
  readonly hash: number;
  /** Game events of the last step that changed the run (copy of `state.events`). */
  readonly events: readonly {
    readonly kind: GameEventKind;
    readonly player: number;
    readonly enemy: EnemyKind | null;
    readonly count: number;
  }[];
}

/** Read-only view of the game for automated checks and developers. */
export interface DebugSnapshot {
  /** Key of the scene drawn on top, for example `title` or `game`. */
  readonly scene: string | undefined;
  /** Seed of the current run, or the page seed before a run exists. */
  readonly seed: number;
  /** The current run, or null until a run exists. */
  readonly run: RunSnapshot | null;
}

/** Debug and test API, installed only with `?debug=1` as `window.__blocky`. */
export interface DebugApi {
  snapshot(): DebugSnapshot;
  /** Same effect as the player's pause; no-op without a run or after game over. */
  pause(): void;
  /** Same effect as the player's resume; no-op without a run or after game over. */
  resume(): void;
  /**
   * Only while the run is paused: runs up to `ticks` core ticks (integer ≥ 1) with no input for
   * every player, stopping early at game over or at a level-up, whose offer holds the run until a
   * choice is made through the normal input after `resume()`; the run stays paused. Returns the
   * new snapshot.
   */
  step(ticks: number): DebugSnapshot;
}

declare global {
  interface Window {
    __blocky?: DebugApi;
  }
}

function runSnapshot(session: GameSession): RunSnapshot {
  const { state } = session;
  return Object.freeze({
    tick: state.tick,
    phase: state.phase === 'over' ? 'over' : session.paused ? 'paused' : 'running',
    players: Object.freeze(
      state.players.map((p) =>
        Object.freeze({
          id: p.id,
          hero: p.hero,
          x: p.x,
          y: p.y,
          health: p.health,
          level: p.level,
          xp: p.xp,
          xpToNext: xpToNext(p.level),
          upgrades: Object.freeze({ ...p.upgrades }),
          offer:
            p.offer === null
              ? null
              : Object.freeze(
                  p.offer.map((kind) => Object.freeze({ kind, level: p.upgrades[kind] + 1 })),
                ),
        }),
      ),
    ),
    enemies: state.enemies.length,
    enemiesByKind: Object.freeze({
      cube: state.enemies.filter((e) => e.kind === 'cube').length,
      chip: state.enemies.filter((e) => e.kind === 'chip').length,
      slab: state.enemies.filter((e) => e.kind === 'slab').length,
    }),
    kills: state.kills,
    gems: state.gems.length,
    hash: hashState(state),
    events: Object.freeze(state.events.map((event) => Object.freeze({ ...event }))),
  });
}

/** Builds the frozen debug API over the scene key and the active game session. */
export function createDebugApi(
  getScene: () => string | undefined,
  getSession: () => GameSession | null,
  pageSeed: number,
): DebugApi {
  const snapshot = (): DebugSnapshot => {
    const session = getSession();
    return Object.freeze({
      scene: getScene(),
      seed: session?.state.seed ?? pageSeed,
      run: session === null ? null : runSnapshot(session),
    });
  };
  return Object.freeze({
    snapshot,
    pause: () => getSession()?.pause(),
    resume: () => getSession()?.resume(),
    step: (ticks: number) => {
      if (!Number.isInteger(ticks) || ticks < 1) {
        throw new RangeError(`step(ticks): ticks must be a positive integer, got ${ticks}`);
      }
      const session = getSession();
      // After game over the run never advances, however it ended: report it as it is.
      if (session?.state.phase === 'over') return snapshot();
      if (session === null || !session.paused) {
        throw new Error('step(ticks): needs a paused run; call pause() first');
      }
      session.step(ticks);
      return snapshot();
    },
  });
}

export function installDebugApi(
  getScene: () => string | undefined,
  getSession: () => GameSession | null,
  pageSeed: number,
): DebugApi {
  const api = createDebugApi(getScene, getSession, pageSeed);
  window.__blocky = api;
  return api;
}

/** Key of the active scene drawn last, that is, on top. */
export function topSceneKey(game: Phaser.Game): string | undefined {
  return game.scene.getScenes(true, true)[0]?.scene.key;
}
