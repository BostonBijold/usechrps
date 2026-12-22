> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Reports — Checklist Trust Suite (New Reports)

**STATUS: BUILT (mobile ManagerOverview only — console not extended).**
All four reports below are live, folded into the existing
`GET /api/reports` response (all new fields are Pro-gated the same way
`taskLists`/`tasks` already are — see `reports-tiering.md`) and rendered
on `components/reports/ManagerOverview.tsx`. The console's parallel
Reports surface (`ConsoleOverviewTab.tsx`) was **not** given the same
treatment — same known gap as `reports-tiering.md`'s own console note.
This is the "new/better reports" companion to `reports-tiering.md` —
that doc draws the Basic/Pro line through existing reports; this doc
built new ones. Deliberately scoped to checklist data only
(`TaskList`/`Task`/`TaskLog`/`TaskListSession`) — no Par Sheet
(inventory) and no Timesheet (clock in/out) dependency, since those
aren't universally adopted yet and the sales question this answers
("why do I need your reports, not just a paper checklist") has to work
off checklists alone.

## The owner's actual question

A restaurant owner doesn't inherently trust a checklist app any more
than a clipboard — a tap is still just a tap unless something proves it
wasn't gamed. Every report below answers one version of: "how do I know
this actually happened, correctly, by the right person, at the right
time — without standing in the kitchen watching?" That's the sales
story Signal 1/2/3 (`reports-back-entry-signal.md`) already started;
this suite is Signal 1 plus everything past it.

Two data sources already capture more than Reports currently surfaces:

- `TaskListSession` — `completionSequence`, real `startedAt` →
  `completedAt` span. `task-lists-api.md` flags this explicitly: "real
  start-to-finish duration are still not surfaced anywhere — future
  work for analytics (e.g. 'you keep starting fifteen minutes late')."
  This suite is that future work. (`pauseOrJumpCount` was considered
  for this suite but dropped — see note below.)
- `Company.timezone` — exists on the model already (added for the
  missed-list alert sweep) but `reports-back-entry-signal.md` never
  used it, deliberately deferring the "logged at 2am vs. scheduled
  time" comparison. This suite resolves that deferral.

**Note on `pauseOrJumpCount`**: an earlier draft of this suite included
a "Workflow Discipline" report built on this field. Dropped — jumping
between tasks mid-session was removed as a capability (sessions are now
strictly sequential, one task at a time), so the field no longer
accumulates a live signal. If session tracking ever gains a different
kind of mid-session deviation worth measuring, that would be a new
report against new data, not a revival of this one.

## New reports

### 1. Trust Score (the rollup — "Signal 1")

**BUILT.** `lib/trust-signals.ts`'s `computeTrustScore()`, computed per
task list inside `GET /api/reports` (`app/api/reports/route.ts`) and
rendered as `components/reports/TrustScoreBadge.tsx` next to each task
list's name on its `ManagerOverview.tsx` card. The single number the
other two reports were building toward.
`reports-back-entry-signal.md` names this directly as the still-missing
piece ("Signal 1 ... is not yet built"). Per task list, per window
(7/30-day, same `getDates`/`elapsedDates` convention as the rest of
Reports):

```ts
trustScore: number  // 0–100, per task list
```

Composite of the three existing-but-scattered signals, now combined
into one number instead of three separate cards a manager has to
mentally weigh themselves:

- **Timing integrity** — inverse of `staleBackEntryRate` (is work
  logged when it happened, not reconstructed later).
- **Duration integrity** — inverse of a new `suspiciouslyFastRate`
  field: the fraction of a list's `done` logs (tasks with a real time
  target only, same checkbox/stopwatch exclusion `Leaderboard.tsx`'s
  "late" calculation uses) that finish at or below
  `SUSPICIOUSLY_FAST_VARIANCE_RATIO` (`-0.5`, i.e. 50%+ under
  projected time — a starting point, not validated) of projected time.
  **As built, this is genuinely new per-list aggregation**, not a reuse
  of `reports-rubber-stamping-trend.md`'s own (still-unbuilt)
  first-half/second-half trend detection — that doc computes a
  *trend*, this needs a flat *rate* for the current window only, so it
  was cheaper to compute directly in `lib/trust-signals.ts`'s
  `isSuspiciouslyFast()` than to wait on that separate spec.
