# Contract: core and view helpers — changes

Interfaces later tasks and slices rely on. Names are final; bodies follow [data-model.md](../data-model.md).

## `src/core`

```ts
// types.ts
export type EnemyKind = 'cube' | 'chip' | 'slab';
export interface Enemy { readonly id: number; readonly kind: EnemyKind; x: number; y: number; px: number; py: number; health: number; }
export interface Rehit { readonly enemy: number; readonly until: number; }
// RunState.enemies: Enemy[] replaces RunState.cubes

// enemies.ts
export const ENEMY_KINDS: readonly EnemyKind[]; // ['cube', 'chip', 'slab']
export const ENEMY_STATS: Readonly<Record<EnemyKind, { half: number; speed: number; health: number; contactDamage: number }>>;

// waves.ts
export const WAVE_TICKS: number; // 3600
export interface Wave { readonly interval: number; readonly group: number; readonly weights: Readonly<Record<EnemyKind, number>>; }
export const WAVES: readonly Wave[];
export function waveAt(tick: number): Wave;
export function drawKind(rng: Rng, weights: Readonly<Record<EnemyKind, number>>): EnemyKind; // one nextInt over the weight sum, walked in ENEMY_KINDS order

// spawn.ts
export function spawnEnemies(state: RunState): void;   // was spawnCubes
export function recycleEnemies(state: RunState): void; // was recycleCubes

// combat.ts
export function moveEnemies(state: RunState): void;    // was moveCubes
export function defeatEnemy(state: RunState, index: number): void; // was defeatCube
export function findTargets(state: RunState, player: Player, count: number): Enemy[];

// balance.ts
export const ENEMY_CAP = 100; // was CUBE_CAP
// new: CHIP_HALF, CHIP_SPEED, CHIP_HEALTH, CHIP_CONTACT_DAMAGE, SLAB_HALF, SLAB_SPEED, SLAB_HEALTH, SLAB_CONTACT_DAMAGE
```

`createRun` and `stepRun` keep their signatures.

## `src/save/bestTimes.ts` (new, outside the core)

```ts
export type BestTimes = Partial<Record<HeroKind, number>>;
export const BEST_TIMES_KEY = 'blocky-survivors.best';
export function parseBestTimes(raw: string | null): BestTimes;
export function recordRun(best: BestTimes, hero: HeroKind, seconds: number): { best: BestTimes; isNew: boolean };
export interface BestTimeStore { read(): BestTimes; write(best: BestTimes): void; }
export function createBestTimeStore(storage: Storage | null): BestTimeStore;
export function browserStorage(): Storage | null; // window.localStorage inside try/catch
```

## `src/ui`

```ts
// resultsLayout.ts
export const RESULT_ROWS = 5;
export function resultsLayout(width: number, height: number, buttonWidth: number): {
  heading: { x: number; y: number };
  rows: { labelX: number; valueX: number; y: number }[]; // RESULT_ROWS entries
  buttons: [CardRect, CardRect]; // Restart, Change hero
};

// text.ts (new entries in TEXT)
hero: 'Hero';
enemiesDefeated: 'Enemies defeated';
bestTime: 'Best time';
newBest: 'New best';
// existing: gameOver, timeSurvived, levelReached, restart, changeHero; HERO_TEXT[hero].name; formatTime
```

## `src/assets/manifest.ts`

```ts
'enemy.chip': { kind: 'rect', color: 0xf2994a, size: 20 },
'enemy.slab': { kind: 'rect', color: 0x3a6fd8, size: 44 },
```

`size` equals `2 × half` of the kind (a balance test checks it for all three kinds).
