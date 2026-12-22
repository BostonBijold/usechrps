> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Reports — Rubber-Stamping Trend Line

**Status: NOT BUILT — spec only.**

## Why (the owner's problem)

Signal 3 of the three "checklist trust" signals — see
[`rollup-tasklist-trend.md`](rollup-tasklist-trend.md) (Signal 1) and
[`reports-backdated-entry-signal.md`](reports-backdated-entry-signal.md)
(Signal 2). The system already computes, per task, whether it's being
completed suspiciously fast relative to its own target
(`avgVariance`, `reports.md`'s Stories 3–4) — but only as a single
averaged number for the whole window, surfaced as a top-3 snapshot
callout. A snapshot can't answer the question an owner actually has:
*is this list getting worse* — was the closing checklist taking the full
20 minutes a month ago and now blowing through in 5, a trend that a
single "currently -60% variance" number doesn't show on its own.

## What this is not

- **Not a new variance formula.** `(actualMinutes - projectedMinutes) /
  projectedMinutes` is the same math `ExceptionCallouts.tsx`'s existing
  "running long / suspiciously fast" callout already uses
  (`reports.md`, Stories 3–4) — this doesn't change what "fast" means,
  only re-aggregates the same underlying numbers across a new axis
  (per day, per list) instead of the existing one (averaged across the
  whole window, per task).
- **Not a replacement for the existing per-task callout.**
  `ExceptionCallouts.tsx`'s top-3 variance-outlier list stays exactly as
  built — this is an additional, list-level, trend-shaped view sitting
  alongside it, not instead of it.
- **Not automatic anomaly detection.** This surfaces a simple
  first-half-vs-second-half comparison (see below), not a statistical
  slope fit — good enough to answer "is this drifting the wrong way,"
  not a forecasting model.
- **Not scoped to checkbox/stopwatch tasks.** Those have no real time
  target, so "fast" is meaningless for them — same exclusion
  `Leaderboard.tsx`'s "late" calculation already applies (`reports.md`'s
  Leaderboard section).

## The actual signal

For each task list, per day in the window, average `(actualMinutes -
projectedMinutes) / projectedMinutes` across that day's `done` logs for
tasks in the list that have a real time target (excludes
checkbox/stopwatch types — the exact filter `Leaderboard.tsx` already
uses for "late"). A day with zero qualifying logs gets `null`, not `0` —
"no data" and "right on target" have to stay visually distinct.

To flag drift rather than just display it: split the window's dates in
half (first ~half vs second ~half — for 7 days, roughly 3–4 and 3–4; for
30 days, roughly 15 and 15), average each half's non-null days, and
compare. A list is flagged when the second half is **both** already
running fast (average variance below 0) **and** meaningfully faster than
the first half (a wider negative gap than a tolerance constant) — this
two-part gate is what separates "this list has always run a bit fast" (not
interesting) from "this list is trending toward being rushed" (the actual
signal). Same `engagedDays`-style minimum-sample guard as the existing
outlier callout applies per half, so one slow Tuesday doesn't swing the
whole comparison.

## Data model / API changes

Extend `GET /api/reports?days=7|30&localDate=YYYY-MM-DD`
(`app/api/reports/route.ts`). Per task list, add:

```ts
taskLists: Array<{
  // ...existing fields unchanged...
  dailyAvgVariance: Array<{ date: string; avgVariance: number | null }>;
  varianceTrendDelta: number | null;
    // secondHalfAvg - firstHalfAvg; more negative = trending faster.
    // null if either half has fewer than MIN_HALF_SAMPLE_DAYS
    // (default 3) days with qualifying logs.
}>
```

**Constants** (a new `lib/trust-signals.ts`, shared with
[`reports-backdated-entry-signal.md`](reports-backdated-entry-signal.md)'s
constants file): `MIN_HALF_SAMPLE_DAYS = 3`,
`TREND_FLAG_THRESHOLD = 0.15` (the minimum widening, in variance-ratio
terms, between halves to call it a trend rather than noise) — starting
points, not validated against real data yet.

**Aggregation**: extends the same per-task-list fold `app/api/reports/route.ts`
already runs to produce `avgVariance` at the task level — the per-log
`actualMinutes`/`projectedMinutes` pairs it already reads are grouped one
more way (by list + date) alongside the existing grouping (by task,
across the whole window). No new database query.

## UI

**Trend chart** — `components/reports/RubberStampTrendChart.tsx` (mobile)
/ a console equivalent under `components/console/reports/`, rendered
directly beneath each task list's existing `TaskListChart` /
`TaskListMiniChart` card in the Task List Performance section (so
completion and speed read together, for the same list, in the same
place) — not a new tab or a separate section. A day-by-day bar chart of
`dailyAvgVariance`, a dashed zero-line for "on target," bars shaded
neutral near zero and increasingly amber/burgundy the more negative
(faster) they run — reusing `shared.ts`'s existing bar-chart plumbing and
adding one new color helper (`varianceBarColor`) alongside the existing
`barColor`/`completionBarColor`.

**Callout** — `components/reports/RubberStampSignal.tsx` (mobile) /
console equivalent, same placement convention as the other two
signals — the manager Overview's callout row, alongside
`ExceptionCallouts.tsx` and
[`reports-backdated-entry-signal.md`](reports-backdated-entry-signal.md)'s
`BackEntrySignal.tsx` (three side by side on console, per
`console-reports.md`'s existing pattern; stacked on mobile). Lists task
lists that clear the two-part gate above, sorted by `varianceTrendDelta`
ascending (most-negative-delta first), top 3, suppressed entirely when
nothing clears it. Each entry reads like: *"Closing — averaging 20% under
target three weeks ago, now 55% under."* Each entry is a scroll-to-anchor
shortcut into that list's card (`id={`tasklist-${id}`}`), same mechanism
`ExceptionCallouts.tsx` and the Signal 2 callout already use.

## Open questions / deferred

- **Threshold tuning** — `MIN_HALF_SAMPLE_DAYS = 3` and
  `TREND_FLAG_THRESHOLD = 0.15` are starting points, not validated
  against real data.
- **7-day window headroom** — splitting 7 days into two halves of
  3–4 leaves very little room for the `MIN_HALF_SAMPLE_DAYS` gate to
  clear on a list that isn't run daily; this signal may end up
  effectively 30-day-only in practice. Worth confirming once real data
  is in front of it rather than deciding now.
- **Per-task, not just per-list, trend** — this spec aggregates at the
  list level to match the other two signals' scope. A "which specific
  task inside the list is driving the trend" drill-down isn't built —
  the existing per-task `avgVariance` (already in the response) is still
  there to look at manually, just not connected to this trend view.
- **Statistical rigor** — the first-half/second-half comparison is a
  deliberately simple heuristic, not a trend line fit or seasonality-aware
  model. If it produces noisy false positives once tested against real
  usage, tightening the gate (rather than a more sophisticated model) is
  the first thing worth trying.

## Depends on

[`reports.md`](reports.md) — the existing per-task `avgVariance`
computation and `ExceptionCallouts.tsx`'s "running long / suspiciously
fast" callout, whose formula and checkbox/stopwatch exclusion this
reuses; `TaskListChart.tsx`/`console-reports.md`'s `TaskListMiniChart.tsx`,
which this trend chart renders alongside.
[`reports-backdated-entry-signal.md`](reports-backdated-entry-signal.md) —
Signal 2, sharing this doc's `lib/trust-signals.ts` constants file and
callout placement convention. [`rollup-tasklist-trend.md`](rollup-tasklist-trend.md) —
Signal 1, the third sibling in this "checklist trust" set.
