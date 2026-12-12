# Contract: the skill press in commands — changes

Extends `specs/021-online-coop/contracts/relay-protocol.md` (latest change: `specs/027-coop-quick-chat/contracts/relay-protocol.md`); everything there still holds unless changed here.

## Core command

```ts
interface InputCommand {
  readonly moveX: number;
  readonly moveY: number;
  readonly choice?: number;
  readonly giveUp?: true;
  readonly autoBreather?: true;
  readonly skill?: true; // use the skill in this tick; absent otherwise, never false
}
```

`stepRun` uses the skill in the ordinary tick that consumes the command, if it is ready. In a decision step, a give-up step or a finished run the flag does nothing.

## Wire command (inside `cmds`)

| Field | Type | Meaning |
|---|---|---|
| `x`, `y` | integers, −127 to 127 | the move |
| `c`, `g`, `a` | as today | choice, give-up, auto-pick |
| `s` | `1`, or absent | NEW: use the skill |

- `{"x":127,"y":0,"s":1}` is a press while moving right.
- `s` with any other value (`0`, `true`, `"1"`), like any unknown field, makes the message invalid and ends the session with Connection lost, as today.
- One press is in one command only. It adds 6 bytes to a batch, and a page sends 3 to 15 commands at a time, far under the 1 KB limit.

## Versions

No protocol number exists or is added. `create` and `join` carry the game version and the relay pairs equal versions only, so a page without skills never gets a command with `s` from a released page. The relay itself does not read commands and does not change.

## Rejoin

The `state` message is unchanged in form. Its state text carries each player's `skill` entry ([data-model.md](../data-model.md) `Player.skill`) when there is one; a state without entries is valid.
