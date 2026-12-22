> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Console — Rollup Dashboard v2 (tiles)

**Status: BUILT (v1 of the rebuild) — four hardcoded tiles, unfiltered click-through, no swap UI, no persistence.**

Replaces the old fixed top strip (avg completion, tasks logged, missed
lists, below-par) on `admin-console.md`'s Phase 2 rollup (`/console`,
`components/console/RollupTable.tsx`). `totalTasksLogged` was dropped from
the strip as a volume vanity metric (it is still returned by the API and
still a column in the per-location table).

## Why

A pile of raw numbers plus a many-column table gave no single "is this
store fine or not" signal. Tiles are single glanceable status numbers;
color (burgundy border/number) carries the status, matching
`ExceptionCallouts.tsx`'s red-tint convention.

## What's built

`components/console/RollupTiles.tsx` renders four tiles from
`GET /api/reports/rollup`'s `companyTotals` (see
[`admin-console.md`](admin-console.md) Phase 2 for the rest of that
response):

| Tile | Face | Warn (burgundy) when | Click → |
|---|---|---|---|
| Completion | `avgCompletionRate` | below 90% (same bar as the at-risk signal) | `/console/reports?tab=overview` |
| Danger Items | `missedTaskListCount + belowParItemCount`, with both sub-counts shown beneath ("3 missed lists · 5 below par") | sum > 0 | `/console/reports?tab=overview` |
| Rejected Tasks | open `TaskRejection` count | > 0 | `/console/reports?tab=logs` |
| Leaderboard | top performer's name, "N tasks completed" | never | `/console/reports?tab=overview` |

### API additions (`GET /api/reports/rollup`, owner-only, unchanged auth)

- Per location and in `companyTotals`: `rejectedTaskCount: number`.
  Computed by `lib/reports.ts`'s `getOpenRejectionCountForLocation`
  (`TaskRejection` `status: "open"`, same predicate as
  `GET /api/task-rejections/open-count`) and summed across locations in
  the one rollup request — no N calls and no company-wide variant of the
  open-count route.
- Per location and in `companyTotals`: `topPerformer: { userId, name,
  doneCount } | null`. `getTopPerformerForLocation` picks whoever logged
  the most `state: "done"` `TaskLog`s in the window — raw volume,
  deliberately **not** `GET /api/reports/leaderboard`'s completion-rate
  ranking, and **no cross-location normalization** (a high-volume
  location's employee can top the company tile; accepted for v1). The
  company value is the best of the per-location tops (users belong to one
  location).

The Leaderboard tile does not go through the Pro-gated
`/api/reports/leaderboard` route; the rollup route is owner-only and
`PRO_GATING_ENABLED` is currently `false` (see `lib/subscription-tier.ts`).
When tiers are sold, decide whether the whole rollup, or just this tile,
is Pro-gated — not yet enforced.

### Click-through

`RollupTable.tsx`'s `handleTileOpen` pushes `/console/reports?tab=…`.
`app/(console)/console/reports/page.tsx` passes `?tab=` to
`ConsoleReportsView` as `initialTab` (unknown values, or `pacing` for a
non-owner, fall back to Overview). For a single-location company it first
`PATCH`es `/api/session/active-location` to that location; a
multi-location company-wide tile opens Reports for whichever location is
currently active. Lands on the tab **unfiltered** — no rejected-only filter
exists on Logs.

### Layout

- **1 active location**: tiles only, scoped to that location (the company
  totals *are* that location). The per-location table is not rendered — it
  would repeat the tiles as a single row.
- **2+ active locations**: company-wide tiles, then the existing
  per-location table unchanged (row click still opens that location's
  Reports). The table is kept as the secondary/detail view; per-location
  tile grids were not built.

## Decisions made for this build (were open questions)

1. **Swap UI**: none. Strictly four fixed tiles.
2. **Danger Items**: shows the sum plus both sub-counts; one click target
   (Reports Overview), not one per sub-count.
3. **Rejected count, company scope**: summed inside the rollup route (above).
4. **Single-location behavior**: table suppressed (above).
5. **Multi-location layout**: table kept beneath company tiles.
6. **Filtered click-through**: not built, no committed timeline.
7. **Rejected-only view**: not built. The fast-follow needs a `rejected`
   state filter on Logs (or a small dedicated view).

## Deferred

Per-owner saved/customizable tiles and a wider tile menu (time clock/
overtime, specific par items, specific task lists); per-location tile
grids; filtered deep links (danger items → Inventory pre-filtered to
below-par, rejected → Logs filtered to `state: "rejected"`, completion →
the specific `atRiskTaskListNames`).

## Depends on

[`admin-console.md`](admin-console.md) (Phase 2 rollup, `RollupTable.tsx`,
`GET /api/reports/rollup`), [`console-reports.md`](console-reports.md) (the
tabs tiles land on), [`console-rollup-tasklist-trend-signal.md`](console-rollup-tasklist-trend-signal.md)
(at-risk signal, candidate for a future tile),
[`manager-task-list-review.md`](manager-task-list-review.md) (rejections),
[`pricing-billing.md`](pricing-billing.md) (Pro tier split).
