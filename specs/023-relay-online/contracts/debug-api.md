# Contract: debug API changes (FR-005, FR-008)

Extends [specs/022-coop-revive-four/contracts/debug-api.md](../../022-coop-revive-four/contracts/debug-api.md) and the earlier debug contracts; everything there holds unless changed here.

## `snapshot().room`

`inputDelay` is `15` (was `6`). No other field changes.

## Build setting

A build with `VITE_RELAY_URL` set (production, PR previews) shows Play with a friend on any host, so `snapshot().select.friend` is not null on the production site with `?debug=1` (SC-005). A build without it is unchanged.
