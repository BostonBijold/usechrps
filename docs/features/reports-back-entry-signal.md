> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Reports — Back-Dated Entry Signal

**Status: BUILT.**

## Why (the owner's problem)

Signal 2 of the three "checklist trust" signals — Signal 1
(`rollup-tasklist-trend.md`) is not yet built; Signal 3
(rubber-stamping via suspiciously fast completions) is the pre-existing
`avgVariance`/`ExceptionCallouts.tsx` "timing outliers" callout — see
[`reports.md`](reports.md)'s "Exception callouts" section. A completion
rate can look perfect while telling the owner nothing about *when* the
work actually happened. If closing gets logged at 2 a.m. instead of at
close, or gets entered the next morning claiming yesterday's date, the
checklist is being rubber-stamped after the fact — the exact failure mode
an owner can't see from a percentage.

## What this is not

- **Not the rubber-stamping/duration-variance signal** (tasks completed
  *suspiciously fast*) — that's the existing `avgVariance` callout. This
  is about **when** a task was logged, not **how long** it took.
- **Not a real-time alert.** This surfaces in Reports after the fact, same
  cadence as every other Overview signal — no push notification.
- **Not a full time-of-day-vs-schedule comparison.** The literal "is this
  consistently logged at 2 a.m. instead of its scheduled time" check needs
  to compare a stored timestamp against `TaskList.startTime` in the
  company's actual local timezone — deliberately **not** attempted here
  (see "Open questions" below). What's built instead needs no timezone
  assumption at all: whether an entry was made after the fact, and how
  long after.

## The actual signal: back-entries, and how stale they are

`TaskLog.isBackEntry` — set `true` whenever a log is written through the
manual time-entry path (`PATCH /api/task-logs` with both `startedAt` and
`completedAt` client-supplied), as opposed to a live timer session — is
the first half. The second half, *how* back-dated, comes from comparing
the log's server-stamped `createdAt` (never client-supplied, so it can't
be gamed the way `startedAt`/`completedAt` can on a back-entry) against
the `date` the log claims to be for.

`lib/trust-signals.ts`:
- `STALE_ENTRY_THRESHOLD_HOURS = 12` — a same-evening correction stays
  under it; a next-day-or-later entry doesn't. A starting point, not
  user-configurable in v1.
- `isStaleBackEntry(date, createdAt)` — timezone-naive by design: `date`
  (`YYYY-MM-DD`) has no explicit zone on the model, so "end of the claimed
  date" is treated as the start of the next UTC day, and `createdAt` is
  compared against that boundary directly. This is a deliberate
  simplification (see "Open questions"), not a bug — it answers "was this
  entered suspiciously long after the fact," not "was this entered outside
  business hours in this company's timezone."
- `getFlaggedBackEntryLists(taskLists)` — the shared filter (`backEntryRate
  > 0.2 || staleBackEntryRate > 0.3`) / sort (`staleBackEntryRate`
  descending) / cap (top 3) used by both the mobile and console cards, so
  the two surfaces can never flag a different set of lists.

## Data model / API changes

`GET /api/reports?days=7|30&localDate=YYYY-MM-DD`
(`app/api/reports/route.ts`) — no new database read. The per-task-list
`daily` fold already walks every `done`/`missed` log for the list; two
running counters (`backEntryCount`, `staleBackEntryCount`) accumulate
alongside it using the exact same log objects (`isBackEntry`, `date`,
`createdAt` are already on every document fetched). Per task list, adds:

```ts
taskLists: Array<{
  // ...existing fields unchanged...
  backEntryRate: number,       // isBackEntry logs / all done+missed logs, this window
  staleBackEntryRate: number,  // of this list's back-entry logs, the fraction whose
                                // createdAt is more than STALE_ENTRY_THRESHOLD_HOURS
                                // after the end of their claimed `date`
}>
```

Both rates are computed the same "engaged tasks only" way the rest of
this route already handles denominators — a list with zero logged tasks
in the window reports `0` for both rather than `NaN`.

## UI

