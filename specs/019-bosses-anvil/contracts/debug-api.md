# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 018 (latest: `specs/018-fusions/contracts/debug-api.md`); everything there still holds unless changed here (FR-008).

## URL flag

`?boss=anvil`, honoured only with `?debug=1`: the first boss of every run in the page load is due at tick 600 (alarm from tick 300); later bosses keep the schedule (the second is due at 21600). Any other value is ignored.

## `snapshot().run`

```ts
bosses: {
  id: number; kind: 'anvil'; cycle: number; x: number; y: number;
  health: number; maxHealth: number; target: number;
  attack: 'charge' | 'slam'; phase: 'walk' | 'warn' | 'strike'; phaseEnd: number;
}[];
warnings: {
  boss: number; attack: 'charge' | 'slam'; shape: 'circle' | 'lane';
  x: number; y: number;
  radius: number | null; angle: number | null; length: number | null; halfWidth: number | null;
  start: number; land: number;
}[];
bossNext: {
  kind: 'anvil'; cycle: number; due: number;
  alarm: number | null; arrive: number | null; side: 'top' | 'right' | 'bottom' | 'left' | null;
};
chests: { id: number; x: number; y: number }[];
bossesDefeated: number;
```

`x`, `y` and `health` of a boss come from its entry in `enemies`, which also lists it (kind `'anvil'`); `enemiesByKind` keeps counting the regular kinds only. `events` may hold `bossAlarm`, `attackWarn`, `attackImpact`, `bossDefeat`, `attackHit` and `chest`. A lane's corners are `x, y` plus `turnCosSin(angle)` times the length and ± `halfWidth` across.

Each `players[i]` gains `offerSource: 'level' | 'chest' | null`.

## `snapshot().bossHud` (only while scene `game` is on top; otherwise null)

```ts
{
  banner: { text: string; side: 'top' | 'right' | 'bottom' | 'left' } | null;  // during the alarm
  bar: { rect: Rect; name: string; share: number } | null;                    // while a boss lives
  arrow: { x: number; y: number } | null;                                     // boss out of view
  timer: Rect;
  pauseButton: Rect | null;  // null where the pause button is not drawn (desktop)
}
```

Rectangles `{ x, y, width, height }` in CSS pixels. `bar.share` is `health / maxHealth` in [0, 1]; `bar.name` is "ANVIL".

## `snapshot().offerScreen`

Gains `heading`: "Level up!" or "Boss chest!".

## `snapshot().sound`

Counts the 14 sound keys: the 11 of spec 018 plus `sound.bossAlarm`, `sound.attackWarn`, `sound.attackImpact`.

## `snapshot().effects`

`started` gains `attackWarn` and `attackImpact`.

## `drawn()`

`characters` lists the boss with key `boss.anvil`, its entity id, atlas frame (`anvil/walk/<i>` or `anvil/idle/<i>`), `flipX`, walk or idle, tint and feet point as for other characters; `weaponKeys` is unchanged; a chest on screen is listed in a new `pickups` count `{ 'pickup.chest': n }`.

## Results screen

The results rows gain "Bosses defeated" with the run's count (`TEXT.bossesDefeated`).
