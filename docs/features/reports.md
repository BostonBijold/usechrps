> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Reports

Renamed from "Analytics" — a real-world label managers and employees recognize. `app/(app)/reports/page.tsx` → `ReportsView` → `ReportsContent` (`components/ReportsContent.tsx`, `"use client"`), a thin segmented-control dispatcher over two sub-tabs: **Overview** (chart-based trends, split by role below) and **Logs** (a chronological history, new — see "Logs tab" below). Both are backed by `GET /api/reports` (`app/api/reports/route.ts`, renamed from `/api/analytics`) and, for Logs, the new `GET /api/task-logs/history` (`app/api/task-logs/history/route.ts`).

These live inside the Reports page itself, **not** a new bottom-nav slot — the nav's 4th placeholder (see [team-invites.md](team-invites.md)'s "Team tab UI" section) is untouched.

## Location scoping

Every query in `GET /api/reports`/`/api/reports/leaderboard`/`/api/reports/inventory`/`GET /api/task-logs/history` resolves its `locationId` via `pickActiveLocationId` (`lib/session.ts`) — for an employee/manager this is always just their own location; for an owner it's their location-switcher selection, defaulting to their own location if unset. `ReportsView` renders `components/LocationSwitcher.tsx` under its `<Header>` so an owner can actually change it — see [`locations.md`](locations.md)'s "Location switcher". Since each of `ReportsContent`'s four sub-tabs (`ManagerOverview`/`EmployeeOverview`/`LogsTab`/`InventoryTab`) fetches its own data once on mount, `ReportsView` remounts the whole `ReportsContent` subtree (via a `key` bump) when the switcher changes, rather than threading a refetch callback through all four.

## Role split

- **Managers** see the company-wide dashboard that existed before this split, unchanged.
- **Employees** see a personal-only view scoped to their own logs — a way to review their own work, not the whole team's.

`app/api/reports/route.ts` branches on `resolveSessionUser().role`: when `role === "employee"`, the `TaskLog` query gets an extra `performedByUserId: session.userId` filter. Every downstream aggregate (`taskListStats`, `taskStats`, `weeklyProgress`) folds over that filtered log set without touching `performedByUserId` itself, so this one filter personalizes the whole response automatically — no per-field special-casing needed. `TaskList.find({companyId})` and `Task.find({companyId, isActive:true})` stay unscoped by user in both branches — they're the shared catalog (what's expected), not activity (who did it).

One consequence worth knowing: `taskListStats[].totalTasks`/`totalProjectedMins` stay **company-wide catalog counts** even for an employee — a list with 5 tasks still shows `totalTasks: 5` even if this employee personally only logs 2 of them because of shift patterns (Task has no assignee concept — any employee can complete any task, see `models/Task.ts`). The denominator is "the schedule," matching `computeWeeklyProgress`'s existing philosophy, not a new special case. This means an employee's completion % can legitimately reflect a teammate's shift-shared task, not something they personally missed.

Role gates this outright for v1 — a manager always gets company-wide, an employee always gets self-only; there's no "view my own numbers" opt-in for a manager who also works shifts.

## Overview tab

### Manager — the pre-split dashboard, unchanged

`components/reports/ManagerOverview.tsx`. Two windows, both computed server-side by `getDates(days, anchorDate)`:

- **7-day** — a **fixed Sunday–Saturday calendar week** containing `anchorDate` (`lib/week-dates.ts`'s `calendarWeekDates`, the same helper `StreakDots` uses — see [task-lists.md](task-lists.md#streaks--variance)). This can include dates *after* `anchorDate` (later this week) — the client renders those as a distinct pending state rather than pretending they're "no data" days. The frame is always 7 slots wide regardless of what day of the week `anchorDate` is.
- **30-day** — a trailing window of the 30 days ending at `anchorDate`. By construction this never contains a future date, so none of the pending-state logic below ever applies to it.

`anchorDate` is the client's local date (`?localDate=`, computed client-side via `toLocaleDateString("en-CA")`) — never derived from server UTC. The response echoes it back as `today`.

**Denominators exclude days that haven't happened yet**: per-day breakdowns (`daily`) always include every date in the window, including future ones, for a consistent chart width. Aggregate denominators (`tasks[].totalDays`, `tasks[].unloggedCount`) are computed over `elapsedDates` (`dates.filter(d => d <= anchorDate)`) instead.

**Rendering**: `components/reports/TaskListChart.tsx` renders each task list's `daily` array as a bar chart, with a dashed hollow placeholder for future dates and a bolded gold today-marker when `showLabels` (7-day view only). `components/reports/TaskStatRow.tsx` (renamed from the old inline `TaskRow` inside `AnalyticsContent.tsx` — **not** `components/TaskRow.tsx`, the Tasks page's own per-day row) renders, for the 7-day view, a schedule-aware 7-segment day strip + pacing badge via `lib/task-progress.ts`'s `computeWeeklyProgress` (see [task-lists.md](task-lists.md#weekly-schedule--success-threshold)); the 30-day view falls back to a flat completion-rate bar.

