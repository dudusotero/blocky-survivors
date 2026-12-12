/**
 * Balance and area constants of the game rules. All values are original to Blocky Survivors.
 * Units: world units (1 unit = 1 px at camera zoom 1) and ticks.
 */

/** Simulation rate: the core advances in fixed ticks, this many per second of run time. */
export const TICKS_PER_SECOND = 60;

/**
 * Half side of the target square around each hero: the largest area the view guarantees to show
 * on every screen shape. Bolt only targets enemies inside it and is removed when it leaves it.
 */
export const TARGET_HALF = 300;
/** The view never shows more than this from the hero along its longer screen side. */
export const VIEW_MAX_HALF = 720;
/** Half side of the spawn square: enemies appear on its perimeter, always beyond the view. */
export const SPAWN_HALF = 760;
/**
 * An enemy farther than this from every living hero is moved to a fresh spawn point. Larger than
 * the spawn square's corner distance (760 * sqrt(2) ~ 1075), so a new enemy is never recycled at
 * once.
 */
export const RECYCLE_DISTANCE = 1400;

/** Base hero speed in units per tick; Orbit moves at it, Dash faster and Brick slower (research.md R1). */
export const HERO_SPEED = 2.5;
/** Dash's passive: extra speed on top of `HERO_SPEED` and extra pickup radius on top of `PICKUP_RADIUS`. */
export const DASH_SPEED_BONUS = 0.5;
export const DASH_PICKUP_BONUS = 32;
export const BRICK_SPEED = 2;

export const DASH_MAX_HEALTH = 600;
export const BRICK_MAX_HEALTH = 900;
export const ORBIT_MAX_HEALTH = 700;

/** Collision half sizes; equal to half the manifest sizes of the matching visual keys. */
export const DASH_HALF = 12;
export const BRICK_HALF = 20;
export const ORBIT_HALF = 15;
export const CUBE_HALF = 12;
export const BOLT_HALF = 4;

/** Largest absolute value of an input command axis. */
export const MOVE_AXIS_MAX = 127;

export const CUBE_SPEED = 1.2;
export const CUBE_HEALTH = 2;
/** Health a hero loses per touching Cube per tick. */
export const CUBE_CONTACT_DAMAGE = 1;
/** Most enemies of every kind together alive at once; while reached, spawns wait. */
export const ENEMY_CAP = 100;

export interface GrowthRow {
  /** First tick with growth. */
  readonly startTick: number;
  /** g: how fast the health of new regular enemies grows. */
  readonly healthFactor: number;
}

/**
 * Growth of enemy health and contact damage in long runs (specs/030-harder-runs data-model.md), one
 * row per number of living heroes from 1 to 4; `growth.ts` reads it. In every row both numbers are
 * whole and `healthFactor` is at least 1, rows 2 to 4 start at 14400 (4:00) or later, and from one
 * row to the next `startTick` never rises and `healthFactor` never falls.
 */
export const GROWTH_BY_LIVING: readonly GrowthRow[] = Object.freeze([
  Object.freeze({ startTick: 36000, healthFactor: 1 }),
  Object.freeze({ startTick: 18000, healthFactor: 1 }),
  Object.freeze({ startTick: 18000, healthFactor: 3 }),
  Object.freeze({ startTick: 18000, healthFactor: 6 }),
]);

/**
 * Chip: small and fast, falls to one hit until the growth starts (research.md R1). Enemies stop
 * against a hero's body (specs/006-collisions/research.md R9), so a Chip pressed against Orbit's
 * side sits 15 + 10 = 25 from Orbit's centre, inside the Satellites' reach of 28 + 12 = 40: a
 * satellite on the ring of 28 overlaps it while |28 sin| (across the Chip's side) stays below 12 +
 * 10, an arc of about 100° per turn, far longer than the fastest Swift Orbit step (154 turn units,
 * 11°), so every satellite hits it each turn. Later rings of a crowd are mostly out of the
 * Satellites' reach.
 */
export const CHIP_HALF = 10;
/**
 * Speed and contact damage tuned in specs/011-new-weapons-1 slice 4 (from 2.4 and 0.5) to restore
 * spec 008's band with the six-weapon offer pool, so Chips catch the slower heroes that the
 * Satellites and Brick's health otherwise kept safe, and hurt like a Slab when they do. Speed raised
 * again in specs/012-new-weapons-2 slice 4 (from 3) with the nine-weapon pool: a little faster than
 * Dash (3), so Dash can no longer outrun every Chip without Quick Step (research.md R13).
 */
