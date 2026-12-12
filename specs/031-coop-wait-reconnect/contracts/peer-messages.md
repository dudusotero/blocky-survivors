# Contract: messages between pages (changes to specs 021 and 022)

Extends `specs/022-coop-revive-four/contracts/relay-protocol.md`; everything there holds unless changed here. The relay does not change: it forwards `state.data` without reading it and already knows `join.seat`.

## `state.data`

`{ step, hash, state, wait? }`. `wait` is present only when the run waits at `step`:

```ts
wait: {
  cmds: Command[][];                          // one list per player of the run, from `step` on
  pauses: { player: number; step: number }[];
  gone: { player: number; ms: number }[];
  left: number[];
}
```

`Command` is the wire command of `cmds` (`x`, `y`, `c?`, `g?`, `a?`, `s?`).

The receiver checks it exactly, like every message: no other field; 2 to 4 lists, each with at most 64 valid commands; players 0 to 3, distinct within each of `pauses`, `gone` and `left`; steps and `ms` whole numbers from 0 to 2^31 − 1. A message that fails ends as Connection lost, as today. When the number of lists differs from the number of players in the decoded state, or a named player is not one of them, the page reads "Could not rejoin.", as for a wrong hash.

## `rejoinAt`

Unchanged in form. `step` may now be the stopped step itself, and a second `rejoinAt` for the same player replaces the first. On both, every page drops the commands it holds from that player for `step` and later.

Order on the sender: every `rejoinAt`, then every `state`.

## `join.seat`

Also sent by a reloaded page that knows its seat. Answers as in spec 022: the named seat if it is held, else the lowest held one, else `error started`.

## `error started` while rejoining

The page closes the socket and joins again 2 s later, until 60 s after it lost the connection.

## Sequence: the awaited player is back

P1 stands; P2 and P3 are down. P1's connection drops → `gone { player: 0 }` to P2 and P3, after P1's last commands → both stop at step X. P1 joins with its seat → `joined { rejoin }` to P1, `returned { player: 0 }` to P2 and P3 → P2 sends `rejoinAt { player: 0, step: X }` to all and `state { to: 0, data: { step: X, …, wait } }` → P1 checks the hash and sends its commands from X → all run X.
