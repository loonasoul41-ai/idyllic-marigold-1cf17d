# AGENTS.md

## Architecture

Static, no-build site. Three files carry all logic:

- `data.js` — sets `window.DATA.units`, an array of 3 units, each with an array of `exercises`. Exercise `type` is one of `mcq`, `fill`, `truefalse`, `match`. Each type has its own item shape (see existing entries as the template before adding more).
- `app.js` — hash-based router (`#/`, `#/unit/:id`, `#/exercise/:unitId/:exId`, `#/mix`). Renders directly into `#app` via string templates; no framework. Holds two pieces of runtime state: `runner` (for mcq/fill/truefalse) and `matchState` (for the match-pairs board) — these are module-level and reset on every route change.
- `styles.css` — all visual styling, per-unit accent color driven by a `--accent` CSS variable set inline per card/header.

## Conventions

- `fill` items accept multiple correct strings via an `answers` array (e.g. contraction and full form); comparison is done through `normalize()` in `app.js` (lowercase, trim, strip punctuation).
- `mcq` options are shuffled per attempt; `answer` in the data is an index into the *original* (unshuffled) `options` array, resolved against `shuffledOptions[i].correct` at render time.
- Progress is stored client-side only, in `localStorage` under key `ef_recycle_progress_v1`, keyed by exercise id. This is intentional — it's per-browser practice progress, not shared application data, so it does not need a server-side database.

## Non-obvious decisions

- No build tool/framework was introduced because the app has no server logic and a vanilla static site keeps deployment trivial.
- `match` exercises are rendered by a separate function (`renderMatchExercise`/`drawMatchBoard`) rather than reusing the question-by-question runner, because matching is a whole-board interaction rather than one-question-at-a-time.

No PLAN.md exists — this was built as a single complete deliverable, not staged milestones.