export const CHIP_SPEED = 3.3;
export const CHIP_HEALTH = 1;
export const CHIP_CONTACT_DAMAGE = 2;

/**
 * Slab: big and slow, takes several hits. Pressed against Orbit it sits 15 + 22 = 37 from Orbit's
 * centre, inside the Satellites' reach of 28 + 12 = 40, and its reach on a satellite (12 + 22 = 34)
 * covers almost half of the ring, so every satellite hits it each turn.
 */
export const SLAB_HALF = 22;
export const SLAB_SPEED = 0.6;
export const SLAB_HEALTH = 6;
export const SLAB_CONTACT_DAMAGE = 2;

/** Bolt speed in units per tick. */
export const BOLT_SPEED = 8;
/** Distance after which a Bolt disappears. */
export const BOLT_RANGE = 420;

/** Tick of the first spawn attempt of a run. */
export const SPAWN_FIRST_TICK = 30;

/** Experience one dropped gem gives; a merged gem of value v gives it v times. */
export const GEM_XP = 1;
/**
 * Most gems on the field at once; a drop at the cap first merges two gems into one, so no gem and no
 * experience is ever removed (specs/015-merging-gems FR-004).
 */
export const GEM_CAP = 200;
/** Ticks a gem waits on the ground (not flying) before it is ripe and may merge (5 s). */
export const GEM_REST_TICKS = 300;
/** Ripe gems merge within this centre distance, inclusive, compared on squared distances. */
export const MERGE_RADIUS = 40;
/** A merge pass runs after every step whose tick count is a multiple of this (twice a second). */
export const MERGE_INTERVAL = 30;
/** Half the manifest size of `pickup.xp`. */
export const GEM_HALF = 5;
/**
 * Flight speed of a pulled gem, in units per tick; faster than the fastest hero's top speed (Dash
 * with every Quick Step level, 4.25), so a pulled gem always reaches its hero.
 */
export const GEM_SPEED = 6;
/** Base pickup radius, centre to centre: a gem this close starts flying to the hero. */
export const PICKUP_RADIUS = 64;

/** Experience from level 1 to 2; each later level needs `XP_STEP` more. */
export const XP_BASE = 5;
export const XP_STEP = 4;

/** Most cards offered at one level-up. */
export const OFFER_SIZE = 3;
/** Weapon and passive slots of a build (specs/009-build-slots FR-001). */
export const WEAPON_SLOTS = 6;
export const PASSIVE_SLOTS = 6;
/** Breather, the fallback card: heals this share of maximum health, never above it. */
export const BREATHER_HEAL = 0.05;

/** Brick's passive: share of contact damage it takes (armor) and health regained per tick. */
export const BRICK_DAMAGE_TAKEN = 0.625;
export const BRICK_REGEN = 0.0625;
/**
 * Orbit's passive: its weapon timers in percent (applied in integer maths and floored once, see
 * `weaponTicks`) and the factor of its experience per gem.
 */
export const ORBIT_TIMER_PERCENT = 75;
export const ORBIT_XP_MULTIPLIER = 1.5;

/**
 * Pulse: a constant area around its holder that pulses every few ticks (`WEAPON_LEVELS.pulse`),
 * whether or not an enemy is inside; the first pulse comes one interval after the weapon is taken
 * (specs/008-balance-lab research.md R5). Cooldown effects never bring the interval below
 * `PULSE_MIN_TICKS`, so the push per second (8 × 60 / 7 ≈ 69) stays below a Cube's walk (72).
 */
export const PULSE_MIN_TICKS = 7;
/**
 * Distance an enemy that survives a pulse is pushed away from Brick: 32 units per second, less than
 * a Cube walks (72), so the area slows the crowd without holding it off (research.md R5).
 */
export const PULSE_PUSH = 8;
/**
 * Push directions of an enemy exactly on Brick's centre, by `enemy.id % 8`: right, down-right, down,
 * down-left, left, up-left, up, up-right, as unit vectors (no trigonometry at run time).
 */
