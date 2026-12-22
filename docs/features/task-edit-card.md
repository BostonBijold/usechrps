**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Task Edit Card

**Status: BUILT (mobile).** A single `components/TaskEditCard.tsx` component
that both creates a brand-new Task List placement and edits an existing
one, replacing two previously-separate surfaces:

- `TaskListEditView.tsx`'s `SortableRow`, which used to expand an inline
  edit form directly inside the sortable list (pushing every row below it
  down the page) when a manager tapped its chevron.
- `AddTaskSheet.tsx`'s own hand-rolled "Create custom task" form plus its
  post-save `CreatedTaskPanels.tsx` phase-2 view (see
  `docs/features/unified-task-create-edit.md`), which only ever handled
  creation, never editing.

Both are now the same modal card — the foundation every task/task-list
editing surface builds on going forward. Console (`components/console/
TaskListDetailPane.tsx`'s own `SortableTaskRow`, `TaskCatalogPane.tsx`'s
catalog-only create flow) is **not** part of this pass and keeps its
existing desktop-shaped inline-edit/`CreatedTaskPanels` patterns — see
"What's not built" below. `console/TaskListDetailPane.tsx` does render
`AddTaskSheet` directly for its own "+ Add task" button, though, so its
Custom Task option already goes through this same card.

## Why

A manager editing a task's fields used to see the rest of the task list
shift down the page around the row they were editing, and there was no way
to tell "editing" and "just placed, still finishing setup" apart — they
were two different components with two different field sets (the create
form was missing NFC/Instructions/Require Photo/Linked Par Sheet entirely
until `docs/features/unified-task-create-edit.md`, and even after that fix
they were still two separate implementations that had to be kept in sync
by hand). One card, reused for both, means there is exactly one place that
defines what "editing a task" looks like.

## What's built

`TaskEditCard` takes a `task: EditTask | null` prop (the shared type now
lives in `lib/client/task-edit-types.ts`, not `TaskListEditView.tsx`, so
both files can import it without one component importing from another) —
`null` starts the card in create mode, a real value starts it in edit mode.
Every other prop stays the same regardless of mode:

- **Core fields** — Name, Icon, `TaskFieldsEditor`, Est. minutes, Days
  expected, Success threshold. Always editable; the Save button reads
  "Save & Add to Task List" pre-creation and "Save changes" once the
  placement exists.
- **Par Sheet Group/Item links** — drafted locally (`ParSheetGroupLinksEditor`/
  `ParSheetItemLinksEditor`, sent in the same create request) before a
  `definitionId` exists, then swapped for the live, self-saving
  `ParSheetLinksPanel` once it does — the exact same split
  `AddTaskSheet.tsx`'s create form vs. `SortableRow`'s edit form always
  had, just living in one component now instead of two.
- **NFC binding, Instructions, Require Photo, Require Presence to
  Review** — the four definitionId-scoped panels from
  `docs/features/unified-task-edit-surface.md`, unchanged, gated on
  `isManager` and rendered only once a definitionId exists.
- **Remove from list** — a confirm-then-delete text button, present
  whenever a placement exists (an existing task being edited, or one just
  created in this same card session).

### The create → edit transition, in place

Pre-creation, `task` is `null` and the card only shows core fields plus the
draft Par Sheet editors. Tapping Save:

1. `POST /api/task-templates` (unchanged — same two-step "save to the
   catalog, then place it" request `AddTaskSheet.tsx`'s
   `handleSaveCustom` always made).
2. Calls the caller's `onCreate` (the same function every screen already
   had as `handleAdd`/`onAdd` — its return type widened from the old,
   narrower `CreatedTaskInfo` to the full `EditTask`, since this card needs
   the placement's own `_id`/`order`/`taskType` to keep going, not just the
   definitionId-scoped subset `CreatedTaskInfo` carried).
3. On success, `setTask(created)` — the SAME open card re-renders with
   `task` now non-null, revealing the definitionId-scoped panels below
   without closing or navigating anywhere. No separate "created"/phase-2
   view exists anymore.

React hooks that need a `definitionId` (`useTaskDefinitionPanel`,
`useInventoryLinks`, `useInventoryGroupLinks`) are called unconditionally
every render (a React rules-of-hooks requirement) with `task?.definitionId
?? ""` and an `active`/gating flag derived from `!!task` — nothing fetches
or renders interactively until `task` is real, and since none of these
hooks fetch anything in a mount-only effect keyed before that point, the
very next render after creation picks up the real id cleanly.

### Call sites

- `TaskListEditView.tsx` — `SortableRow` lost its inline form entirely
  (now just drag handle / icon / name / field count / Edit (pencil) /
  Remove (X)); tapping Edit sets `editingId`, and one `TaskEditCard` is
  rendered outside the sortable list, keyed to whichever task that is.
- `AddTaskSheet.tsx` — its "Custom Task" menu option, instead of switching
  to an in-sheet `view === "create"` form, now returns a standalone
  `<TaskEditCard task={null} .../>` early (own backdrop/sheet, not nested
  inside AddTaskSheet's own) whenever `view === "create"`. Closing it (its
  own X) closes the whole `AddTaskSheet` too, same as the old phase-2
  "Done" button did. This required two new required props on
  `AddTaskSheet`, `onSaveTask`/`onRemoveTask`, threaded straight into the
  card so a manager can keep editing (or undo) the task they just created
  without leaving the sheet — every existing caller of `AddTaskSheet`
  (`TasksView.tsx`, `ManageTasksView.tsx`, `console/TaskListDetailPane.tsx`)
  was updated to pass them, reusing an existing `handleSaveTask`/
  `handleRemove` pair where one already existed, or a small new
  PATCH/DELETE pair mirroring `TaskListEditView.tsx`'s own where one
  didn't (`TasksView.tsx`, `ManageTasksView.tsx`).

## What's not built

- **Console's own inline edit** — `console/TaskListDetailPane.tsx`'s
  `SortableTaskRow` still expands its own inline edit form (a
  near-duplicate of mobile's old `SortableRow`), and `TaskCatalogPane.tsx`'s
  "New catalog task" flow still uses `CreatedTaskPanels.tsx`'s phase-2 view
  directly. Console is desktop-shaped generally (two-pane layout, no bottom
  sheets), so folding it into the same mobile-styled card isn't a drop-in
  — left as a deliberate follow-up, not a gap discovered late.
- **`ManageTaskDetailSheet.tsx`** (mobile's Task Catalog / Standalone Tasks
  detail sheet) was already its own card-style bottom sheet before this
  pass (not an inline expand), so it wasn't in scope here — it still uses
  `CoreFieldsEditor.tsx` for its own core-fields block, a different
  component from `TaskEditCard.tsx` with a narrower field set (no Days
  expected/Success threshold, since a catalog entry has no placement to
  schedule).
