# Implementation Plan: Playfou ownership line in the page head

**Branch**: `038-playfou-claim` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/038-playfou-claim/spec.md` (GitHub issue #255)

## Summary

Add the claim line `<meta name="playfou-claim" content="2b0f1fb28aa24c9ea246705a5815e0d1600b8634" />` to the `<head>` of `index.html`, right after the description meta and before the favicon link, with the 4-space indent of its neighbours. Vite copies it into `dist/index.html` unchanged. Nothing else changes.

## Technical Context

**Language/Version**: HTML (Vite's entry `index.html`); no TypeScript changes

**Primary Dependencies**: none touched, none new

**Storage**: none

**Testing**: no unit test (no game logic; spec Assumptions); SC-001 and SC-002 are checked on `dist/index.html` after `pnpm build` ([quickstart.md](./quickstart.md)); CI covers SC-003

**Target Platform**: every browser the game supports; a meta tag has no effect on play

**Project Type**: static browser game

**Performance Goals**: none; 84 bytes more in the page

**Constraints**: FR-003: no other tag, script or request; Prettier keeps the line as written (84 characters, under `printWidth` 100)

**Scale/Scope**: one added line in `index.html`; one pull request (slice 1/1)

No open question: [research.md](./research.md) has the one decision. No data model (no entity) and no contract (no interface changes).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.* Constitution 1.1.0.

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One meta tag; no dependency, screen, request or tracking |
| II. Original content | PASS | None added |
| III. Deterministic core | PASS | `src/core/` unchanged |
| IV. Spec-driven factory | PASS | Issue #255, spec merged (e56d97f); `index.html` is shipped build configuration, so not the maintenance lane |
| V. Proof of Done | PASS | CI and the build check; no `ui` label, the player sees nothing new |
| VI. Proportionate rigor | PASS | No test beyond the build check the SCs name |
| VII. Desktop and touch | PASS | Nothing drawn or played changes |

Technical Constraints: the content value is a public verification code, not a secret (spec Assumptions). Post-design re-check: PASS, nothing changed.

## Project Structure

### Documentation (this feature)

```text
specs/038-playfou-claim/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
index.html    # the claim line inside <head>, after the description meta
```

**Structure Decision**: the only source change is the one line in Vite's entry HTML.

## Complexity Tracking

None.
