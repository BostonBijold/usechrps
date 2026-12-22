> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Task Catalog — Filter (Status + Location)

**Status: BUILT — console and mobile.**

Builds on the Task Catalog surfaces — mobile's **Task Catalog** tab on
`/tasks/manage` (see [`manage-tasks-tabs.md`](manage-tasks-tabs.md)) and the
console's Task Catalog pane (see
[`console-task-management.md`](console-task-management.md)'s "Task Catalog
pane"). Both previously had a name search as the only narrowing tool.

## Why

An owner (or manager) couldn't answer "what's actually in use?" without
opening a row's detail sheet, even though `GET /api/task-definitions`
already returns `placements[]`. And because the catalog is location-owned
(see [`locations.md`](locations.md), [`task-lists.md`](task-lists.md)), an
owner could see exactly one location's catalog at a time, only by changing
the session location switcher.

## Behavior

A **filter icon left of the search box** (`SlidersHorizontal`, 44px) opens a
filter sheet (mobile bottom sheet) / popover (console) with two groups. Each
pick applies immediately; "Reset" returns both to default, "Done" closes.
Filters compose with each other and with the name search (search narrows
*within* whatever the filters leave). On mobile the button renders on the
Task Catalog tab only — Task Lists' search is unchanged.

### Status — single-select, default All

| Option | Rule |
|---|---|
| All | no status filtering |
| Active | `placements.length > 0` — placed in at least one task list |
| Unused | `placements.length === 0` — catalog-only |

"Active" means *placed*, not *scheduled* — it ignores `scheduledDays` and
time windows (see Deferred).

### Location — single-select, default the owner's active location

One option per active `Location`, plus **All locations**. **Owner only, and
only at a company with 2+ active locations** (the same condition as the
header/console switcher). For everyone else the group doesn't render and the
sheet shows Status only.

### Indicators

- The icon shows a dot when any filter differs from its default.
- A filter-emptied list names the cause: "No unused tasks at Downtown".
- With Location = All locations, each row's meta line gains the location
  name ("Downtown · Used in Opening, Closing"). A row placed in 3+ lists
  collapses to "Used in N lists".
- The console shows "Showing `<location>`" under the search row while a
  specific location is selected.

## Location filter vs. the session switcher — independent

The Location filter is **local component state**, not a write to
`User.activeLocationId`. Picking "All locations" never calls `PATCH
/api/session/active-location` and never changes Tasks/Reports/Par Sheet.
Reasons: the switcher's `null` already means different things per page, and
CLAUDE.md rules out persisted UI state. Filter state resets on a fresh load.
The console's own `LocationSwitcher` still controls the Task Lists pane and
the session location; the catalog pane's filter can differ from it.

## API — `GET /api/task-definitions?scope=all-locations`

Additive third mode next to `scope=own` (default) and `scope=company`.

- **Owner only** (`isOwner`), `403` otherwise.
- Every **active** location's active definitions, each with the same fields
  as `scope=own` plus `locationId` and `locationName`.
- Unlike `scope=company` (read-only *cloning examples*: nulls `nfcTagUid` /
  `instructionSteps`, omits `placements`), this mode is a live *view*: it
  returns `placements` and keeps `nfcTagUid`/`instructionSteps`.
  `AddTaskSheet`'s "From Other Locations" still uses `scope=company`.
- Implemented with shared helpers in the route (`loadPlacementsByDefinitionId`
  — one Task query + one TaskList query grouped in memory — and
  `serializeOwnDefinition`), so `scope=own`'s output is unchanged.
- Filtering is **client-side**; no `status`/`locationId` query params.
  The client fetches this mode lazily, only on the first non-default
  Location selection (`lib/client/use-task-catalog-filter.ts`), so managers
  and single-store owners never pay for it.
- No schema changes.

## Cross-location rows are read-only

Rows from any location other than the session's active one open a
**view-only** detail — name, icon, fields, minutes, "Used in," NFC linked or
not, instruction steps — with one action: **"Switch to `<location>` to
manage"** (`PATCH /api/session/active-location`, then a page reload; the row
is then an ordinary own-location row).

Why: every mutating route (`PATCH`/`DELETE /api/task-definitions/[id]`, the
`nfc-tag` bind/unbind routes, `POST /api/tasks`) resolves its location from
the session (`pickActiveLocationId`), not the target document. Making
cross-location rows editable would mean threading `locationId` through five
route families — its own spec. Mobile: `ReadOnlyCatalogTaskSheet`; console:
the row expands to the same `ReadOnlyTaskDetails` content.

## Implementation map

- `lib/task-catalog-filter.ts` — pure helpers (status/location filtering,
  `usedInLabel`, `emptyFilterMessage`); no DB/Next imports.
- `lib/client/use-task-catalog-filter.ts` — shared hook (state, lazy
  all-locations fetch, row assembly) + `switchActiveLocation`. Own-location
  rows always come from the live own-definitions state (edits/deletes show
  immediately); only other locations' rows come from the all-locations
  payload.
- `components/TaskCatalogFilterSheet.tsx` — the shared sheet/popover and
  `CatalogFilterButton`.
- `components/ReadOnlyCatalogTask.tsx` — view-only detail + sheet wrapper.
- `components/ManageTasksView.tsx`, `components/console/TaskCatalogPane.tsx`
  — integration (the pane gained an `activeLocationId` prop from
  `TaskManagementView`).

## What doesn't change

`scope=own`/`scope=company` behavior; `AddTaskSheet`'s Store/Company/Custom
menu; the delete-block rule (409 while placed); NFC binding; own-location
detail sheets; the header switcher. **Scan to Find** still matches only the
active location's loaded definitions (a tag physically belongs to one store)
— never widened to the all-locations set.

## Deferred

- **Schedule-aware "Active"** (would need per-placement schedule data).
- Filtering by NFC-linked / has-instructions / requires-photo.
- Sorting (name, placement count, location).
- Persisting filter state.
- Cross-location editing.
- Console inline controls instead of icon + popover.

## Depends on

[`manage-tasks-tabs.md`](manage-tasks-tabs.md),
[`console-task-management.md`](console-task-management.md),
[`task-lists-api.md`](../api/task-lists-api.md),
[`locations.md`](locations.md), [`header-location-switcher.md`](header-location-switcher.md).