`components/reports/BackEntrySignal.tsx` (mobile) /
`components/console/reports/BackEntrySignal.tsx` (console) — same
placement convention as `ExceptionCallouts.tsx`: top of
`ManagerOverview.tsx` (mobile, stacked above the existing two callouts)
and alongside the existing exception callouts on `ConsoleOverviewTab.tsx`
(console — the 2-column exception-callout grid became 3 columns to fit
this card in, rather than wrapping to a second row). Both fetch nothing of
their own — they're pure client-side sorts over the same `ReportsData`
their parent already has from `GET /api/reports`, via the shared
`getFlaggedBackEntryLists` helper in `lib/trust-signals.ts`. Note this
diverges from `console-reports.md`'s documented convention for the
existing two exception callouts (re-implemented inline in
`ConsoleOverviewTab.tsx` rather than imported) — this card is instead a
real shared component reused by both surfaces, since its filter/sort
needed to be identical on both sides and a copy-paste of the threshold
logic risked drifting.

Each flagged list is a scroll-to-anchor shortcut into that list's existing
`TaskListChart`/`TaskListMiniChart` card, reusing the same
`id={`tasklist-${id}`}` + `scrollIntoView` mechanism `ExceptionCallouts.tsx`
already established — no new destination, no new routing. Suppressed
entirely when nothing clears either threshold, same suppression rule
`ExceptionCallouts.tsx` uses for its own "worst lists" callout. Each entry
reads like: *"Closing — 4 of 7 entered after the fact, most days late"* —
the counts are reconstructed client-side from `backEntryRate` and the
list's own `daily[].loggedCount` sum (the exact engaged-log count, since
`TaskLog` enforces one log per task/day/location), not sent as separate
fields from the API.

## Open questions / deferred

- **True time-of-day-vs-schedule comparison** (the literal "logged at
  2 a.m. instead of close time" check) is not built here. It needs: (1)
  confirmation of where a company's timezone lives in the data model —
  `Company.timezone` now exists (see CLAUDE.md's Company model, added for
  the missed-shift-list alert sweep) and could serve this too — and (2) a
  decision on whether `TaskList.startTime` is meant as that timezone's
  local wall-clock time. Once both are confirmed, this can extend the same
  per-list aggregation above with an `offHoursRate` field.
- **Live (non-back-entry) off-hours logging** — a task genuinely timer-
  started at 2 a.m. (not back-entered) is a different, arguably worse
  signal and isn't caught by anything in this spec, which only looks at
  back-entries. Folds into the same future piece above.
- **Threshold tuning** — `0.2`/`0.3`/`12h` are starting points, not
  validated against real data yet.
- **Per-employee breakdown** — this aggregates per task list only,
  matching `ExceptionCallouts.tsx`'s existing scope; a "which specific
  person's entries are stale" view would extend `Leaderboard.tsx` instead,
  not this card.
- **Rollup-level surfacing** — whether a location's stale-back-entry rate
  should also feed a future rollup "at risk" signal is left open until
  real usage can be compared against Signal 1's own eventual build.

## Depends on

[`api/task-lists-api.md`](../api/task-lists-api.md) — `TaskLog`'s
`isBackEntry`, `createdAt`, and `date` fields this reads directly, and the
manual time-entry write path (`PATCH /api/task-logs`) that sets
`isBackEntry`. [`reports.md`](reports.md) — the existing per-task-list
aggregation in `GET /api/reports` this extends, and
`ExceptionCallouts.tsx`'s suppression/sort/scroll-anchor conventions this
reuses rather than reinvents. [`console-reports.md`](console-reports.md) —
the console Overview tab's exception-callout grid this adds a third card
to.

## Files

- `lib/trust-signals.ts` — `STALE_ENTRY_THRESHOLD_HOURS`,
  `isStaleBackEntry`, `getFlaggedBackEntryLists`.
- `app/api/reports/route.ts` — `backEntryRate`/`staleBackEntryRate` added
  to the existing per-task-list fold.
- `components/reports/shared.ts` — the two new fields on `TaskListStats`.
- `components/reports/BackEntrySignal.tsx` — mobile card, rendered from
  `components/reports/ManagerOverview.tsx`.
- `components/console/reports/BackEntrySignal.tsx` — console card,
  rendered from `components/console/reports/ConsoleOverviewTab.tsx`.
