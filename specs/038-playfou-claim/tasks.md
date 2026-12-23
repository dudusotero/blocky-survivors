---
description: "Tasks for specs/038-playfou-claim, slice 1/1"
---

# Tasks: Playfou ownership line in the page head

**Input**: Design documents from `specs/038-playfou-claim/` ([plan.md](./plan.md), [research.md](./research.md), [quickstart.md](./quickstart.md))

**Tests**: none added; the spec asks for no unit test (Assumptions), and its success criteria are checked on the build output ([quickstart.md](./quickstart.md)).

**Organization**: one slice. Both stories are served by the same one-line change; US2 is its check that nothing else changed.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story the task belongs to

## Phase 1: User Story 1 - The owner can claim the game on playfou.com (Priority: P1) 🎯 MVP

**Goal**: the production page's head carries the claim line.

**Independent Test**: `pnpm build`, then quickstart B1 and B2.

- [x] T001 [US1] Add `<meta name="playfou-claim" content="2b0f1fb28aa24c9ea246705a5815e0d1600b8634" />`, byte for byte, inside `<head>` of `index.html`, after the description meta and before the favicon link, indented 4 spaces (research.md R1)
- [x] T002 [US1] Run `pnpm build` and check quickstart B1 and B2 on `dist/index.html` (SC-001)

## Phase 2: User Story 2 - Players notice nothing (Priority: P1)

**Goal**: nothing but the claim line changes.

**Independent Test**: quickstart B3 and B4.

- [x] T003 [US2] Check quickstart B3 (`playfou` once in `dist/index.html`, nowhere in `src/` or `public/`, SC-002) and B4 (the diff outside `specs/` is the one line in `index.html`; `dist/index.html` differs from `main`'s build by that line alone, SC-004)

## Phase 3: Polish

- [x] T004 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` locally before the PR (SC-003 is CI on the PR's head)

## Dependencies

T001 → T002 → T003 → T004. No parallel work: one file, one line.

## Implementation Strategy

One slice, one PR (plan, tasks and the change together): US1 is the whole feature; US2 is the check that it changed nothing else.
