# Contract: debug API changes (spec FR-007)

Extends `specs/021-online-coop/contracts/debug-api.md` and the earlier debug contracts; everything there holds unless changed here.

## `snapshot().run.players[i]`

Gains `revive` (integer 0 to 180) and `away` (boolean), in every run (0 and false in single player).

## `snapshot().room`

```ts
{
  code: string | null;
  link: string | null;                 // origin + pathname + '?room=ABCD' (no other parameters)
  role: 'host' | 'guest';
  localPlayer: 0 | 1 | 2 | 3;
  connection: 'connecting' | 'open' | 'rejoining' | 'closed';
  players: { id: 0 | 1 | 2 | 3; tag: 'P1' | 'P2' | 'P3' | 'P4'; hero: HeroKind | null; status: 'here' | 'gone' | 'left' }[];
  inputDelay: 15; // 15 since specs/023-relay-online
  waiting: boolean;
  pausedBy: number[];
  hashCheck: { tick: number; local: number; remote: { id: number; hash: number }[] } | null;
  desync: number | null;
  rejoin: { step: number; hash: number; matched: boolean } | null;
}
```

`friendGone` is removed (each player's `status` replaces it). On the room screen `status` is `'here'` for every seated player.

## `snapshot().roomScreen`

`cards[].tags` lists `'P1'` to `'P4'` and `'You'` (the local one gets both its tag and `You`); up to four tags per card.

## `snapshot().pause`

Gains `screen: 'rejoining'` (the "Connection lost. Rejoining…" screen) with `seconds` (whole seconds left of the 60) and the button `leave`.

## `drawn()`

Gains `reviveRings: { player: number; share: number }[]`, one per ring drawn (share = `revive / 180`), and `tags: { player: number; text: 'P1' | 'P2' | 'P3' | 'P4' }[]` for the tags drawn above other players' heroes.

## `window.__blocky.dropConnection()`

Test mode only. Closes the page's relay socket as a network drop would (no `leave` sent), so the page takes the rejoin path by itself; returns `snapshot()`. Outside a room it does nothing and returns the snapshot.

## URL flags

- `?down=<ids>` (comma-separated player ids, honoured only with `?debug=1`, only on the host in a room): those heroes start down and not away; ignored when it lists every player of the run; ids outside the run are dropped. Sent in the `start` setup, so every browser starts the same run.
- `?room=<code>`: while in a room the page's own address carries `room=<code>` alongside its other parameters (written with `history.replaceState`, removed on leaving), so a reload rejoins the run with `?debug=1` and the rest kept.
