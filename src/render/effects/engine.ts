import type { EnemyKind, RunState, Warning } from '../../core/types';
import { burstSize, type Counts, grant } from './budget';
import { pulseHalfOf } from './growth';
import { type Burst, type Particle, ParticlePool, TrailPool } from './particles';
import type { ViewRandom } from './random';
import { type Effects, STARTED_KEYS, type StartedKey } from './service';

/** Kinds of effects: every `started` key but `flash` and `shake`, plus the parts counted elsewhere. */
export type EffectKind =
  | Exclude<StartedKey, 'flash' | 'shake'>
  | 'boltMuzzle'
  | 'emberFlare'
  | 'pulseGrid'
  /** Sparks on a hit that no `started` key counts (Hopwire's later hits, Swath's hits). */
  | 'sparks'
  /** An impact's burst at a landing's further areas, counted with its `attackImpact` (spec 024). */
  | 'impactBurst';

/** A live effect (specs/017-power-glow data-model.md Effect). */
export interface Effect {
  readonly kind: EffectKind;
  /** Player whose weapon or hero it belongs to. */
  readonly player: number;
  /** World position at its start; arcs, tracers and sweeps also have an end point. */
  readonly x: number;
  readonly y: number;
  readonly toX: number;
  readonly toY: number;
  /** Run tick it starts at. */
  readonly startTick: number;
  /** Ticks; it ends once `tick − startTick ≥ duration`. */
  readonly duration: number;
  /** Particles granted to its burst. */
  readonly particles: number;
  readonly trail: boolean;
  /** Its flash light, when one was granted. */
  readonly light: 'flash' | null;
  readonly colors: readonly number[];
  /** Pulse's growth moment: old and new half side, and whether it is Plateshock's (specs/020). */
  readonly growth?: Growth;
  /** Started while Reduce effects was on and given its `reducedDuration` (specs/020 research.md R6). */
  readonly reduced: boolean;
}

/** The sizes of a Pulse growth moment (specs/020-pulse-growth data-model.md). */
export interface Growth {
  readonly from: number;
  readonly to: number;
  /** The slot is Plateshock: the copy follows its double plated edge. */
  readonly plated: boolean;
}

/** What a detector asks to start; the engine grants its particles, trail and light. */
export interface EffectStart {
  readonly kind: EffectKind;
  readonly player: number;
  readonly x: number;
  readonly y: number;
  readonly toX?: number;
  readonly toY?: number;
  readonly duration: number;
  readonly colors: readonly number[];
  /** Its burst of particles, before the limits. */
  readonly burst?: Omit<Burst, 'x' | 'y' | 'colors'>;
  readonly trail?: boolean;
  /** The moving source its trail follows; with a granted trail the engine starts it in the pool. */
  readonly trailSource?: string;
  /** Asks for a light flash (none starts while Reduce effects is on). */
  readonly flash?: boolean;
  /** Asks for a camera shake (none starts while Reduce effects is on). */
  readonly shake?: boolean;
  /**
   * Starts only while Reduce effects is off: effects that are all flash (Bolt's muzzle flash,
   * Pulse's grid light-up, Emberstep's flare; research.md R9).
   */
  readonly reducible?: boolean;
  /** Pulse's growth moment's sizes (specs/020-pulse-growth research.md R7). */
  readonly growth?: Growth;
  /** Duration used instead of `duration` while Reduce effects is on; the effect is then `reduced`. */
  readonly reducedDuration?: number;
  /** Removes the same player's live effects of the same kind first (specs/020 research.md R4). */
  readonly replaces?: boolean;
}

/**
 * What the view remembers of the previous tick to tell what started (data-model.md Engine memory).
 * Detectors read it before the engine refreshes it at the end of each tick.
 */