export const PUSH_FALLBACK: readonly { readonly x: number; readonly y: number }[] = [
  { x: 1, y: 0 },
  { x: 0.7071067811865476, y: 0.7071067811865476 },
  { x: 0, y: 1 },
  { x: -0.7071067811865476, y: 0.7071067811865476 },
  { x: -1, y: 0 },
  { x: -0.7071067811865476, y: -0.7071067811865476 },
  { x: 0, y: -1 },
  { x: 0.7071067811865476, y: -0.7071067811865476 },
];

/**
 * Satellites: the ring lies this far past the holder's body half (Dash 57, Brick 65, Orbit 60).
 * Each satellite is joined to the holder's centre by a tether that hits too (specs/008-balance-lab
 * research.md R6). The satellite square is closest to the body at the diagonals; for Brick, the
 * tightest, 65 × 0.7071 − 20 − 12 ≈ 14.0, so a gap of at least 12 always separates them.
 */
export const SATELLITE_RING_PAST_BODY = 45;
export const SATELLITE_HALF = 12;
/** Most satellites one Satellites weapon can have (`TURN` divides evenly by 2 to 8). */
export const MAX_SATELLITES = 8;

/** Most Bolts in one shot. */
export const MAX_BOLTS_PER_SHOT = 8;

/** Most enemies one Hopwire strike can hit (specs/011-new-weapons-1 FR-004). */
export const MAX_HOPWIRE_HITS = 14;

/** Most blocks one Stamper drop can hold (specs/011-new-weapons-1 FR-004). */
export const MAX_STAMPER_BLOCKS = 8;

/** Ticks a Stamper block falls before it lands; never shortened by passives (FR-003, FR-004). */
export const STAMPER_FALL_TICKS = 24;

/** Most tiles one Skimmer throw can hold (specs/011-new-weapons-1 FR-004). */
export const MAX_SKIMMER_TILES = 8;

/** Distance a Skimmer tile flies out before it turns back (FR-003). */
export const SKIMMER_REACH = 180;

/** Half side of a Skimmer tile's hit square before Wide Grid (spec "Weapon level tables"). */
export const SKIMMER_HALF = 10;

/** Ticks a Skimmer tile lives at most: 3 seconds (FR-003). */
export const SKIMMER_LIFE_TICKS = 180;

/** Reach of a Swath swipe along the facing before Wide Grid (specs/012-new-weapons-2 table). */
export const SWATH_REACH = 80;

/** Most bars one Swath swipe can hold (specs/012-new-weapons-2 FR-004). */
export const MAX_SWATH_SWIPES = 3;

/** Ticks between two Emberstep burns before passives, at every level (specs/012-new-weapons-2 table). */
export const EMBERSTEP_BURN_TICKS = 20;

/** Most Emberstep tiles one weapon keeps alive; laying one more removes the oldest (FR-003). */
export const MAX_EMBER_TILES = 100;

/** Distance of each Tagalong drone's centre from the holder's centre (specs/012-new-weapons-2 FR-003). */
export const TAGALONG_DRONE_RADIUS = 40;

/** Most drones one Tagalong can hold, Spare Parts included (specs/012-new-weapons-2 FR-004). */
export const MAX_TAGALONG_DRONES = 4;

/** Most rivets in one Rivetstorm shot, Spare Parts included (specs/018-fusions research.md R12). */
export const MAX_RIVETS_PER_SHOT = 11;

/** Most enemies one Forkwire strike can hit, Spare Parts included (specs/018-fusions research.md R12). */
export const MAX_FORKWIRE_HITS = 20;

/** Most bars one Crosscut swipe can hold, Spare Parts included (specs/018-fusions research.md R12). */
export const MAX_CROSSCUT_BARS = 6;

/** Most drones one Entourage can hold, Spare Parts included (specs/018-fusions research.md R12). */
export const MAX_ENTOURAGE_DRONES = 5;

/**
 * Turns of the extra Bolts that find no enemy of their own, aimed around the nearest enemy:
 * +10°, −10°, +20°, −20°, +30°, −30°, +40°, then for Rivetstorm −40°, +50°, −50°
 * (specs/018-fusions research.md R6), as cosine and sine literals (no trigonometry at run time);
 * enough for `MAX_RIVETS_PER_SHOT`.
 */
