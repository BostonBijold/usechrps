> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Console — Rollup Task-List Trend Signal

**Status: BUILT.**

## Why (the owner's problem)

The rollup dashboard (`/console`, `RollupTable.tsx`) showed one blended
completion-rate number per location — that number can look fine while a
specific checklist (closing, food-safety) is quietly failing at a specific
store. An average hides exactly the risk an owner cares about most: is a
trusted checklist actually getting done, not "is the store's overall
percentage okay." This closes the gap `admin-console.md`'s Phase 2
explicitly flagged as deferred: "No trend-over-time rollup chart."

This is Signal 1 of three planned "checklist trust" signals for Reports —
this doc covers only the per-list completion-rate breakout. Time-of-day
variance and the rubber-stamping trend are separate, later specs, not
built here.

## What this is not

- **Not a new chart at the rollup level.** The rollup stays a table, one
  row per location. This adds a count/badge to that row, not a chart.
- **Not a change to the single-location trend view.**
  `components/reports/TaskListChart.tsx` (mobile) and
  `TaskListMiniChart.tsx` (console — see `console-reports.md`) already
  render each task list's day-by-day completion as its own chart, for
  both the 7- and 30-day windows. That already satisfies "broken out by
  list, not blended" at the single-location level. This spec doesn't
  touch either component.
- **Not inventory-related** — deliberately out of scope; checklist trust,
  not par sheets, per Boston's framing.
- **Not a "critical task list" designation.** `TaskList` has no flag
  distinguishing a closing/food-safety list from any other. This flags
  any task list crossing the threshold, not only designated-critical
  ones — see Open Questions.

## Data model / API changes

`GET /api/reports/rollup?days=7|30&localDate=YYYY-MM-DD`
(`app/api/reports/rollup/route.ts`) now returns, per location:

```ts
locations: Array<{
  // ...existing fields unchanged (avgCompletionRate, totalTasksLogged,
  // missedTaskListCount, belowParItemCount, activeEmployeeCount)...
  atRiskTaskListCount: number,       // task lists at this location with
                                     // avgCompletionRate < AT_RISK_COMPLETION_THRESHOLD
                                     // over the window
  atRiskTaskListNames: string[],    // up to 3, worst-first, for a hover tooltip
}>
```

Not added to `companyTotals` — a company-wide "at risk" count would
double-count the same list-level risk the per-location column already
shows, and doesn't map to one clean actionable number the way the column
does (matches the spec's original call to skip a new `StatTile`).

**Threshold**: `lib/reports.ts`'s `AT_RISK_COMPLETION_THRESHOLD` (`0.9`) —
the same cutoff `components/reports/ExceptionCallouts.tsx`'s "worst task
lists" callout already uses (`reports.md`'s Stories 3–4). One constant,
not duplicated as a second magic number.

**Aggregation**: `lib/reports.ts`'s
`getAtRiskTaskListsForLocation(companyId, locationId, dates)` — fetches
this location's active `TaskList`s, their active `Task` placements, and
those tasks' `TaskLog`s over the window (same query shape
`getLocationTaskCounts` already runs), groups by `taskListId` instead of
collapsing into one company-wide count, computes each list's
`doneCount / (doneCount + missedCount)` (only lists with at least one
`done`/`missed` log in the window are considered — an untouched list isn't
"at risk," it's unused), and returns the ones below threshold, sorted
ascending by rate (worst first). Reuses the exact done/missed state check
`getLocationTaskCounts` already applies — no new definition of "done" or
"missed" introduced.

Only a count plus up to 3 names travels over the rollup route — no daily
arrays, no chart-ready data. This keeps the route's existing "one number
per location" shape, matching `admin-console.md`'s stated reason for not
sharing `GET /api/reports`'s heavier payload with the rollup.

## UI

`components/console/RollupTable.tsx` — new **"At Risk"** column, placed
right after the existing Completion column (and before Logged/Missed
Lists/Below Par/Employees). Renders `atRiskTaskListCount` in
`text-burgundy-light` when `> 0` (same red-tint convention the existing
`missedTaskListCount`/`belowParItemCount` columns already use), an em
dash (`—`) when `0`. Hovering a nonzero count shows `atRiskTaskListNames`
via a plain `title` attribute — no new tooltip component for up to 3
short strings. The empty-state row's `colSpan` was bumped from 6 to 7 to
match the new column count.

Row click behavior is **unchanged** — still sets the active location and
pushes to `/console/reports`, where the owner already sees every task
list's day-by-day breakdown via the existing `TaskListMiniChart`s. This
column is a heads-up that sends the owner to the right place, not a new
destination of its own.

Top `StatTile` strip: **no new tile**, as decided above.

## Open questions / deferred

- **No "critical list" concept.** Any task list crossing the 90%
  threshold surfaces — not specifically closing/food-safety lists. If
  Boston wants those weighted higher or called out separately, `TaskList`
  needs a new flag first — a data-model change, not part of this pass.
- **Threshold tunability.** 90% is hard-coded, matching the existing
  exception-callout convention. No per-company or per-location override.
- **A true rollup-level trend-over-time chart** — the literal thing
  `admin-console.md` flagged as deferred — is still not built by this
  pass. This adds a per-location snapshot signal, not a multi-week line
  chart at the rollup level itself. Remains future work.
- **Window**: this column reuses whichever 7-day/30-day toggle the owner
  already has selected on the rollup page; no independent window control
  for it.

## Depends on

[`admin-console.md`](admin-console.md) — `RollupTable.tsx`,
`GET /api/reports/rollup`, and `lib/reports.ts`'s
`getLocationTaskCounts`, which this extends.
[`reports.md`](reports.md) — `ExceptionCallouts.tsx`'s existing 90%
"worst task lists" threshold, reused here, and `TaskListChart.tsx` /
`console-reports.md`'s `TaskListMiniChart.tsx`, the already-built
per-list drill-down this column links through to.