- **Completion integrity** — `avgCompletionRate` itself (is the work
  happening at all).

**Weighting, as built**: equal thirds —
`(timingIntegrity + durationIntegrity + completionIntegrity) / 3 * 100`,
rounded and clamped to 0–100 (`lib/trust-signals.ts`'s
`computeTrustScore`). Not validated against real usage; see Open
Questions. Rendered as a badge (`components/reports/TrustScoreBadge.tsx`)
next to each task list's name on its `ManagerOverview.tsx` card —
green/amber/burgundy at the same 80%/50% thresholds
`shared.ts`'s `completionBarColor` already uses elsewhere in Reports
(reusing the existing "strong performance" blue rather than the
`done` token, which CLAUDE.md reserves exclusively for completion
badges/dots) — not a new tab, so an owner scanning task lists sees
trust at a glance without a separate destination.

Why an owner needs this over reading the raw logs themselves: three
separate percentages (completion, variance, back-entry) don't tell a
non-technical owner which list to worry about first. One score, sorted,
does — same "reduce to actionable" instinct that made Exception
Callouts work.

### 2. Shift Punctuality (real session timing vs. schedule)

**BUILT.** `lib/shift-punctuality.ts`'s `computeShiftPunctuality()`,
called from `GET /api/reports` and folded directly onto each task
list's own object (not a separate array — one taskList, one row,
matching how Trust Score/Day-Part Pattern are shaped too). Uses
`TaskListSession.startedAt` against `TaskList.startTime`, in the
company's actual local time via `Company.timezone`
(`lib/task-list-window.ts`'s new `minutesInZone()`, generalized from
the missed-list sweep's existing `minutesNowInZone()`) — the exact
comparison `reports-back-entry-signal.md` deferred and this suite now
resolves, now that the timezone field exists to make it meaningful.

As-built shape (folded onto each `TaskListStats` entry rather than a
standalone array):

```ts
{
  // ...existing TaskListStats fields...
  avgStartOffsetMinutes: number | null,  // signed: negative = early, positive = late
  onTimeStartRate: number | null,        // sessions started within the tolerance window
  punctualitySampleSize: number,         // sessions in this window
}
```

`null` for an anytime list (no `startTime`), a company with no
`timezone` set (skipped entirely, same "don't guess" convention the
missed-list sweep uses), or zero sessions that actually started in the
window — never a misleading 0%. `ManagerOverview.tsx` only renders the
line once `punctualitySampleSize >= 2`.

Answers a distinct question from the existing timing-variance callout
(which measures task duration, not list start time): "is the opening
checklist actually starting at opening, or twenty minutes late every
day?" This is visible nowhere today — `TaskListSession` has always
recorded `startedAt`, but no report reads it against
`TaskList.startTime`. **Tolerance window, as built**: a flat
`ON_TIME_TOLERANCE_MINUTES = 10` constant in `lib/shift-punctuality.ts`
— not yet per-company configurable, see Open Questions.

Why an owner needs this: a completion rate of 100% says nothing about
whether closing started at 10pm as scheduled or at 11:45pm right before
someone went home. This is the gap between "the list got done" and "the
list got done on schedule" — the two are conflated everywhere else in
Reports today.

### 3. Task-Level Repeat Offenders (which specific check keeps failing)

**BUILT.** Computed directly in `app/api/reports/route.ts` from the
already-built `taskStats` array, plus one small supplemental query
(`TaskLog` over `priorWindowDates()`, `lib/report-dates.ts`) for the
trend comparison. Rendered as
`components/reports/RepeatOffenders.tsx`, placed in
`ManagerOverview.tsx` right after `ExceptionCallouts`. Existing
Exception Callouts flag whole task lists; this drills one level down
to the individual task — reusing data `GET /api/reports` already
returns per-task (`missedCount`, `completionRate`, `avgVariance`) but
never surfaced as its own ranked view.

```ts
{
  taskId, name, taskListId, taskListName,
  missedCount, completionRate,
  trend: "worsening" | "stable" | "improving",  // this window vs. prior window of equal length
}
```

Sorted ascending by `completionRate`, top 5, company-wide (not
per-list), filtered to tasks with at least `MIN_ENGAGED_FOR_REPEAT_OFFENDER`
(`5`, same floor `GET /api/reports/leaderboard`'s own
`MIN_ENGAGED_TO_RANK` uses) engaged days this window — so "Walk-in
Fridge Temp (Close)" surfaces directly instead of an owner having to
first notice "Closing" is the flagged list, then dig through the Logs
tab to find which specific check inside it is the actual problem.
`trend` compares this window's `completionRate` to the immediately
preceding window of equal length (e.g. this 7 days vs. the 7 before
it) — the only genuinely new query in this suite. A task with fewer
than the same 5-engaged-day floor in the PRIOR window gets `prior:
null`, which `classifyTrend()` always reads as `"stable"` rather than
guessing a direction off too little data. The trend gate itself is a
flat `TREND_THRESHOLD = 0.1` (10 percentage points of `completionRate`)
— not validated against real data, see Open Questions. Tapping a row
scrolls to that task's existing card in the Task Breakdown section
(`id={`task-${id}`}`), same mechanism `ExceptionCallouts.tsx` already
uses.

Why an owner needs this: this is the direct answer to "which report
tells me exactly what's wrong, not just that something's wrong" — the
root-cause drill-down gap flagged earlier. A manual link-into-filtered-
Logs version of this (clicking an Exception Callout to a pre-filtered
Logs view) is worth keeping too, but this report answers the question
without requiring the manager to already suspect where to look.

### 4. Day-Part Pattern (when failures cluster)

**BUILT.** Computed inside the same per-day fold `app/api/reports/route.ts`
already runs to build each task list's `daily` array — one more
grouping (by `Date.getDay()`) over data already being walked, no new
query, exactly as the build-sequencing section below anticipated.
Folded onto each `TaskListStats` entry, rendered as
`components/reports/DayPartStrip.tsx` beneath each list's existing
`TaskListChart` on `ManagerOverview.tsx`. Groups existing `TaskLog`
data by weekday and by which task list (a reasonable proxy for
day-part — Opening/Mid/Closing lists already encode shift structure
via `TaskList.timeOfDay`/name) rather than building new shift metadata.

As-built shape:

```ts
{
  // ...existing TaskListStats fields...
  byWeekday: Array<{ weekday: number, completionRate: number | null, avgVariance: number | null }>,  // 0–6
}
```

`completionRate: null` (not `0`) when this weekday had zero logged
days in the window at all — a genuine "always missed" 0% has to stay
visually distinct from "never even ran on a Tuesday this window," same
reasoning `avgVariance` already used `null` for in the original spec.
`DayPartStrip.tsx` renders a `null` day as a faded grey square rather
than a red one.

Rendered as a simple 7-column strip per list (heatmap-style,
red-to-green tint) rather than a new chart type — visually similar to
`StreakDots`, reusing that established visual language. Answers "is
Wednesday consistently worse than every other day for Closing" without
a manager having to manually cross-reference the Logs tab date-by-date.

Why an owner needs this: this is the automatic-pattern-surfacing
version of root-cause drill-down — cheaper to build than true shift/
day-part tagging (which doesn't exist as a concept yet) since it reuses
`TaskList` identity as the day-part proxy.

## Report → tier assignment

Following `reports-tiering.md`'s line (raw truth = Basic, analysis =
Pro): every report in this suite is aggregation/pattern-surfacing over
raw logs, so all five are Pro. None belong in Basic — they're the exact
"why pay for Pro" story this suite exists to build, not a day-of-status
readout.

- **Trust Score** — Pro (headline number, likely the single best
  upsell demo screenshot in this whole suite).
- **Shift Punctuality** — Pro.
- **Task-Level Repeat Offenders** — Pro.
- **Day-Part Pattern** — Pro.

## Build sequencing (cheapest/highest-signal first)

All four shipped together in one pass; this ordering held up as
accurate in hindsight, worth keeping as a record of relative cost:

1. **Task-Level Repeat Offenders** — mostly no new query (reuses
   `taskStats`); needed one small supplemental `TaskLog` query for the
   prior-window trend comparison, which the original spec anticipated
   ("one extra query per window").
2. **Trust Score** — pure composition, except duration integrity's
   `suspiciouslyFastRate` turned out to need a genuinely new per-list
   rate (see report 1's section above) rather than reusing an
   already-computed number — the one place this suite's cost estimate
   was slightly off, though still no new database read.
3. **Day-Part Pattern** — new aggregation (group by weekday), but over
   data already fetched inside the existing per-day fold — a re-fold,
   not a new query, exactly as anticipated.
4. **Shift Punctuality** — needed `Company.timezone`-aware comparison
   logic (`lib/task-list-window.ts`'s new `minutesInZone()`) plus a new
   `TaskListSession` query (`lib/shift-punctuality.ts`); the biggest
   net-new piece, as anticipated.

## Open questions — resolved as built (and what's still open)

- **Trust Score weighting.** **Resolved as built**: equal thirds
  (`lib/trust-signals.ts`'s `computeTrustScore`), not weighted toward
  completion. Not validated against real usage — worth revisiting once
  real trust scores are in front of an actual owner.
- **On-time start tolerance window (Shift Punctuality).** **Resolved
  for v1, not fully**: a flat `ON_TIME_TOLERANCE_MINUTES = 10` constant
  in `lib/shift-punctuality.ts`, applied to every company uniformly.
  **Still open**: making it per-company configurable (a 24-hour diner
  and a dinner-only spot have different tolerance for "opening ran 15
  minutes late") — moving it onto `Company` is a compatible, additive
  follow-up whenever it's actually needed.
- **Day-Part Pattern's day-part proxy.** **Not resolved / not
  built differently** — shipped exactly as specced, using `TaskList`
  identity as the day-part proxy. A company whose task lists aren't
  shift-named still gets a less meaningful version of this report; a
  real day-part/shift concept remains a bigger, separate data-model
  change, out of scope here.
- **Trust Score's relationship to the existing three separate
  signals.** **Resolved as built**: additive, not a replacement.
  `BackEntrySignal.tsx` and `ExceptionCallouts.tsx`'s variance-outlier
  callout both stay exactly as they were on `ManagerOverview.tsx` —
  the Trust Score badge sits alongside them (on each list's own card)
  as a compressed rollup, not instead of the detail cards a manager
  who wants the breakdown can still read.
- **Minimum sample size guards.** **Resolved per-report, as built**:
  Repeat Offenders reuses Leaderboard's own 5-engaged-day floor
  (`MIN_ENGAGED_FOR_REPEAT_OFFENDER`, both current AND prior window);
  Shift Punctuality's UI only renders once `punctualitySampleSize >= 2`;
  Day-Part Pattern renders `null` (grey, not misleadingly red/green)
  for any weekday bucket with zero logged days. **Still open**: Day-Part
  Pattern has no minimum before a bucket with just ONE logged day
  renders as a fully-colored (not grey) cell — a single Tuesday could
  render 100% or 0% same as a Tuesday with ten data points. Worth a
  sample-size-aware opacity/fade if this turns out noisy in practice.

## Depends on

[`reports.md`](reports.md) — the existing per-task-list/per-task fold
in `GET /api/reports` every report above extends or recomposes rather
than re-fetches. [`reports-back-entry-signal.md`](reports-back-entry-signal.md) —
Signals 2/3 this suite's Trust Score composes, and the explicit "Signal
1 not yet built" gap this suite fills. [`task-lists-api.md`](../api/task-lists-api.md) —
`TaskListSession`'s `completionSequence`/`startedAt` fields, named
there as unsurfaced and consumed here for the first time;
`Company.timezone`. [`reports-tiering.md`](reports-tiering.md) — the
Basic/Pro line this suite's reports are placed against.
