/**
 * Fixed limits of what effects may have live at once, and the rule a new effect follows at a limit
 * (specs/017-power-glow FR-006, research.md R5, R7). Start values; the throttled phone check
 * (research.md R10) confirms or lowers them.
 */

/** Live particles. */
export const PARTICLE_CAP = 256;
/** Live particles while Reduce effects is on: a quarter of `PARTICLE_CAP`. */
export const REDUCED_PARTICLE_CAP = PARTICLE_CAP / 4;
/** Most particles one burst emits while Reduce effects is on. */
export const REDUCED_BURST = 2;
/** Live trails. */
export const TRAIL_CAP = 64;
/** Live lights, the heroes' included; also `render.maxLights` in the game config. */
export const LIGHT_CAP = 12;
/** Lights only flashes use, so steady lights never take every light (research.md R7). */
export const FLASH_RESERVE = 4;

export interface Counts {
  readonly particles: number;
  readonly trails: number;
  readonly lights: number;
}

/** The limits in force. */
export type Caps = Counts;

/** What is live now, with the flash lights among `lights`. */
export interface LiveCounts extends Counts {
  readonly flashes: number;
}

export function capsFor(reduce: boolean): Caps {
  return {
    particles: reduce ? REDUCED_PARTICLE_CAP : PARTICLE_CAP,
    trails: TRAIL_CAP,
    lights: LIGHT_CAP,
  };
}

/** Particles one burst asks for: at most `REDUCED_BURST` while Reduce effects is on. */
export function burstSize(particles: number, reduce: boolean): number {
  return reduce ? Math.min(particles, REDUCED_BURST) : particles;
}

/** What a new effect asks for besides its shape, which it always gets. */
export interface Request {
  readonly particles: number;
  readonly trail: boolean;
  /** A hero's steady light (always granted) or a flash light (from the reserve). */
  readonly light: 'hero' | 'flash' | null;
}

export interface Grant {
  readonly particles: number;
  readonly trail: boolean;
  readonly light: boolean;
}

/**
 * What a new effect starts with (FR-006): particles up to the limit, partly if only some fit; then
 * its trail while trails are under their limit; then its light (a hero's always, a flash's while the
 * flash reserve has room). Nothing already live is cut short.
 */
export function grant(request: Request, live: LiveCounts, caps: Caps): Grant {
  const room = Math.max(0, caps.particles - live.particles);
  return {
    particles: Math.min(room, Math.max(0, request.particles)),
    trail: request.trail && live.trails < caps.trails,
    light:
      request.light === 'hero' ||
      (request.light === 'flash' && live.flashes < FLASH_RESERVE && live.lights < caps.lights),
  };
}

/** Kinds of steady light sources, highest priority first (research.md R7). */
export const STEADY_PRIORITY = ['satellite', 'drone', 'ember'] as const;
export type SteadyKind = (typeof STEADY_PRIORITY)[number];

/** A source that glows for as long as it is drawn: a Satellite, a Tagalong drone, Emberstep's tile. */
export interface SteadySource {
  readonly kind: SteadyKind;
  /** Squared distance to its hero, for the order within a kind (nearest first). */
  readonly distance: number;
}

/** Lights the steady sources may use with `players` heroes: never the heroes' nor the reserve. */
export function steadyLightCount(players: number): number {
  return Math.max(0, LIGHT_CAP - players - FLASH_RESERVE);
}

/**
 * The steady sources that get a light this frame, in priority order (Satellites nearest their hero
 * first, then drones, then Emberstep's tile), at most `steadyLightCount(players)`. The others keep
 * their additive halo only.
 */
export function assignSteadyLights<S extends SteadySource>(
  sources: readonly S[],
  players: number,
): S[] {
  const rank = (s: SteadySource): number => STEADY_PRIORITY.indexOf(s.kind);
  return [...sources]
    .sort((a, b) => rank(a) - rank(b) || a.distance - b.distance)
    .slice(0, steadyLightCount(players));
}
