# Data Model: the run waits for the last player standing

Nothing here is part of the run state or its hash. X is the stopped step.

## Lockstep session (`src/net/session.ts`)

| Part | Form | Meaning |
|---|---|---|
| `ready(now, standing)` | `standing: readonly number[]`, required | Ids of the heroes with health above 0 in the state before `nextStep`, kept for the rule. Writes nothing into the step |
| `take()` | as today | Fills a give-up for each player without a command |
| `afterTick(state)` | as today | Also reads the standing heroes again from the state after the step, unless `ready` was told none (the wait switched off, research R10) |
| `playerGone(id, now)` | `now` is new | Every `gone` notice sets `goneSince[id]` |
| `playerBack(id, step)` | as today | Also deletes the commands held from `id` for `step` and later, and clears `given[id]` |
| `goneSince` | ms per player | When this page was told of the loss; in a session made from `WaitData`, its clock minus `ms` |
| `given` | step or none, per player | Where the commands of the run's message end (research R5) |
| `GONE_HOLD_MS` | 60000 | The relay's hold. `REJOIN_MS` of `coop.ts` takes its value from it |
| `SessionView.waitingForGone` | `{ players, seconds }` or null | `players`: awaited ids in id order. `seconds`: the largest of `ceil((GONE_HOLD_MS − (now − goneSince)) / 1000)` over them, at least 0 |
| `waitData(now)` | `WaitData` | What travels with the run; called only while the session waits or right after its `playerBack` calls |
| `createRejoinSession(…, wait?)` | `wait` is new | Starts with the commands, pauses, loss times and left players of `WaitData` |

### The rule

`awaited()` gives the players the run waits for at `nextStep`, in id order. Empty means it does not wait.

1. The session is closed or ended, or some pause is held at or before `nextStep`: empty.
2. For each standing hero, with its player's command for `nextStep`:
   - a command with give-up: look at the next hero;
   - any other command: empty (someone standing plays this step);
   - no command, and the player is neither gone nor left: empty (it is only late);
   - no command and left: look at the next hero;
   - no command and gone: awaited.

Gone here means: `backAt` is set and `nextStep` is before it, or `backAt` is null and the status is `gone`.

While it is not empty, `ready` returns false, and `waitingSince` and `waitingFor` are cleared, so the "Waiting for your friend…" line starts its second only after the wait.

### States of a wait

```text
running ──(rule not empty at X)──▶ waiting
waiting ──(an awaited player named for X by rejoinAt)──▶ late (today's wait for commands) ──▶ running
waiting ──(every awaited player left)──▶ the step runs with give-ups ──▶ over
late    ──(that player gone again)──▶ waiting, new 60 s
```

## `WaitData` (the `wait` field of `StateData`)

| Field | Form | Rules |
|---|---|---|
| `cmds` | one list of commands per player of the run | Index = player id; commands from `StateData.step` on, without gaps; at most `MAX_BATCH`; the receiver's own is empty |
| `pauses` | `{ player, step }[]` | Every pause the sender holds, its own included; one per player |
| `gone` | `{ player, ms }[]` | Every player who is gone, with the whole ms since the sender was told (0 or more) |
| `left` | player ids | Players out for good |

Absent on the answer 60 steps ahead (spec 022). Wire form and checks: [contracts/peer-messages.md](./contracts/peer-messages.md).

## Coop service (`src/net/coop.ts`)

| Part | Meaning |
|---|---|
| `lastState` | The state last given to `beforeStep`, or the decoded one of a rejoin; null with a new run, a lost room and Leave |
| `stateSteps` | As today: returned players this page still has to send the run to. Now also emptied when this page loses the relay itself: those players ask again and another page answers them, so a stale entry can never name one a second time |
| `answerWait()` | Research R4; called on `returned` and first in `beforeStep` |
| `joinRoom(code, seat?)` | Sends `join.seat` when given |
| `CoopView.runSeat` | The local id while a run is live or the page is rejoining, else null |

## Held seat (`src/net/heldSeat.ts`, pure)

| Function | Meaning |
|---|---|
| `withSeat(state, room, seat)` | The history state to store: the other fields of `state` kept, `coopSeat: { room, seat }` set, or removed when `room` or `seat` is null |
| `savedSeat(state, room)` | The seat (0 to 3) of `state.coopSeat` when its `room` equals `room`, else undefined; any other value of `state` gives undefined |

## Texts (`src/ui/text.ts`)

| Function | Result |
|---|---|
| `COOP_LINES.waitingForGone(players, ids, seconds)` | The headings of FR-005; `players` is the run's player count |
| `resultsHeading(endReason, inRoom)` | "You gave up" alone after giving up, else "Game over" |