### Employee — personal, new

`components/reports/EmployeeOverview.tsx`. Fetches the identical `/api/reports` endpoint (already personalized server-side by the role split above) and renders, top to bottom:

1. **Summary strip** — three at-a-glance stats in a single card:
   - **Current streak** — see "Current streak" below.
   - **This week's completion rate** — a single %, aggregated across every task's own `weeklyProgress.successCount`/`successThreshold` (only meaningful in the 7-day view — hidden in the 30-day view, since a weekly threshold has no clean meaning against a trailing 30-day window).
   - **Tasks logged today** — a count of this person's tasks with a `done` state on `today`.
2. **Charts, scoped to self** — the exact same `TaskListChart`/`TaskStatRow` components the manager view uses, reused as-is, fed the already-personalized data. No employee-specific chart code exists — only the summary strip above is new UI.

### Current streak

No numeric "current streak" existed anywhere in this codebase before this feature — only `StreakDots`' 7-dot weekly visual and `computeWeeklyProgress`'s weekly %. `lib/streak.ts` adds one, computed employee-only (bundled into `/api/reports`'s response as `currentStreak`, `undefined` for a manager):

- Walking backward from `today` (or from **yesterday** if today still has an unresolved scheduled task — an in-progress day shouldn't prematurely break the streak), a day counts toward the streak if **every one of the company's active tasks scheduled on that weekday** has a `done` log from this specific person. (A `rest` state existed here too until it was retired — see CLAUDE.md's "Skip Types"; a pre-existing `TaskLog` with that state no longer protects a streak.)
- A day with zero scheduled tasks is skipped over — it neither extends nor breaks the streak.
- The streak ends at the first fully-in-the-past day with a missed or unlogged scheduled task, or after `maxLookbackDays` (default 365).
- Deliberately checks the **full active task catalog**, not "tasks this person has personally ever logged" — same "denominator is the schedule, not who logged it" philosophy as the role split above. This means an employee's streak can legitimately break because a teammate left a shift-shared task unlogged, not something the employee themselves missed — a known, accepted quirk, not a bug.
- `computeCurrentStreak` (pure, unit-testable) does the walk; `computeCurrentStreakForUser` (DB-fetching wrapper) resolves the "today or yesterday" start date and fetches a bounded window of this person's `TaskLog`s.
- Supported by a new index on `models/TaskLog.ts`: `{ companyId: 1, performedByUserId: 1, date: 1 }` — neither pre-existing index covered `performedByUserId`.

### Task Detail drill-down

Tapping a row in either Overview variant's "Task Breakdown" (`TaskStatRow.tsx`) opens `components/reports/TaskDetailSheet.tsx`, a read-only bottom sheet answering "how well is this specific task actually getting done" over the same 7d/30d window the Overview tab is currently showing — not just done/missed counts, but every other signal already captured on a completion:

- **Checklist item skip rate** — for a *selective* checklist field (`FormFieldDef.type: "checklist"`, `requireAll: false` — see [task-lists.md](task-lists.md)'s form-fields doc), each sub-item's checked rate across every "done" completion in the window, worst (most-skipped) first. This is the direct answer to "which specific step keeps getting left undone" (e.g. a "What did you clean?" checklist where "Mirror" is checked only 3 of 8 times) — a required checklist (`requireAll` absent/true) is excluded, since every item there is either all-checked or the log couldn't have saved at all, so a per-item rate would always read 100%.
- **Out-of-range readings** — for a `number`/`temperature` field with a `min`/`max` set, the fraction of readings outside that bound plus a short list of the actual out-of-range dates/values (e.g. a walk-in freezer trending warm). Deliberately checks **both** field types with a bound set — `lib/form-fields.ts`'s own display helper only flags `temperature` today, but `FormFieldDef.min`/`max` was always meant to apply to `number` too (see its own comment in `models/TaskDefinition.ts`), and an out-of-bounds count/reading is exactly what this report exists to surface.
- **Photo compliance** — fraction of "done" completions that carried a `TaskLog.photoUrl`, shown whenever the task requires a photo or has ever had one attached; `null` (not `0`) when there's no "done" completion in the window to measure against.
- **Manager review outcome** — for a task on a `requiresReview` list only (`null`/omitted otherwise, there is no "0 reviewed" to show): accepted vs. rejected counts plus the manager's own rejection notes, most recent first — sourced from `TaskListReview.taskReviews`, the same per-`(taskId, date)` join `lib/task-log-history.ts`'s `denormalizeTaskLogs` already does for the Logs tab, here folded into counts instead of one row per log.
- **Linked Par Sheet counts** — for a task with a `TaskInventoryLink`/`TaskInventoryGroupLink`, each linked item's logged-count history over the window (reuses `lib/inventory.ts`'s existing `resolveInventoryCountsForTaskLogs` best-effort join, same as the Logs tab).
- **Back-entry rate** — the same "isBackEntry" signal `TaskListStats.backEntryRate` already surfaces at the list level, shown here per-task.

Deliberately **not** a single blended "quality score" — averaging a skipped checklist item, an out-of-range temperature, and a manager rejection onto one number would force an arbitrary weighting nobody has asked for. Every dimension above is surfaced on its own; nothing new is written to support this sheet, it's read-only aggregation over `TaskLog`/`TaskListReview` data every existing write path already captures.

Below all of the above, a **Recent Logs** list shows the individual completions those stats were computed from — not just the averages/rates, the actual rows, most-recent-first, over the same window. Sourced from the exact same `denormalizeTaskLogs` (`lib/task-log-history.ts`) the Logs tab itself calls, so this is byte-identical data, just pre-filtered to one task; the route sorts the raw `TaskLog` query the same way `GET /api/task-logs/history` does before denormalizing. Tapping a row opens `TaskLogDetailSheet.tsx` — the exact same per-log detail view (form answers, photo, review note) the Logs tab's own "View" action opens — reused directly rather than rebuilt, so a log looks identical whether reached from here or from Logs. No pagination: the list is already bounded by the sheet's own 7d/30d/custom window, same as every other section here.

`GET /api/reports/task-detail/[taskId]` computes all of this — same `resolveReportWindow`/`pickActiveLocationId`/employee-self-only-via-`performedByUserId` scoping conventions as `GET /api/reports` itself, so a task's detail always matches whatever window/location the Overview tab it was opened from is showing. `lib/task-quality.ts` holds the aggregation: `computeChecklistFieldStats`/`computeNumericFieldStats` are pure folds over an already-fetched log set, `getReviewOutcomeStat` is the one extra `TaskListReview` query, and `getTaskQualityDetail` orchestrates all of it (including the Par Sheet join) into one response shape.

## Logs tab

A flat, chronological, filterable history — the audit-trail / "verifiable proof" view, most recent first. New: `GET /api/task-logs/history` (`app/api/task-logs/history/route.ts`), rendered by `components/reports/LogsTab.tsx`.

This is a **separate route from `GET /api/task-logs`**, not an extension of it — that existing route only supports a single `date` param and returns the whole company's logs for that one day (built for "what happened today" screens: the FAB, `TasksView`, `TaskListSessionView`, all of which depend on its current simple contract). The new route is a date-**range**, paginated, denormalized query built for history browsing.

**Query params**: `startDate`, `endDate` (`YYYY-MM-DD`, both required — no unbounded "all time" query; 400 if `startDate > endDate`); `userId?` (manager-only); `taskListId?`; `definitionId?` (filters to one `TaskDefinition`'s placements, independent of `taskListId` — intersected with it if both given; see [`reports-compliance-export.md`](reports-compliance-export.md)); `page?` (default 1), `limit?` (default 30, capped at 100).

**Scoping** (`resolveSessionUser()`, never trusted from the client):
- Employee → always forced to `performedByUserId: session.userId`, regardless of any `userId` the client sends.
- Manager + `userId` given → that one teammate's logs.
- Manager + no `userId` → **no** `performedByUserId` filter at all — company-wide, every employee's logs. This is the default, matching the manager Overview's own company-wide default.

`taskListId` filtering resolves to a `taskId` set first (`Task.find({companyId, taskListId}, "_id")`) since `TaskLog` has no `taskListId` of its own — same join-direction pattern `/api/reports` already uses for its per-list start-time attribution.

**Sort**: `{ date: -1, completedAt: -1, startedAt: -1, createdAt: -1 }` — grouping by day first, then falling through completedAt/startedAt/createdAt as tiebreakers, gives "most recent first" including logs with no `completedAt` (missed) without needing a computed sort key.

**Denormalization**: three batch queries regardless of page size — `Task` (joined through `resolveTasks` for name/icon/taskType), `TaskList` (for `taskListName`), `User` (for `performedByName`, skipping any non-ObjectId id such as `SKIP_AUTH`'s dev sentinel).

**Response**:
```ts
{
  logs: Array<{
    _id, date, state, actualMinutes, completedAt, startedAt,
    taskId, taskName, taskIcon, taskType, taskListId, taskListName,
    performedByUserId, performedByName, note, isBackEntry,
  }>;
  page, limit, hasMore, totalCount,
}
```

**Pagination**: simple page/limit with a `hasMore` boolean — no cursor. This is the first paginated route in the codebase; cursor pagination on a sometimes-null `completedAt` field wasn't worth the added complexity at current data scale.

**UI** (`components/reports/LogsTab.tsx`): manager gets a team-member `<select>` (from `GET /api/team`, "All team members" default), a task-list `<select>` (from `GET /api/task-lists`, "All lists" default), and a task `<select>` (from `GET /api/task-definitions`, "All tasks" default — filters to one `TaskDefinition`'s logs across whichever list(s) place it, independent of the task-list filter; see [`reports-compliance-export.md`](reports-compliance-export.md)'s `definitionId` section), plus two date inputs defaulting to a trailing 14-day window; employee gets the same minus the team-member dropdown (their own logs are already the only ones the server ever returns to them). Every row's per-log performer name is shown regardless of role — an employee's own history just always shows their own name, same as it would to a manager browsing that same teammate's history. "Load more" appends the next page; no infinite-scroll observer (no such pattern exists elsewhere in this app either).

Manager-or-above also get an "Export" control next to the filters, downloading the currently-selected range/filters as CSV or PDF — see [`reports-compliance-export.md`](reports-compliance-export.md).

Deferred: exact retention/paging limits for very old date ranges — not scoped for v1.

## Data shape (`GET /api/reports?days=7|30&localDate=YYYY-MM-DD`)

```ts
{
  dates: string[];   // all dates in the window, oldest → newest
  days: number;
  today: string;     // == localDate, echoed back
  taskLists: Array<{ _id, name, totalTasks, daily: DailyStat[], avgCompletionRate, avgActualMins, totalProjectedMins, avgStartMinutesUtc, startTimeSampleSize, backEntryRate, staleBackEntryRate }>;
  tasks: Array<{
    _id, name, icon, taskListId, taskListName, projectedMinutes, daily,
    doneCount, missedCount, unloggedCount, avgActualMins, avgVariance,
    completionRate, engagedDays, totalDays, taskType,
    weeklyProgress?: WeeklyProgress; // only when days === 7 — see lib/task-progress.ts
  }>;
  currentStreak?: number; // employee-only — see "Current streak" above; absent for a manager
}
```

`avgStartMinutesUtc` is a task list's average earliest `startedAt` across days it was logged (personal-only for an employee, once role-scoped), still in UTC minutes-since-midnight — the client (`utcMinsToLocalTime`) converts using the browser's own timezone offset, the same UTC-storage/local-display split used throughout the timer system (see [timer.md](timer.md)).

## Files

- `app/api/reports/route.ts` — all Overview aggregation; `getDates` (7-day fixed week vs. 30-day trailing), `elapsedDates` denominator handling, per-task `weeklyProgress`, the role-scoping filter, and the employee-only `currentStreak` call.
- `app/api/reports/task-detail/[taskId]/route.ts` — the Task Detail drill-down's per-task aggregation, see that section above.
- `lib/task-quality.ts` — the drill-down's checklist/numeric-field/review-outcome aggregation.
- `components/reports/TaskDetailSheet.tsx` — the drill-down's bottom sheet, opened from `TaskStatRow.tsx`.
- `app/api/reports/quality-summary/route.ts` — the Task Quality Summary's company/location-wide aggregation, see that section below.
- `components/reports/TaskQualitySummary.tsx` — the Task Quality Summary's card list, manager-only.
- `components/console/reports/ConsoleTaskQualitySummary.tsx` — the same data, console-shaped (see [`console-reports.md`](console-reports.md)).
- `components/console/reports/ConsoleTaskDetailModal.tsx` — console's counterpart to `TaskDetailSheet.tsx`, a centered modal instead of a bottom sheet.
- `app/api/task-logs/history/route.ts` — the Logs tab's paginated date-range query.
- `app/api/task-logs/export/route.ts` — the same query unpaginated, rendered as a CSV or PDF download; manager-or-above only. See [`reports-compliance-export.md`](reports-compliance-export.md).
- `lib/task-log-history.ts` — `buildTaskLogHistoryFilter`/`denormalizeTaskLogs`, shared by both routes above.
- `lib/task-log-export-format.ts` / `lib/task-log-export-pdf.ts` — CSV/PDF rendering for the export route.
- `lib/streak.ts` — `computeCurrentStreak` (pure) / `computeCurrentStreakForUser` (DB wrapper).
- `lib/week-dates.ts` — `calendarWeekDates`, shared with `StreakDots`'s date range.
- `lib/task-progress.ts` — `computeWeeklyProgress`, shared with `StreakDots` — see [task-lists.md](task-lists.md#weekly-schedule--success-threshold).
- `components/ReportsView.tsx` — thin wrapper adding `Header`, threads `role` down.
- `components/ReportsContent.tsx` — the Overview|Logs segmented control + role dispatch.
- `components/reports/ManagerOverview.tsx` / `EmployeeOverview.tsx` — the two Overview variants.
- `components/reports/LogsTab.tsx` — both Logs variants.
- `components/reports/TaskListChart.tsx`, `TaskStatRow.tsx`, `shared.ts` — shared chart/row/helper code between the two Overview variants.

## Depends on

[`api/task-lists-api.md`](../api/task-lists-api.md) for the `TaskLog` states this all aggregates over, and the `scheduledDays`/`successThreshold` fields on `Task`. [`team-invites.md`](team-invites.md) for the bottom-nav layout this feature doesn't modify, and `GET /api/team` (used by the Logs tab's team-member filter).

## Reports v2 — leaderboard, exceptions, inventory (Stories 1–6)

Six of the seven "Reports v2" stories are built: team leaderboard + outcome
breakdown (Stories 1–2), worst-list/variance-outlier callouts (Stories
3–4), and inventory trend + below-par callout (Stories 5–6). **Story 7
(a monthly-rollup trend window beyond 30 days) is deliberately deferred**
— it needs a genuinely new aggregation path (monthly buckets, not a wider
daily array) and a minimum-account-age gate that isn't yet meaningful to
build against; it gets its own plan later. Multi-location rollup remains
out of scope entirely, per the original addendum — it's a data-model
change (`Company` has no parent-organization concept), not a reports story.

### Task Quality Summary

Manager-only (403 for an employee, same `isManagerOrAbove` gate as the Leaderboard), company/location-wide "what needs attention" rollup across every active task's captured form/photo/review data at once — the cross-task counterpart to the per-task Task Detail drill-down above. `GET /api/reports/quality-summary?days=7|30&localDate=YYYY-MM-DD`, rendered by `components/reports/TaskQualitySummary.tsx` right after `Leaderboard` in `ManagerOverview.tsx` (never shown on `EmployeeOverview.tsx`). Tapping any row opens the same `TaskDetailSheet` the Task Breakdown rows do — this component is deliberately a short, worst-first "what to look at" list (5 rows per section, same "actionable signal, not a sprawling dump" philosophy as `ExceptionCallouts.tsx`'s own top-3 cap), not a full leaderboard; the drill-down sheet is where the rest of a flagged task's history lives.

`lib/task-quality.ts`'s `getTaskQualitySummary` computes four sections in one pass over every active task's logs in the window (one `TaskLog` query for the whole batch, grouped by `taskId` in memory — same "computed once" convention as `lib/task-log-history.ts`'s `denormalizeTaskLogs`), reusing the exact same `computeChecklistFieldStats`/`computeNumericFieldStats` pure folds the per-task drill-down uses, just flattened across every task instead of one:

- **Checklist items skipped most** — every selective checklist item across every task, worst (lowest checked-rate) first.
- **Most out-of-range readings** — every `number`/`temperature` field with a bound set, worst (highest out-of-range-rate) first.
- **Highest manager reject rate** — tasks on a `requiresReview` list, worst reject rate first, plus a per-employee reject-count strip beneath. Sourced from `TaskRejection`, not `TaskListReview.taskReviews` — a `TaskListReview` document only ever holds the LATEST verdict per `(taskListId, date)` (see its own model comment: a re-review after rework fully replaces the prior submission), so a task rejected once and later fixed would read as "accepted" there with no trace. `TaskRejection` is the permanent audit trail instead — every rejection event survives regardless of what happened after — and it's also the only place a performer is recorded (`originalLog.performedByUserId`), which is what makes the per-employee breakdown possible at all. Accepted counts still come from `TaskListReview` (there's no separate "acceptance event" audit trail — an accept has nothing to redo, so there's nothing that needs to survive a re-review).
- **Lowest photo compliance** — tasks that require (or have ever received) a completion photo, worst compliance rate first.

A row only surfaces once it clears a minimum sample size (`MIN_SAMPLE_TO_SURFACE` = 3 captured data points, `MIN_DECIDED_TO_SURFACE` = 2 review decisions for the reject-rate section) — same "one fluke shouldn't headline a report" reasoning as the Leaderboard's own `MIN_ENGAGED_TO_RANK`. Each section is capped at 20 rows server-side (`MAX_ROWS_PER_SECTION`) with the UI showing only the worst 5; nothing here is paginated further.

Same endpoint powers a console-shaped 2×2 card grid on `/console/reports` (`ConsoleTaskQualitySummary.tsx`) — see [`console-reports.md`](console-reports.md)'s Overview tab bullet. A row there (and a Task Breakdown table row) opens `ConsoleTaskDetailModal.tsx`, console's own counterpart to `TaskDetailSheet.tsx` — same data, same `logs` list, rendered as a centered modal instead of a bottom sheet.

### Leaderboard (Stories 1–2)

`GET /api/reports/leaderboard?days=7|30&localDate=YYYY-MM-DD`, manager-only
(403 for an employee). Shares `lib/report-dates.ts`'s `getDates`/
`elapsedDates` with `GET /api/reports` (pulled out of that route into this
shared module specifically so the two windows can never drift apart) —
aggregates only over `elapsedDates`, never a not-yet-happened day.

**Resolved denominator** (the addendum's own flagged open question):
option (b) — a person's completion rate is `doneCount / (doneCount +
missedCount)` over tasks *they themselves* logged (the query itself
filters to `state: { $in: ["done", "missed"] }` — a pre-existing `rest`
log, now retired, was never counted here either, see CLAUDE.md's "Skip
Types"). Below **5 engaged tasks** in
the window, a person moves to an unranked "Not enough data" group instead
of showing a misleadingly perfect (or empty) percentage. Ties in the
ranked list break on raw `doneCount` descending.

The response also carries the Story 2 outcome breakdown per ranked user —
`onTimeCount`/`lateCount` alongside `doneCount`/`missedCount` — computed
per-log rather than a second endpoint, since it's the same log set just
re-bucketed. "Late" uses the identical actual-vs-projected threshold
`avgVariance` already applies in `GET /api/reports`, just per-log instead
of averaged; checkbox/stopwatch tasks (no real time target) never count as
late. `components/reports/Leaderboard.tsx` renders this above "Task List
Performance" in `ManagerOverview.tsx`, row tap expands the breakdown.

### Exception callouts (Stories 3–4)

`components/reports/ExceptionCallouts.tsx`, rendered at the top of
`ManagerOverview.tsx`. Pure client-side sorts over the `ReportsData`
`ManagerOverview.tsx` already has from `GET /api/reports` — no new route.
Worst task lists: `totalTasks > 0 && avgCompletionRate < 0.9`, ascending,
top 3; suppressed entirely when nothing clears that bar. Variance
outliers: `engagedDays >= 3` (a minimum-sample guard against one fluke
slow log headlining the callout) sorted by `|avgVariance|` descending, top
3, labeled by direction ("running long" vs. "suspiciously fast" — the
latter can mean rubber-stamping, not efficiency). Each entry is a
scroll-to-anchor shortcut, not a new destination: the Task List
Performance cards (`ManagerOverview.tsx`) and `TaskStatRow.tsx` rows both
now carry a stable `id` (`tasklist-<id>` / `task-<id>`) that
`document.getElementById(...).scrollIntoView(...)` targets.

### Inventory in Reports (Stories 5–6)

New "Inventory" segmented-control pill in `components/ReportsContent.tsx`,
manager-only (no employee-personal equivalent — inventory counts aren't
attributed to "your" work the way tasks are), rendering
`components/reports/InventoryTab.tsx`.

Story 6 (below-par callout) needed **no new query**: `GET
/api/inventory-item-types` already computes `belowPar`/`lastLoggedAt` per
active item for the existing Inventory tab (`app/api/inventory-item-types/
route.ts`) — `InventoryTab.tsx` just fetches that same endpoint and
filters `belowPar`, linking each entry to the existing `/inventory/
[itemTypeId]` detail page. This is the same comparison flagged as
deferred "push" alerting in [`inventory.md`](inventory.md)'s "Par-level
alerting" — this is its read-only, pull precursor, not the push version.

Story 5 (trend chart) is the one new route: `GET
/api/reports/inventory?days=7|30[&itemTypeId=]`, manager-only, querying
`InventoryLog` directly — kept separate from `GET /api/reports`, same
"different query shape, different consumer" reasoning `GET
/api/task-logs/history` already used to stay separate from `GET
/api/task-logs`. Since `InventoryLog.loggedAt` is a `Date`, not a stored
`YYYY-MM-DD` string like `TaskLog.date`, the window's date strings
(`lib/report-dates.ts`) get converted to local-midnight boundaries rather
than compared directly. `itemTypeId` omitted — `InventoryTab.tsx`'s only
caller, since every item's chart renders at once rather than one at a
time — returns **every active item's trend in one batched response**
(`{ items: [{ itemTypeId, name, unit, parLevel, logs }] }`): one query for
the catalog, one query for every matching log across all of them, grouped
in memory, not an N+1 round trip per item. Passing `itemTypeId` narrows to
that single item's shape instead, kept for any future single-item consumer.

`InventoryTab.tsx`'s browsing structure mirrors
`components/InventoryView.tsx` (the Inventory tab itself) rather than a
single-item picker — same search box, same manager-defined
`GET /api/inventory-groups` collapsible sections with an implicit
"Ungrouped" last, same `ItemRow` visuals (below-par red tint, current/par
fraction, "logged Xh ago" subtitle), fed by the identical `GET
/api/inventory-item-types` response. Every item's trend chart renders
directly under its row, all at once — no per-item tap-to-expand — with one
shared 7d/30d toggle for the whole tab rather than a control per item. The
row itself links to `/inventory/[itemTypeId]` (the log-a-count flow) since
there's nothing left to expand/collapse on it. The chart itself is a
custom-CSS bar chart — same no-library approach as
`components/reports/TaskListChart.tsx` — bar height normalized to that
item's own window max, a below-par bar tinted red.

### Back-dated entry signal

A third exception callout, `components/reports/BackEntrySignal.tsx`,
rendered above `ExceptionCallouts.tsx` at the top of `ManagerOverview.tsx`
— see [`reports-back-entry-signal.md`](reports-back-entry-signal.md) for
the full spec. Flags task lists whose completions are frequently
back-entered (`TaskLog.isBackEntry`) and, worse, entered suspiciously long
after the day they claim to be for (compares the log's server-stamped
`createdAt` against its claimed `date`, no timezone assumption). Adds
`backEntryRate`/`staleBackEntryRate` to each `taskLists[]` entry in the
data shape above — computed inline in the same per-list fold, no new
database read.

### Files

- `lib/report-dates.ts` — `getDates`/`elapsedDates`, shared by `GET
  /api/reports`, the leaderboard route, and the inventory route.
- `lib/trust-signals.ts` — the back-dated entry signal's thresholds/
  helpers, see [`reports-back-entry-signal.md`](reports-back-entry-signal.md).
- `app/api/reports/leaderboard/route.ts`, `components/reports/
  Leaderboard.tsx`.
- `components/reports/ExceptionCallouts.tsx` (no new route).
- `components/reports/BackEntrySignal.tsx` (no new route).
- `app/api/reports/inventory/route.ts`, `components/reports/
  InventoryTab.tsx`.
