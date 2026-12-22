**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Add Task — Store/Company/Custom source menu

**Status: BUILT.** UI-only restructuring of `components/AddTaskSheet.tsx` — no
new API route, no data-model change, no change to any of its existing props
(`onAdd`/`onAddExisting`/`onAddClone`/`onClose`/`allowNfcScan`). Every source
this sheet has ever offered (this location's own saved catalog, other
locations'/the company's catalog as clone-only example data, the
`TaskTemplate` library, and the from-scratch custom-task builder) is still
here — only the entry sequence changed.

## Why

Before this change, `AddTaskSheet` opened straight onto one long scrollable
list mixing every source at once: a "Create custom task" CTA at the top,
then "Your Saved Tasks" (this location's own catalog), then "From Other
Locations" (clone-only example data), then the `TaskTemplate` catalog
grouped by category. A manager who wanted, say, a system template had to
scroll past their own saved tasks and any other-location tasks first. There
was also no way to tell at a glance how many saved tasks a location even
had without opening the sheet and scrolling.

## What's built

`AddTaskSheet` now opens on a three-option landing menu (`view === "menu"`,
the new default) instead of the old combined list:

- **Store Tasks** — this location's own saved `TaskDefinition` catalog
  (previously "Your Saved Tasks"). The menu row's own subtitle shows a live
  count ("N saved tasks at this location") so a manager can tell before
  tapping in whether there's anything to browse. Selecting it opens a
  dedicated `view === "store"` screen: a search box (placeholder "Search
  your saved tasks...") over a flat list of this location's tasks not
  already placed in the current list. Picking one calls `onAddExisting` —
  same behavior as before, referencing the existing definition rather than
  creating a new one, so every list it's placed in shares its name/icon/
  fields/NFC binding.
- **Company Tasks** — everything that isn't this location's own catalog:
  other locations' (or the whole company's) saved tasks as read-only
  example data to clone (previously the "From Other Locations" section),
  plus the `TaskTemplate` library grouped by category (previously the
  bottom of the old combined list). Selecting it opens `view === "company"`
  — a search box (placeholder "Search company tasks...") over both groups
  stacked in the same order as before (From Other Locations first, then
  templates by category). Picking an other-location task calls `onAddClone`
  (clones a brand-new, same-location definition — see
  [task-lists.md](task-lists.md)'s "Company Task Catalog"); picking a
  template calls `onAdd` with the template's id/fields, same as before.
- **Custom Task** — the from-scratch builder (previously the "+ Create
  custom task" CTA pinned above the combined list, now its own full menu
  row with a distinct olive-tinted treatment to set it apart from the two
  browse options). Selecting it opens the existing `view === "create"` form
  unchanged — icon/name/fields/estimated-minutes/schedule/threshold, saving
  via `handleSaveCustom` into the existing phase-2 `CreatedTaskPanels` flow
  (see [unified-task-create-edit.md](unified-task-create-edit.md)) exactly
  as before this change.

A "Back" button (top-left, replacing the header title) returns from
`"store"`/`"company"`/`"create"` to the menu via `goToMenu()`, which also
clears the search box so a stale query from one source doesn't carry into
another. The `"created"` phase-2 view is unaffected — it's reached only from
`"create"`'s own save action, not from the menu.

## What didn't change

- Every prop and callback contract (`onAdd`, `onAddExisting`, `onAddClone`,
  `allowNfcScan`) — identical to before, so no caller (`TasksView.tsx`,
  `ManageTasksView.tsx`, `TaskListEditView.tsx`, console's
  `TaskListDetailPane.tsx`) needed any change.
- Every underlying API call and data shape (`GET /api/task-templates`,
  `GET /api/task-definitions`, `GET /api/task-definitions?scope=company`,
  `POST /api/tasks`, `POST /api/task-definitions`) — unchanged; see
  [task-lists-api.md](../api/task-lists-api.md) and
  [task-templates-api.md](../api/task-templates-api.md).
- The custom-task builder's own fields, validation, and phase-2 hand-off —
  unchanged; see [unified-task-create-edit.md](unified-task-create-edit.md).
- Reachability — still only from a Task List's own edit screen
  (`TaskListEditView.tsx`), the "+ Add Task List" → immediately-populate-it
  chain, or an anytime section's "+ Add"/"+ Add your first task" link — see
  [task-lists.md](task-lists.md) and [anytime-tasks.md](anytime-tasks.md).
  Not reachable from the Task Catalog tab — see
  [manage-tasks-tabs.md](manage-tasks-tabs.md).
- Console reuses the exact same component unmodified, menu included — see
  [console-task-management.md](console-task-management.md).

## Files touched

- `components/AddTaskSheet.tsx` — `view` state gained `"menu"` (new
  default) and split `"browse"` into `"store"`/`"company"`; added the
  landing-menu markup, the `goToMenu()` helper, and the header's
  view-specific titles ("Store Tasks"/"Company Tasks").
- `components/TaskListEditView.tsx` — one code comment updated to name the
  new "Store Tasks" view instead of the old "Your Saved Tasks" section.

## Depends on

[`task-lists.md`](task-lists.md) — the Company Task Catalog / location
scoping this sheet's two browse sources read from.
[`unified-task-create-edit.md`](unified-task-create-edit.md) — the
custom-task phase-2 flow this sheet's "Custom Task" path still hands off to.
