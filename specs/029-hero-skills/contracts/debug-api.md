# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 028 (latest: `specs/028-opening-first/contracts/debug-api.md`); everything there still holds unless changed here (FR-007). No URL flag is added. `step(ticks)` still steps with empty commands, so it never uses a skill; tests press Space or the button while the run plays.

## `snapshot().run.players[i].skill`

In every run, for every player:

```ts
skill: {
  name: 'zip' | 'bulwark' | 'overclock'; // by hero
  ready: boolean;       // a press now would work: no recharge left and the hero lives
  effectLeft: number;   // ticks left of the effect after the last step, 0 when none (always 0 for zip)
  rechargeLeft: number; // ticks left of the recharge after the last step, 0 when none
};
```

After the step that used the skill, `rechargeLeft` is one less than the skill's recharge (479 for Zip at 480).

## `snapshot().skillHud`

Only while scene `game` is on top and one of the two is shown, else null:

```ts
skillHud: {
  kind: 'button' | 'indicator'; // button once the page has seen a touch
  rect: { x: number; y: number; width: number; height: number }; // CSS px, the icon or the whole button
  fill: number;                 // 0 to 1 as drawn; 1 when ready
  hint: 'Space' | null;         // the indicator's hint
} | null;
```

Null on an offer, the waiting line, the pause screens, the confirmation and the results, and for the button while the chat list is open.

## Names in existing fields

- `run.events`: kinds `zip`, `bulwark`, `overclock`, one per use, `player` the user's id, `enemy` null.
- `sound.started`: keys `sound.zip`, `sound.bulwark`, `sound.overclock` (21 keys in all).
- `effects.started`: keys `zip`, `bulwark`, `overclock`.
- `select.cards[i].content` covers the skill line too.
- `bossHud.bar.rect` starts at x 316 instead of 272 where the bar would meet the indicator (windows around 640 px wide, before a touch).
