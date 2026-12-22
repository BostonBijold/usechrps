> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Reports — Compliance Export (Logs)

**Status: BUILT.**

## Why (the owner's problem)

When a health inspector (or an insurer, or corporate) asks for the last
30–90 days of records, an owner needs one clean file to hand over — not
a screen they scroll through live. This exports exactly what the Logs
tab already shows: the chronological, filterable task-completion history
(`GET /api/task-logs/history`, `reports.md`'s "Logs tab") — same data,
same filters, turned into a downloadable file instead of an on-screen
table.

Two things from the compliance conversation this needs to carry over,
not just an afterthought:

1. **Corrective actions matter more than pass/fail.** An out-of-range
   temperature reading with a documented fix after it is a working food
   safety system; the same reading with nothing after it is a violation
   written down by hand. The export needs to carry the task's captured
   form values (`TaskLog.formData` — e.g. the actual temperature
   reading) and its free-text `note`, not just `done`/`missed`.
2. **Don't hide back-dated entries.** An inspector trained to distrust
   logs that look too clean is better served by an export that shows
   which entries were `isBackEntry` plainly, not one that smooths that
   detail away. This reuses the exact flag
   [`reports-back-entry-signal.md`](reports-back-entry-signal.md)
   already introduced — no new concept, just carried into the export.

## What this is not

- **Not an inventory export.** Deliberately scoped to task/checklist
  logs only, matching Boston's framing that inventory isn't the
  priority here.
- **Not a new query.** Reuses `GET /api/task-logs/history`'s exact
  filters, scoping, and denormalization (`app/api/task-logs/history/route.ts`)
  — date range, `userId`, `taskListId`, the same manager-vs-employee
  scoping rules already documented in `reports.md`'s "Logs tab" section.
  This spec only adds an unpaginated, file-formatted response mode on
  top of data that route already knows how to produce.
- **Not multi-location.** Same single-active-location scoping as
  everything else in Reports — an owner exporting several stores at once
  in one file isn't part of this pass. See Open Questions.
- **Not scheduled or automatic.** On-demand, one click, one download —
  no recurring/auto-emailed export.
- **Not a new "corrective action" data model.** `TaskLog.note` (already
  free text, already optional) is what surfaces in the export as the
  corrective-action documentation, if a manager or employee wrote one.
  This spec doesn't add a required field or an out-of-range alert that
  forces one — see Open Questions.

## Data model / API changes

New route: **`GET /api/task-logs/export?format=csv|pdf&startDate&endDate&userId?&taskListId?&definitionId?`**
(`app/api/task-logs/export/route.ts`) — manager-or-above only (`403` for
an employee; compliance exports are a manager/owner action in v1, see
Open Questions). Same required `startDate`/`endDate` (`YYYY-MM-DD`,
`400` if `startDate > endDate`) and same `userId`/`taskListId`/
`definitionId` handling as `GET /api/task-logs/history`.
`lib/task-log-history.ts`'s `buildTaskLogHistoryFilter`/
`denormalizeTaskLogs` were pulled out of the history route into a shared
module both routes now call — this route runs the exact same
filter/scoping/denormalization, just with **no `page`/`limit`** (an
export is the whole range in one file, not paginated) and no
`TaskLog.countDocuments` call (nothing needs a `hasMore` boolean here).

**`definitionId` — filtering by task, independent of task list.**
`taskListId` alone couldn't answer "just give me every fridge-temp
reading" without a manager also having to know (and separately export)
every list that check happens to live in. `definitionId` filters to
every `Task` PLACEMENT of one `TaskDefinition` — the reusable catalog
check itself (e.g. "Walk-in Fridge Temp") — resolved to a `taskId` set
exactly like `taskListId` already was, then intersected with the
`taskListId` set if both are given. This is deliberately a
`TaskDefinition` id, not a `taskType` enum value (`form`/`standard`/…)
— see `models/TaskDefinition.ts`. Because this location's seeded shift
lists give each shift's temp check its own separate `TaskDefinition`
("Walk-in Fridge Temp" for Opening vs. "Walk-in Fridge Temp (Close)" for
Closing vs. "Line Temp Check" for Mid-Shift, etc. — see CLAUDE.md's
"Default Seed Data"), this filter picks ONE specific check, not "every
temperature-shaped task company-wide" — pulling "all temp logs" today
means one export per check. See Open Questions.

**New guard this route needs that the paginated one didn't**: a max
range, since "the whole range" is now unbounded work per request instead
of one page at a time — **366 days** (`MAX_EXPORT_RANGE_DAYS` in
`lib/task-log-export-format.ts`), `400` if exceeded. Not validated
against real data volume yet; open to tightening or loosening.

**Response**: `format=csv` → `Content-Type: text/csv`, `format=pdf` →
`Content-Type: application/pdf`, both with
`Content-Disposition: attachment; filename=...` (e.g.
`{locationName}-logs-{startDate}-{endDate}.{csv|pdf}`) — a direct
download, not a JSON body.

### CSV shape

One row per log (`lib/task-log-export-format.ts`'s `buildLogsCsv`),
columns: `Date, Task List, Task, State, Performed By, Started At,
Completed At, Actual Minutes, Projected Minutes, Back-Entry, Note, Form
Data, Review`. `Started At`/`Completed At` render via `toLocaleString("en-US",
...)` in the server's own local time zone (Vercel runs UTC) — not the
company's `Company.timezone` or the exporting manager's browser offset;
see Open Questions. `Form Data` is `formData` flattened into one compact
`Label: value; Label: value` string per row (field labels resolved from
the task's own `formFields`, a checklist field expands to `Item: Yes/No`
pairs) — not one dynamic column per field, since different tasks have
different `formFields` and dynamic columns would make the CSV's shape
inconsistent row to row. `Back-Entry` is a plain `Yes`/`No`. `Review`
(`formatReviewDecision`) is the same one-compact-column convention as
`Form Data` — empty for a log never reviewed (never on a
`requiresReview` list, or reviewed-but-not-yet-decided), otherwise
`Accepted by <name>` or `Rejected by <name>: <note>` — sourced from
`TaskLogHistoryEntry.reviewDecision`/`reviewNote`/`reviewedByName`
(`lib/task-log-history.ts`'s `denormalizeTaskLogs`), which the export
route already fetched for its JSON consumers but this export previously
left out entirely. Fields
containing a comma/quote/newline are quoted and escaped
(`csvEscape`).

No new dependency needed — this is string-building over data the
existing history query already returns.

### PDF shape

Same rows, rendered as a formatted document (`lib/task-log-export-pdf.ts`'s
`buildLogsPdf`) rather than raw text:

- **Header block**: company name, location name, the date range, which
  filters were applied (team member / task list / task, if any, via
  `filterLabel`), and "Generated `<timestamp>` by `<exporting manager's
  name>`" — that provenance line matters for a compliance package on
  its own.
- **Body**: the same rows as the CSV, grouped by date (a bold date
  header each time `entry.date` changes — logs already arrive sorted
  most-recent-first, so no re-sort needed), with a footnote legend:
  `* = entered after the fact (back-dated)`, printed once at the end
  only if at least one row is back-entered, plus a `*` prefix directly
  on every back-entered row's own line. A reviewed log gets its
  `formatReviewDecision` line printed in `done`-green (accepted) or
  `burgundy`-red (rejected) — the same distinction
  `TaskLogDetailSheet.tsx`'s own review line makes on mobile, and the
  only spot color in an otherwise near-monochrome PDF body.
- **Pagination**: pdfkit's default text-flow behavior — a new page is
  added automatically once content reaches the bottom margin. No manual
  page-break logic was needed.

**PDF library**: `pdfkit` (pure JS, no native/binary dependency, no
headless-Chrome/Puppeteer needed) — chosen over `@react-pdf/renderer`
for the simpler streaming-to-Buffer API this route needs; nothing here
depends on rendering actual React components. Uses only pdfkit's
built-in standard fonts (Helvetica/Helvetica-Bold/Helvetica-Oblique), no
embedded font files to ship.

## UI

**Filters**: the Logs tab has three narrowing selects above the log
list/table — team member (manager-or-above only), task list, and now
**Task** (`selectedDefinitionId`, labeled "All tasks" when unset) —
populated from `GET /api/task-definitions` (the location's own catalog,
`scope=own` default, open to any signed-in company user, same
accessibility as the team-member/task-list options). Picking a task
here is independent of the Task List select — see the `definitionId`
section above — so a manager can go straight to "Walk-in Fridge Temp"
without first knowing (or separately picking) which list it lives in.

**Entry point**: an "Export" button on the Logs tab — `LogsTab.tsx`
(mobile, manager-or-above gated via `isManagerOrAbove(role)`) and
`ConsoleLogsTab.tsx` (console, ungated — every console viewer is
already manager-or-above) — placed next to the tab's existing filters.
No new filter UI on the export panel itself: it exports whatever date
range / team member / task list / task is currently selected in the
tab above, so "what you're looking at is what you export" needs no
extra explanation.

Clicking it opens a small dropdown panel with one new control — a
format choice, **PDF selected by default**, CSV selectable — then a
single "Download" action. This opens
`/api/task-logs/export?...` in a new tab (`window.open(..., "_blank")`)
rather than navigating the current tab away, so a `400`/`403` error
response renders in a throwaway tab instead of losing the Logs tab's
in-progress filter state; a success response's `Content-Disposition`
header still triggers the browser's native download either way.

## Open questions / deferred

- **Timestamps aren't company/browser-timezone-aware.** `Started
  At`/`Completed At` (CSV) and the per-row detail line (PDF) render via
  `toLocaleString("en-US", ...)` with no explicit `timeZone`, so they
  print in the server process's own zone (UTC on Vercel) — not
  `Company.timezone` and not the exporting manager's own browser
  offset, unlike the rest of Reports' `localDate` echo-back convention.
  Worth fixing before this is relied on for an actual inspection, but
  the `Date` column itself (`entry.date`, always `YYYY-MM-DD`) is
  unaffected.
- **Multi-location batch export** — an owner on the console rollup
  exporting several stores' logs into one file at once isn't built.
  Single active location only, matching every other Reports surface.
- **Max range (366 days)** — a starting guard, not validated against
  real data volume or actual compliance-window needs.
- **Employee-level export** — v1 is manager-or-above only, even though
  an employee's own Logs view is already scoped to just their own
  history. Letting an employee export their own record is a plausible
  small follow-up, not built here.
- **No out-of-range detection or required corrective-action field.**
  `FormFieldDef` already has optional `min`/`max` on numeric fields
  (`task-lists-api.md`) — technically enough to detect an out-of-range
  temperature reading someday — but nothing today flags it or requires
  a `note` when it happens. Building that (an alert plus a forced
  corrective-action note) is a distinct, larger feature, not part of
  this export.
- **Scheduled/recurring export** (e.g. an auto-emailed monthly
  compliance packet) — explicitly out of scope; on-demand only in v1.
- **No "all temperature checks" category filter.** `definitionId`
  narrows to one specific catalog check at a time; since this app's
  seeded shift lists give each shift's temp check its own separate
  `TaskDefinition` (see the `definitionId` section above), there's no
  single filter value that means "every temp-shaped task, whichever
  list it's in." A cross-task category concept (e.g. grouping by
  `FormFieldDef.type === "temperature"`, or a manager-defined tag) would
  need a new data model, not just a new filter — not built here. Today,
  getting every temp reading across shifts means exporting once per
  check (Opening's, Closing's, Mid-Shift's, etc.) rather than one combined file.
- **Single-select, not multi-select.** The new Task filter picks one
  `TaskDefinition` at a time, matching the existing single-select
  Team Member/Task List pattern — no "select several tasks, export
  them together" yet.

## Depends on

[`api/task-lists-api.md`](../api/task-lists-api.md) — `TaskLog`'s
`formData`, `note`, and `isBackEntry` fields this export surfaces
directly. [`reports.md`](reports.md) — `GET /api/task-logs/history`'s
exact query, scoping, and denormalization this export route mirrors
unpaginated, and `LogsTab.tsx`'s existing filter UI this reuses rather
than duplicates.
[`reports-back-entry-signal.md`](reports-back-entry-signal.md) —
the `isBackEntry` flag and "don't hide it" framing this export carries
forward into the legend/column.

## Files

- `app/api/task-logs/export/route.ts` — the export route: auth/role
  gate, `format`/date-range/max-range validation, filename, and
  dispatch to the CSV/PDF builders below.
- `lib/task-log-history.ts` — `buildTaskLogHistoryFilter`/
  `denormalizeTaskLogs`, pulled out of `app/api/task-logs/history/route.ts`
  so both routes share one filter/scoping/denormalization path; also
  the source of `TaskLogHistoryEntry`'s `projectedMinutes`/`formData`/
  `formFields`, which the paginated history route computes but doesn't
  surface in its own JSON response.
- `lib/task-log-export-format.ts` — `buildLogsCsv`, `formatFormData`
  (shared with the PDF builder), `formatLocalTimestamp`, `csvEscape`,
  `MAX_EXPORT_RANGE_DAYS`/`daysBetweenInclusive`.
- `lib/task-log-export-pdf.ts` — `buildLogsPdf` (pdfkit).
- `components/reports/LogsTab.tsx` / `components/console/reports/ConsoleLogsTab.tsx` —
  the "Export" button + format-choice panel, plus the "Task" filter
  select (options from `GET /api/task-definitions`).