export const SPREAD_TURNS: readonly { readonly cos: number; readonly sin: number }[] = [
  { cos: 0.984807753012208, sin: 0.17364817766693033 },
  { cos: 0.984807753012208, sin: -0.17364817766693033 },
  { cos: 0.9396926207859084, sin: 0.3420201433256687 },
  { cos: 0.9396926207859084, sin: -0.3420201433256687 },
  { cos: 0.8660254037844387, sin: 0.5 },
  { cos: 0.8660254037844387, sin: -0.5 },
  { cos: 0.766044443118978, sin: 0.6427876096865393 },
  { cos: 0.766044443118978, sin: -0.6427876096865393 },
  { cos: 0.6427876096865394, sin: 0.766044443118978 },
  { cos: 0.6427876096865394, sin: -0.766044443118978 },
];

/**
 * Collision passes per tick (specs/006-collisions/research.md R3): each pass separates the
 * overlapping enemy pairs through the grid, then moves enemies out of every living hero. Twelve
 * settle a crowd of 100 enemies within the tolerance, and the work per tick stays bounded.
 */
export const COLLISION_PASSES = 12;
/**
 * Side of a collision grid cell: at least the largest reach of two enemies (Slab + Slab = 44), so
 * two overlapping enemies are always in the same or neighbouring cells (research.md R4).
 */
export const COLLISION_CELL = 48;
/** A hero touches an enemy within this gap between their bodies, on both axes (research.md R6). */
export const CONTACT_MARGIN = 1;
/** Percentage points of hero speed lost per enemy in the way of its move (research.md R5). */
export const CROWD_STEP_PERCENT = 15;
/** Lowest crowd speed factor, in percent: a crowd slows a hero but never stops it (research.md R5). */
export const CROWD_MIN_PERCENT = 40;
/**
 * Steps of a Pulse push, with one collision pass after each. `PULSE_PUSH / PULSE_PUSH_STEPS` (8)
 * is no more than `CHIP_HALF`, so a pushed enemy cannot jump over a neighbour (research.md R5).
 */
export const PULSE_PUSH_STEPS = 1;

/**
 * Damage bench (balance lab only, `bench.ts`): health of each dummy Cube, so no dummy is defeated
 * during a bench, and the distance from the hero at which the dummies start.
 */
export const BENCH_DUMMY_HEALTH = 1e9;
export const BENCH_RADIUS = 100;

/**
 * Bosses (specs/019-bosses-anvil data-model.md "Constants"). The n-th boss is due at
 * n × `BOSS_INTERVAL_TICKS`; its alarm starts `BOSS_ALARM_TICKS` before it arrives, and while it
 * lives regular enemies spawn `BOSS_SPAWN_INTERVAL_FACTOR` times as far apart.
 */
export const BOSS_INTERVAL_TICKS = 10800;
export const BOSS_ALARM_TICKS = 300;
export const BOSS_SPAWN_INTERVAL_FACTOR = 2;

/** Anvil (FR-002): body half side, walking speed and contact damage per tick. */
export const ANVIL_HALF = 30;
export const ANVIL_SPEED = 1;
export const ANVIL_CONTACT_DAMAGE = 3;
/**
 * A boss's health at arrival is `BOSS_BASE_HEALTH[kind] × (1 + BOSS_HEALTH_GROWTH × (r − 1)) ×
 * living heroes` in round r (specs/024-bosses-streak-glyph research.md R2); only the Streak and
 * Glyph bases are tunable (FR-008).
 */
export const BOSS_BASE_HEALTH = Object.freeze({ anvil: 90, streak: 75, glyph: 160 });
export const BOSS_HEALTH_GROWTH = 1.5;