export interface EngineMemory {
  /** Enemies of the previous tick: a gone id is a defeat, where it stood. */
  readonly enemies: Map<number, { x: number; y: number; kind: EnemyKind }>;
  /**
   * Bolts of the previous tick: new ids are shots, gone ids may be hits; `hits` is how many enemies
   * each had hit (a Rivetstorm rivet flies on after a hit, specs/018-fusions).
   */
  readonly bolts: Map<
    number,
    { x: number; y: number; owner: number; travelled: number; hits: number }
  >;
  /** Gem targets of the previous tick: −1 → a player id is a streak. */
  readonly gemTargets: Map<number, number>;
  /** Level per player of the previous tick. */
  readonly levels: number[];
  /** Level-up beams waiting under an offer, by player. */
  readonly pendingBeams: number[];
  /** Last weapon ticks a detector has seen, by its own key (for example `hopwire:0`). */
  readonly lastTicks: Map<string, number>;
  /** Stamper blocks of the previous tick that land on the next one (`landsIn` 1), by player. */
  readonly landing: { player: number; x: number; y: number }[];
  /** Boss attack warnings of the previous tick: a new one is a warning start, a landed one gone an impact. */
  readonly warnings: Warning[];
  /**
   * Half side of each player's Pulse or Plateshock on the previous processed step, by player id
   * (`undefined` without one; specs/020-pulse-growth data-model.md "Remembered Pulse size").
   */
  readonly pulseHalves: (number | undefined)[];
  /** Each player's newest growth moment, for the replacement of specs/020 research.md R4. */
  readonly growing: Map<number, { from: number; to: number; start: number }>;
  /** Tick of the newest camera shake, or null. */
  shakeStart: number | null;
}

/** Reads the tick just run against the memory and asks for the effects that start. */
export type Detector = (
  state: RunState,
  memory: EngineMemory,
  start: (s: EffectStart) => void,
  trails: TrailPool,
) => void;

/** What one frame draws. */
export interface EffectsFrame {
  readonly tick: number;
  /** Fraction of the next tick already elapsed, 0..1. */
  readonly alpha: number;
  readonly effects: readonly Effect[];
  readonly particles: readonly Particle[];
  readonly trails: TrailPool;
  readonly shakeStart: number | null;
}

function emptyMemory(): EngineMemory {
  return {
    enemies: new Map(),
    bolts: new Map(),
    gemTargets: new Map(),
    levels: [],
    pendingBeams: [],
    lastTicks: new Map(),
    landing: [],
    warnings: [],
    pulseHalves: [],
    growing: new Map(),
    shakeStart: null,
  };
}

/**
 * The view's effects (research.md R4): processed once per run tick the scene runs, also inside
 * `step(ticks)`, so every start is seen and counted even when it ends before a frame is drawn. Pure
 * TypeScript: it only reads the run state, never changes it.
 */
export class EffectsEngine {
  private readonly detectors: Detector[] = [];
  private readonly live: Effect[] = [];
  private readonly memory: EngineMemory = emptyMemory();
  private readonly particlePool: ParticlePool;
  private readonly trailPool = new TrailPool();
  /** Heroes' and steady lights the layer drew in the last frame. */
  private frameLights = 0;
  /** Trails of moving sources (Bolts, Satellites, Skimmer tiles) the layer drew in the last frame. */
  private frameTrails = 0;
  private readonly service: Effects;

  constructor(service: Effects, random: ViewRandom) {
    this.service = service;
    this.particlePool = new ParticlePool(random);
  }

  /** Adds a detector; detectors run in the order added. */
  register(detector: Detector): void {
    this.detectors.push(detector);
  }

  /** Flash lights live now. */
  flashes(): number {
    let n = 0;
    for (const effect of this.live) if (effect.light === 'flash') n++;
    return n;
  }

