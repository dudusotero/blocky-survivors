# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 007; everything there still holds unless changed here (FR-008).

## `snapshot().run.players[i].weapon`

Every player gains `weapon`, a summary of its hero's weapon computed from the core (`src/core/upgrades.ts`, `src/core/weapons.ts`); the view never derives these numbers itself.

```ts
type WeaponSummary =
  | {
      readonly kind: 'bolt';
      /** Ticks until the next shot may fire (Player.cooldown). */
      readonly cooldown: number;
    }
  | {
      readonly kind: 'pulse';
      /** Half side of the area in world units: 60 + 7 per Wide Pulse level. */
      readonly half: number;
      /** Ticks between pulses: always 15. */
      readonly interval: number;
      /** Damage each enemy inside takes per pulse: 0.21 + 0.02 per Heavy Pulse level. */
      readonly damage: number;
      /** Units a surviving enemy is pushed per pulse: always 8. */
      readonly push: number;
      /** Ticks until the next pulse, 1..15 (Player.cooldown). */
      readonly nextPulse: number;
    }
  | {
      readonly kind: 'satellites';
      /** 2 + Extra Satellite level. */
      readonly count: number;
      /** Distance of each satellite's centre from Orbit's centre: always 60. */
      readonly ring: number;
      /** Smallest gap between Orbit's body and a satellite's square at the current angle (≥ 12). */
      readonly gap: number;
      /** Centre of each satellite in world units, satellite 0 first. */
      readonly satellites: readonly { readonly x: number; readonly y: number }[];
    };
```

Dash's summary only adds data to the snapshot; Dash's run and state hash do not change.

## `snapshot().sound`

```ts
interface SoundSnapshot {
  // ...fields of specs/005-sound/contracts/debug-api.md...
  /** Started counts now include the 11th key, 'sound.pulse'. */
  readonly started: Readonly<Record<SoundKey, number>>;
  /** Minimum seconds between two starts, for each rate-limited key: { 'sound.hit': 0.1 }. */
  readonly minGap: Readonly<Partial<Record<SoundKey, number>>>;
}
```

## Game events

`snapshot().run.events` may contain `{ kind: 'pulse', player, enemy: null, count: 1 }` on a step where Brick's pulse hit at least one enemy. Pulse no longer produces `fire` or `hit` events; Bolt and Satellites still produce them as before.
