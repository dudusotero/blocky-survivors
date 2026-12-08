/**
 * Balance and area constants of the game rules. All values are original to Blocky Survivors.
 * Units: world units (1 unit = 1 px at camera zoom 1) and ticks.
 */

/** Simulation rate: the core advances in fixed ticks, this many per second of run time. */
export const TICKS_PER_SECOND = 60;

/**
 * Half side of the target square around each hero: the largest area the view guarantees to show
 * on every screen shape. Bolt only targets Cubes inside it and is removed when it leaves it.
 */
export const TARGET_HALF = 300;
/** The view never shows more than this from the hero along its longer screen side. */
export const VIEW_MAX_HALF = 720;
/** Half side of the spawn square: Cubes appear on its perimeter, always beyond the view. */
export const SPAWN_HALF = 760;
/**
 * A Cube farther than this from every living hero is moved to a fresh spawn point. Larger than the
 * spawn square's corner distance (760 * sqrt(2) ~ 1075), so a new Cube is never recycled at once.
 */
export const RECYCLE_DISTANCE = 1400;

/** Dash: hero speed in units per tick. */
export const HERO_SPEED = 2.5;
export const HERO_MAX_HEALTH = 600;
/** Collision half sizes; equal to half the manifest sizes of the matching visual keys. */
export const HERO_HALF = 12;
export const CUBE_HALF = 12;
export const BOLT_HALF = 4;

/** Largest absolute value of an input command axis. */
export const MOVE_AXIS_MAX = 127;

export const CUBE_SPEED = 1.2;
export const CUBE_HEALTH = 2;
/** Health a hero loses per touching Cube per tick. */
export const CUBE_CONTACT_DAMAGE = 1;
/** Most Cubes alive at once; while reached, spawns wait. */
export const CUBE_CAP = 100;

/** Ticks between Bolt shots while a target exists. */
export const BOLT_COOLDOWN = 45;
export const BOLT_DAMAGE = 1;
/** Bolt speed in units per tick. */
export const BOLT_SPEED = 8;
/** Distance after which a Bolt disappears. */
export const BOLT_RANGE = 420;

/** Tick of the first spawn attempt of a run. */
export const SPAWN_FIRST_TICK = 30;
/** Spawn interval at tick 0, in ticks. */
export const SPAWN_INTERVAL_START = 90;
/** Shortest spawn interval, in ticks. */
export const SPAWN_INTERVAL_MIN = 12;
/** The spawn interval shrinks by one tick every this many ticks. */
export const SPAWN_RAMP_TICKS = 120;
