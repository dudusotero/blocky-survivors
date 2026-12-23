# Quickstart: checking the claim line

Rules: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

Build check, after `pnpm build` (Git Bash):

| # | Covers | Command | Expected |
|---|---|---|---|
| B1 | US1-1, SC-001 | `grep -cF '<meta name="playfou-claim" content="2b0f1fb28aa24c9ea246705a5815e0d1600b8634" />' dist/index.html` | `1` |
| B2 | SC-001 | `sed -n '/<head>/,/<\/head>/p' dist/index.html \| grep -cF 'playfou-claim'` | `1` (the line lies between `<head>` and `</head>`) |
| B3 | SC-002 | `grep -o playfou dist/index.html \| wc -l`; `grep -ril playfou src public` | `1`; no file listed |
| B4 | US2-1, SC-004 | `git diff --stat origin/main -- . ':!specs'`; build `main` and diff the two `dist/index.html` | only `index.html`, 1 insertion; the two built pages differ by the claim line alone |

No browser check: the player sees and hears nothing new (spec Clarifications); CI covers SC-003.
