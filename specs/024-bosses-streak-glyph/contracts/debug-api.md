# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 023 (latest boss contract: `specs/019-bosses-anvil/contracts/debug-api.md`); everything there still holds unless changed here (FR-007).

## URL flag

`?boss=<kind>` or `?boss=<kind>:<round>`, honoured only with `?debug=1`: `<kind>` is `anvil`, `streak` or `glyph` and `<round>` a whole number 1 to 9 (1 without it). The first boss of every run in the page load is that kind in that round, due at tick 600 (alarm from tick 300); later bosses keep the schedule (the second is Streak, round 1, due at 21600). Any other value is ignored. In a room the host's flag decides the runs (the setup carries `firstBossKind` and `firstBossRound` beside `firstBossDue`).

## `snapshot().run`

```ts
bosses: {
  id: number; kind: 'anvil' | 'streak' | 'glyph'; cycle: number; round: number;
  x: number; y: number; health: number; maxHealth: number; target: number;
  attack: 'charge' | 'slam' | 'charge+slam' | 'path' | 'runes' | 'beam' | 'runes+beam';
  attacks: number;
  phase: 'walk' | 'warn' | 'strike'; phaseEnd: number;
}[];
warnings: {
  boss: number; attack: 'charge' | 'slam' | 'path' | 'runes' | 'beam';
  shape: 'circle' | 'lane' | 'path';
  x: number; y: number;
  radius: number | null; angle: number | null; length: number | null; halfWidth: number | null;
  side: 1 | -1 | null;
  points: { x: number; y: number }[] | null;  // path: four points from Streak's end to the far end
  start: number; land: number;
}[];
burns: { boss: number; points: { x: number; y: number }[]; halfWidth: number; end: number }[];
bossNext: {
  kind: 'anvil' | 'streak' | 'glyph'; cycle: number; round: number; due: number;
  alarm: number | null; arrive: number | null; side: 'top' | 'right' | 'bottom' | 'left' | null;
};
```

`events` may hold `burnHit`; `attackWarn` and `attackImpact` carry the boss's kind in `enemy`.

## `snapshot().bossHud`

`bar.name` is "ANVIL", "STREAK" or "GLYPH"; `banner.text` "BOSS · ANVIL", "BOSS · STREAK" or "BOSS · GLYPH".

## `snapshot().sound`

Counts the 18 sound keys: the 14 of spec 019 plus `sound.streakWarn`, `sound.streakImpact`, `sound.glyphWarn`, `sound.glyphImpact`.

## `snapshot().effects`

`started` gains `streakDash` (afterimage trails started, one per dash).

## `drawn()`

`characters` lists `boss.streak` (frame `streak`) and `boss.glyph` (frame `glyph`) like other characters, and every character gains `angle` (degrees; Streak's rotation, 0 for every other character); `runes` is the number of Glyph's rune tiles drawn (4 while it walks, 0 without Glyph).