/** Streak (specs/024-bosses-streak-glyph FR-002): body half side, flying speed and contact damage. */
export const STREAK_HALF = 24;
export const STREAK_SPEED = 2.4;
export const STREAK_CONTACT_DAMAGE = 2;
/** Streak keeps its centre `STREAK_NEAR` to `STREAK_FAR` units from its target, circling inside. */
export const STREAK_NEAR = 160;
export const STREAK_FAR = 200;
/** Streak's path (FR-003): three lanes of half width 24, the first overshooting the target by 80. */
export const STREAK_PATH_HALF_WIDTH = 24;
export const STREAK_PATH_OVERSHOOT = 80;
export const STREAK_PATH_TURN_LENGTH = 160;
export const STREAK_PATH_END_LENGTH = 160;
/** The path's warning, the stagger of its drawn segments, the dash and the burn after the land. */
export const STREAK_WARN_TICKS = 60;
export const STREAK_SEGMENT_STAGGER = 6;
export const STREAK_DASH_TICKS = 30;
export const STREAK_BURN_TICKS = 150;
/** Health a burning path takes per tick from a hero (times its contact factor) and an enemy. */
export const BURN_DAMAGE = 2;
export const BURN_ENEMY_DAMAGE = 2;

/** Glyph (FR-004): body half side and floating speed; it has no contact damage. */
export const GLYPH_HALF = 26;
export const GLYPH_SPEED = 1.2;
/** Glyph keeps its centre `GLYPH_NEAR` to `GLYPH_FAR` units from its target. */
export const GLYPH_NEAR = 200;
export const GLYPH_FAR = 260;
/**
 * Glyph keeps its current target while that hero lives unless another living hero is nearer by
 * more than `GLYPH_RETARGET` units, so in co-op it does not jitter between two heroes it flees.
 */
export const GLYPH_RETARGET = 40;
/** Runes: four circles; Beam: a lane from Glyph through the target (FR-005). */
export const RUNES_RADIUS = 56;
export const RUNES_SPREAD = 150;
export const BEAM_HALF_WIDTH = 24;
export const BEAM_MIN_LENGTH = 240;

/** Walking pause before each attack: 120 ticks in round 1, 20 fewer per later round, at least 60. */
export const ATTACK_PAUSE_TICKS = 120;
export const ATTACK_PAUSE_STEP = 20;
export const ATTACK_PAUSE_MIN = 60;

/** Charge's lane: as wide as Anvil's body, twice the distance to the target and at least 240 long. */
export const CHARGE_HALF_WIDTH = 30;
export const CHARGE_MIN_LENGTH = 240;
/** Slam's circle, centred on Anvil. */
export const SLAM_RADIUS = 64;
/** Every warning lasts `WARN_TICKS`; a strike (Charge's rush, Slam's stand) `STRIKE_TICKS`. */
export const WARN_TICKS = 66;
export const STRIKE_TICKS = 20;

/** An attack's hit: health a hero loses (times its contact factor) and health a regular enemy loses. */
export const ATTACK_DAMAGE = 120;
export const ATTACK_ENEMY_DAMAGE = 20;

/**
 * Fairness (FR-004): a warning lasts at least ⌈(w + FAIR_HALF_DIAGONAL) / BRICK_SPEED⌉ +
 * FAIR_REACTION_TICKS ticks and never under WARN_MIN_TICKS, for an area of half width w.
 */
export const FAIR_REACTION_TICKS = 18;
export const FAIR_HALF_DIAGONAL = 29;
export const WARN_MIN_TICKS = 42;

/** Half side of a boss chest. */
export const CHEST_HALF = 12;

/** Revive progress that brings a down hero back: 3 s (specs/022-coop-revive-four FR-001). */
export const REVIVE_TICKS = 180;
/**
 * A living hero whose centre is within this distance of a down hero's centre, inclusive, compared
 * on squared distances, revives it: the base pickup radius.
 */
export const REVIVE_RADIUS = PICKUP_RADIUS;
/** Share of its max health a revived hero comes back with: half (exact in binary). */
export const REVIVE_HEALTH_SHARE = 0.5;

/**
 * Hero skills (specs/029-hero-skills FR-001), in whole ticks and units. The recharge counts from the
 * use. Zip, Dash's: one jump of `ZIP_DISTANCE` in one tick.
 */
export const ZIP_DISTANCE = 120;
export const ZIP_RECHARGE_TICKS = 480;
/** Bulwark, Brick's: no health lost while it runs, and a push for every regular enemy touching it. */
export const BULWARK_TICKS = 180;
export const BULWARK_RECHARGE_TICKS = 1200;
export const BULWARK_PUSH = 24;
/** Overclock, Orbit's: every weapon interval halved and the satellites' speed doubled. */
export const OVERCLOCK_TICKS = 300;
export const OVERCLOCK_RECHARGE_TICKS = 1200;
