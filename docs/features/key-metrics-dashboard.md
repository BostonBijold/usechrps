> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Key Metrics / Compliance Dashboard

**STATUS: BUILT** — `TaskDefinition.isKeyMetric`, the picker screen
(`/reports/key-metrics`, `components/KeyMetricsPickerView.tsx`), and the
dashboard widget (Reports' "Today" tab, `components/reports/TodayTab.tsx`,
backed by `GET /api/reports/key-metrics`) all exist. Everything below is
written in the present tense describing what shipped; anywhere the
as-built behavior differs from what was originally specced is called out
inline.

## Purpose

Fridge/freezer/line temperature checks (and similar compliance-relevant
tasks) already exist as `form`-type `TaskDefinition`s with `min`/`max`
thresholds on their numeric fields — but there's no way for an owner or
manager to see, at a glance, whether today's readings across their
location(s) are in range. This feature lets management flag specific
existing checks as "key metrics" and surfaces their latest values on a
refreshing dashboard widget, without requiring anyone to dig into Reports →
Logs.

**Deliberately not a new kind of task or a new logging flow.** Every value
this widget shows already exists as a `TaskLog.formData` entry against an
existing `TaskDefinition` — this is a read-surface + a flagging mechanism,
not a new data-capture path.

## Decided (confirmed with Boston)

- **Visibility**: both roles see it. Owner gets the cross-location view
  (all locations, like `RollupTable`); manager gets their own location only.
- **Freshness**: client-side auto-refresh on an interval while the dashboard
  is open — not true push (no websockets/SSE), not just refresh-on-load.
- **Selection UX**: a dedicated picker screen (not an inline toggle on the
  existing task detail sheet) where management selects which catalog items
  count as key metrics.

## Data model

One new field on `models/TaskDefinition.ts`, same layer as `requiresPhoto`/
`instructionSteps`/`formFields` — cascades to every list placement
automatically since it lives on the definition, not the placement:

```ts
isKeyMetric: boolean  // default false
```

No new collection. Compliance thresholds are **not** duplicated onto this
new field — they're read directly from the existing `formFields[].min`/`max`
on the same `TaskDefinition`, so there is exactly one place a manager edits
"what's an acceptable fridge temp."

## Picker screen

`app/(app)/reports/key-metrics/page.tsx` (manager-or-above, redirects
to `/reports` otherwise) + `components/KeyMetricsPickerView.tsx`,
following `components/console/JobTagsPanel.tsx`'s pattern (list of
existing catalog items + a control per row) rather than
`InventoryGroup`'s CRUD pattern — this feature only flags existing
entries, it never creates new ones.

- **Manager**: lists their location's `TaskDefinition`s (name, icon, and
  current min/max range if the check has a numeric field) fetched from
  `GET /api/task-definitions` (its `scope=own` default), with a toggle
  switch per row (same on/off pill control as
  `RequiresPhotoTogglePanel.tsx`, not a bare checkbox).
  `PATCH /api/task-definitions/[id]` grows `isKeyMetric?: boolean` —
  a trivial addition to the existing route, sanitized the same way
  `requiresPhoto` is.
- **Owner**: same screen and component, reusing `Header.tsx`'s existing
  location switcher (the same one `ReportsView.tsx`/`TasksView.tsx`
  already render) rather than a bespoke picker built for this
  screen — switching locations there PATCHes the owner's persisted
  `activeLocationId` and remounts this view against the newly-selected
  location's own catalog, since `TaskDefinition` is location-owned and
  there is no cross-location "flag this everywhere" shortcut. Two
  stores' "Walk-in Fridge Temp" are two separate `TaskDefinition` rows
  even with identical names, so an owner still flags each location's
  catalog independently, one location at a time.
- **Nav placement**: **resolved** — no console nav item, no Task
  Management tab/section. Reached only via a "Manage Key Metrics" link
  on Reports' Today tab itself.

## Dashboard widget

**New route**: `GET /api/reports/key-metrics`

- Owner (no `locationId` given, or none selected): every location's flagged
  items.
- Owner with a location selected via the existing location-switcher, or
  manager (always forced via `pickActiveLocationId`, same as every other
  reports route): that one location's flagged items only.

Response shape:

```ts
{
  metrics: Array<{
    taskDefinitionId, name, icon,
    locationId, locationName,          // present on the owner cross-location view
    latestValue: number | string | boolean | null,
    unit, min, max,                    // from the existing formFields entry, when numeric
    loggedAt: string | null,           // ISO timestamp of the most recent TaskLog
    status: "ok" | "out_of_range" | "stale" | "not_logged",
  }>;
}
```

