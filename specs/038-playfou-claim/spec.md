# Feature Specification: Playfou ownership line in the page head

**Feature Branch**: `dudusotero/playfou-ownership-spec`

**Created**: 2026-12-23

**Status**: Draft

**Input**: GitHub issue #255, "Playfou ownership line in the page head". The issue body is the source of truth: the site playfou.com lists this game in its catalogue, by embedding the production address, as "not yet claimed"; the owner decided on 2026-12-23 to claim it, which that site verifies with one line in the head of the production page. Add this line, exactly as written, inside the `<head>` of `index.html`: `<meta name="playfou-claim" content="2b0f1fb28aa24c9ea246705a5815e0d1600b8634" />`. The value is a public verification code, not a secret. Nothing else changes: no script, no request to that site, no text on screen. Done when the production build's `index.html` has the line in its head, once, with the exact value, and the game plays as before.

## Terms

- **Claim line**: exactly `<meta name="playfou-claim" content="2b0f1fb28aa24c9ea246705a5815e0d1600b8634" />`, byte for byte as the issue writes it.
- **Production build**: the `dist/` folder that `pnpm build` writes, which `.github/workflows/deploy.yml` publishes on a release.

## Clarifications

### Session 2026-12-23

- Q: Where inside `<head>` does the claim line go? → A: Anywhere inside `<head>`; the issue names no position. The plan picks one (for example after the description meta). (auto-answered by agent)
- Q: Does this change need the `ui` label and Web QA? → A: No. The player sees and hears nothing new (FR-003), so it is not "anything a player can see or play" (constitution V); the checks are the build check (SC-001, SC-002) and CI. The game playing as before is covered by CI (SC-003) and by the build being otherwise unchanged (SC-004). (auto-answered by agent)
- Q: Does it go through the maintenance lane? → A: No. `index.html` is build configuration that changes the shipped game, which constitution IV keeps out of that lane; the change follows spec → plan → tasks → implement from issue #255. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The owner can claim the game on playfou.com (Priority: P1)

After the owner approves and publishes the next release, the production page's source carries the claim line in its head, so the owner can confirm the claim on playfou.com.

**Why this priority**: it is the whole feature.

**Independent Test**: run `pnpm build` and read `dist/index.html`.

**Acceptance Scenarios**:

1. **Given** the change is merged, **When** `pnpm build` runs, **Then** `dist/index.html` contains the claim line exactly once, between `<head>` and `</head>`.

### User Story 2 - Players notice nothing (Priority: P1)

A player opens the game and plays as before: no new text, sound, script or network request.

**Why this priority**: the issue says nothing else changes.

**Independent Test**: compare the production build before and after the change.

**Acceptance Scenarios**:

1. **Given** the production build with the change, **When** its `dist/index.html` is compared with the one built from `main` before the change, **Then** the only difference is the claim line, and no file outside `index.html` and `specs/` changed in the PR.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `index.html` MUST contain the claim line inside its `<head>`, exactly once, byte for byte as written in Terms.
- **FR-002**: The production build's `dist/index.html` MUST contain the claim line inside its `<head>`, exactly once, byte for byte.
- **FR-003**: Nothing else changes: no script, stylesheet, link or other tag is added, no request is made to playfou.com or any other address, and nothing new is drawn or played.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After `pnpm build`, the text `<meta name="playfou-claim" content="2b0f1fb28aa24c9ea246705a5815e0d1600b8634" />` occurs exactly 1 time in `dist/index.html`, and that occurrence lies after `<head>` and before `</head>`.
- **SC-002**: `dist/index.html` contains the text `playfou` exactly 1 time (no second tag, script or address naming that site), and no file of `src/` or `public/` contains `playfou`.
- **SC-003**: CI (lint, typecheck, test and build) is green on the PR's head commit.
- **SC-004**: The PR's diff outside `specs/` is the one added line in `index.html`, and `dist/index.html` built from the PR's head differs from `dist/index.html` built from the commit the PR branches from only by that line; since the game's code, assets and other build files are untouched, the game plays as before.

## Assumptions

- The claim line is 84 characters with its 4-space indent, under Prettier's `printWidth` of 100, so `pnpm format` and `pnpm lint` keep it on one line exactly as written; Vite copies head meta tags into `dist/index.html` without changing them.
- The content value is a public verification code meant to be read in the page's source, so committing it in this public repository breaks no rule about secrets (constitution, Technical Constraints).
- The line adds no request, tracking or analytics: a meta tag is read only by whoever fetches the page, so the constitution's "no analytics or tracking" holds.
- Confirming the claim on playfou.com after the deploy is the owner's; the factory does nothing on that site. The release follows the usual owner-approved flow.
- No unit test is added: there is no game logic; SC-001 and SC-002 are checked on the build output in the PR's Proof of Done.

## Later

- Removing the claim line, in a change of its own.
- Anything on playfou.com.