  /** Processes the tick just run: ends finished effects, starts new ones, refreshes the memory. */
  tick(state: RunState): void {
    const tick = state.tick;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const effect = this.live[i]!;
      if (tick - effect.startTick >= effect.duration) this.live.splice(i, 1);
    }
    this.particlePool.release(tick);
    const starts: EffectStart[] = [];
    for (const detect of this.detectors)
      detect(state, this.memory, (s) => starts.push(s), this.trailPool);
    for (const start of starts) this.begin(start, tick);
    this.remember(state);
    this.publish();
  }

  private begin(start: EffectStart, tick: number): void {
    const reduce = this.service.reduce();
    if (start.reducible === true && reduce) return;
    const reduced = reduce && start.reducedDuration !== undefined;
    if (start.replaces === true) {
      for (let i = this.live.length - 1; i >= 0; i--) {
        const effect = this.live[i]!;
        if (effect.kind === start.kind && effect.player === start.player) this.live.splice(i, 1);
      }
    }
    const wantsFlash = start.flash === true && !reduce;
    const given = grant(
      {
        particles: burstSize(start.burst?.count ?? 0, reduce),
        trail: start.trail === true,
        light: wantsFlash ? 'flash' : null,
      },
      { ...this.counts(), flashes: this.flashes() },
      this.service.caps(),
    );
    const particles =
      start.burst === undefined || given.particles === 0
        ? 0
        : this.particlePool.emit(
            {
              ...start.burst,
              count: given.particles,
              x: start.x,
              y: start.y,
              colors: start.colors,
            },
            tick,
          );
    this.live.push({
      kind: start.kind,
      player: start.player,
      x: start.x,
      y: start.y,
      toX: start.toX ?? start.x,
      toY: start.toY ?? start.y,
      startTick: tick,
      duration: reduced ? start.reducedDuration! : start.duration,
      particles,
      trail:
        given.trail && (start.trailSource === undefined || this.trailPool.start(start.trailSource)),
      light: given.light ? 'flash' : null,
      colors: start.colors,
      ...(start.growth === undefined ? {} : { growth: start.growth }),
      reduced,
    });
    if ((STARTED_KEYS as readonly string[]).includes(start.kind)) {
      this.service.count(start.kind as StartedKey);
    }
    // A flash counts when it starts, even without its light at the limit (its shape still shows).
    if (wantsFlash) this.service.count('flash');
    if (start.shake === true && !reduce) {
      this.memory.shakeStart = tick;
      this.service.count('shake');
    }
  }

  private remember(state: RunState): void {
    const m = this.memory;
    m.enemies.clear();
    for (const e of state.enemies) m.enemies.set(e.id, { x: e.x, y: e.y, kind: e.kind });
    m.bolts.clear();
    for (const b of state.bolts) {
      m.bolts.set(b.id, {
        x: b.x,
        y: b.y,
        owner: b.owner,
        travelled: b.travelled,
        hits: b.hit.length,
      });
    }
    m.gemTargets.clear();
    for (const g of state.gems) m.gemTargets.set(g.id, g.target);
    m.levels.length = 0;
    for (const p of state.players) m.levels[p.id] = p.level;
    m.warnings.length = 0;
    for (const w of state.warnings) m.warnings.push(w);
    m.pulseHalves.length = 0;
    for (const p of state.players) m.pulseHalves[p.id] = pulseHalfOf(p);
  }

  /**
   * Forgets the previous run (research.md R15): memory, live effects, particles, trails and the
   * shake; the page's `started` and `peak` stay. With `state`, the memory starts from it, so nothing
   * of the new run's first tick reads as started by the old run.
   */
  reset(state?: RunState): void {
    const m = this.memory;
    m.enemies.clear();
    m.bolts.clear();
    m.gemTargets.clear();
    m.levels.length = 0;
    m.pendingBeams.length = 0;
    m.lastTicks.clear();
    m.landing.length = 0;
    m.warnings.length = 0;
    m.pulseHalves.length = 0;
    m.growing.clear();
    m.shakeStart = null;
    this.live.length = 0;
    this.particlePool.clear();
    this.trailPool.clear();
    this.frameTrails = 0;
    if (state !== undefined) this.remember(state);
    this.publish();
  }

  /** Records the heroes' and steady lights drawn this frame, for the live and peak counts. */
  setFrameLights(lights: number): void {
    this.frameLights = lights;
    this.publish();
  }

  /** Records the trails of moving sources drawn this frame, for the live and peak counts. */
  setFrameTrails(trails: number): void {
    if (trails === this.frameTrails) return;
    this.frameTrails = trails;
    this.publish();
  }

  /** Trails live now besides the moving sources' ones (effects' own trails). */
  ownTrails(): number {
    return this.trailPool.live;
  }

  /** What to draw at run tick `tick`, `alpha` of the way to the next. */
  frame(tick: number, alpha: number): EffectsFrame {
    return {
      tick,
      alpha,
      effects: this.live,
      particles: this.particlePool.particles,
      trails: this.trailPool,
      shakeStart: this.memory.shakeStart,
    };
  }

  private counts(): Counts {
    return {
      particles: this.particlePool.live,
      trails: this.trailPool.live + this.frameTrails,
      lights: this.frameLights + this.flashes(),
    };
  }

  private publish(): void {
    this.service.setLive(this.counts());
  }
}