`status` is computed server-side:
- `not_logged` — no `TaskLog` yet for this `TaskDefinition` today.
- `out_of_range` — numeric `latestValue` falls outside `min`/`max`.
- `stale` — `loggedAt` older than the staleness threshold (see open
  questions).
- `ok` — otherwise.

Latest value per `TaskDefinition` is a single most-recent-`TaskLog` lookup —
same "most recent row wins, nothing pre-computed" convention
`getLatestInventoryLogs` already uses for Inventory's current-count display.

**UI**: `components/reports/TodayTab.tsx` — a stacked card list (not a
grid/table), name, location (owner cross-location view only), current
reading, and a status tint reusing the existing burgundy-for-problems
convention (`bg-burgundy/10 border-burgundy/40`, same as `InventoryTab`'s
below-par rows). Tapping a card calls back up to `ReportsContent.tsx`,
which switches to the Logs tab with that card's `taskDefinitionId`
pre-filled into `LogsTab`'s Task filter (`initialDefinitionId` prop) —
same deep-link intent as originally specced, implemented as an in-tab
switch rather than a route navigation since Logs is a sibling tab, not a
separate page.

**Placement**: **resolved, neither of the two options below** — the
widget lives on Reports' own new "Today" tab
(`components/reports/TodayTab.tsx`), for BOTH owner and manager, not on
`/console` at all. This sidesteps the manager placement question
entirely (a manager already lands in Reports today) and means the owner
currently has no second copy of this widget on the Rollup Dashboard —
see `reports-tiering.md`'s equivalent note.

## Refresh mechanism

Client-side `setInterval` re-fetching `GET /api/reports/key-metrics` every
N minutes, paired with a `visibilitychange` listener so a backgrounded tab
stops polling. No new infrastructure — matches the app's existing
polling-not-push posture elsewhere (offline sync, notifications).

## Open questions — resolved as built (and what's still open)

- **Manager placement**: **resolved** — neither option. The widget lives
  on Reports' new "Today" tab (`ReportsContent.tsx`, see
  `reports-tiering.md`) instead of `/console` at all, sidestepping the
  `/console/page.tsx` redirect question entirely: a manager already
  lands in Reports today, so this needed no new redirect-logic branch.
  **Still open**: the owner's `/console` Rollup Dashboard has no copy of
  this widget — an owner sees it only via the same Reports Today tab
  (which does show every location's flagged items when no location
  override is set), not as a second surface on `/console`.
- **Refresh interval**: **resolved** — 5 minutes (`REFRESH_MS` in
  `TodayTab.tsx`), the value floated in discussion.
- **Staleness threshold**: **resolved for v1, not fully** — a flat
  `STALE_HOURS = 4` constant in `app/api/reports/key-metrics/route.ts`,
  applied uniformly to every key metric regardless of check type. The
  "differs by check type, configurable per metric" idea from the
  original open question is **not** built — moving this to a
  per-`TaskDefinition` field is a compatible, additive follow-up
  whenever it's actually needed.
- **Non-numeric key metrics**: **not resolved / not built.** A
  checklist/boolean-type `TaskDefinition` CAN be flagged `isKeyMetric`
  from the picker screen (nothing blocks it), but the dashboard route
  only ever reads a `number`/`temperature` form field for `latestValue`
  — a boolean/checklist metric's card always shows `latestValue: null`
  with no done-today/not-done-today distinction. Worth fixing before
  recommending non-temperature checks as key metrics in practice.
- **Picker screen's nav placement**: **resolved, third option** — its
  own screen (`/reports/key-metrics`), reached via a "Manage Key
  Metrics" link on the Today tab itself (manager-or-above only), not a
  console nav item and not folded into Task Management.

## Depends on

[`admin-console.md`](admin-console.md) — `RollupTable`, `ConsoleSidebar`,
the owner/manager layout gate this extends. [`task-lists.md`](task-lists.md) /
[`task-lists-api.md`](../api/task-lists-api.md) — `TaskDefinition.formFields`
(`min`/`max`), the field this reuses rather than duplicating.
[`reports.md`](reports.md) — `pickActiveLocationId` scoping pattern,
`GET /api/task-logs/history` as the deep-link target from a widget card.
[`console-task-management.md`](console-task-management.md) — precedent for
a manager-or-above console page; candidate home for the picker screen.
