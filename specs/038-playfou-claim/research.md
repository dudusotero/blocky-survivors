# Research: Playfou ownership line in the page head

## R1: Where the claim line goes

- **Decision**: inside `<head>` of `index.html`, right after the multi-line description meta and before `<link rel="icon">`, indented 4 spaces like the other head tags.
- **Rationale**: it sits with the other `<meta>` tags; the spec allows any place in `<head>` (Clarifications). Vite's HTML transform keeps head meta tags as written, so `dist/index.html` carries the same bytes.
- **Alternatives considered**: first line of `<head>` (before `charset`): rejected, `charset` should stay first; injecting it from `vite.config.ts`: rejected, more code and a second file for no gain (FR-003, constitution I).
