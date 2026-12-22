> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Par Sheet Linking — Edit Surface Parity & Reorder

**Status: BUILT.**

Third file in this set, alongside
[`task-field-par-sheet-link.md`](task-field-par-sheet-link.md) (base spec)
and [`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md)
(three-way Add Field split, Save-gate fix, stepper). Those two covered
*creating* a task. This covers the two gaps found walking through Manage
Tasks with an already-built task list: **reordering** where the par sheet
link sits in the edit surface, and giving **editing** an existing task the
same Add Field capability creation now has.

## 1. Reorder: Fields → Par Sheet links → Estimated Time / Scheduled Days

Built as specified, in all four edit surfaces: mobile's `SortableRow`
(`TaskListEditView.tsx`), `ManageTaskDetailSheet.tsx`'s `coreEdit` block
(via `CoreFieldsEditor.tsx`, Task Catalog), and console's
`SortableTaskRow` (`TaskListDetailPane.tsx`) and `CatalogRow`
(`TaskCatalogPane.tsx`) — each now reads Name → Icon → Fields → Par Sheet
links → Est. min → (Scheduled Days / Success Threshold, where that section
exists) → Save changes, matching the order the create flow's Add Field
step already uses.

This required actually moving `Est. min` too, not just the par sheet
panel — previously `Est. min` sat paired with `Name` in one row, ABOVE
Fields; now it's its own standalone block, positioned after the par sheet
links and before Scheduled Days. `Name` is now its own full-width field
(Icon/Name relative order is otherwise unchanged from before this pass —
this reorder is scoped to Estimated Time and the par sheet link's
position, not a full re-litigation of field order).

## 2. Editing an existing task gets the same three-way Add Field capability

**Decided (the open question this file's own spec draft raised): retired,
not kept as a sibling.** `task-panels/LinkedInventoryPanel.tsx` —
previously the only EDIT-time linking UI, individual-item-only — is no
longer used by any of the four edit surfaces. It's replaced by a new
`task-panels/ParSheetLinksPanel.tsx`, which renders both "Link Par Sheet
Group" and "Link Individual Par Sheet Item" sections together, in the one
spot the reorder above establishes. This is the same visual language the
Add Field step's creation-time editors use (`ParSheetGroupLinksEditor.tsx`/
`ParSheetItemLinksEditor.tsx`), just wired to write immediately instead of
holding local draft state — the task already exists at edit time, so
there's no "same create request" to batch into.

`LinkedInventoryPanel.tsx` itself is **not deleted** — it still backs
`CreatedTaskPanels.tsx`'s phase-2 view (the screen shown right after a
brand-new custom task is first saved). That's a deliberately separate,
still-open question (see `par-sheet-linking-refinements.md`'s own
"Deferred" item: whether phase-2 also gains group-linking) — NOT resolved
by this file. Only the four EDIT-an-already-saved-task surfaces were in
scope here.

**New pieces**:
- **`lib/client/use-inventory-group-links.ts`** — `useInventoryGroupLinks`,
  a sibling to the existing `use-inventory-links.ts`'s `useInventoryLinks`,
  same shape (`links`/`busyId`/`error`/`addLink`/`toggleRequired`/
  `removeLink`), backed by the definitionId-keyed group-link routes
  `task-field-par-sheet-link.md` built for exactly this ("Built for API
  completeness/future editing... nothing in the UI calls the PATCH/DELETE
  routes yet") and left unused until now.
- **`components/task-panels/ParSheetLinksPanel.tsx`** — the unified panel,
  taking both a group-links prop set and an item-links prop set (mirroring
  `LinkedInventoryPanel.tsx`'s own props shape, doubled). `onAddGroup`/
  `onAddItem` just open the caller's own picker, same convention
  `LinkedInventoryPanel.tsx`'s `onAdd` always used —
  `PickParSheetGroupSheet.tsx` (already built for creation-time linking)
  and `LinkInventoryItemSheet.tsx` are reused as-is for the picker itself,
  no new picker components needed.
- **`CoreFieldsEditor.tsx`** gained an optional `children` slot, rendered
  between `TaskFieldsEditor` and the (now relocated) Est. min field — this
  is where `ManageTaskDetailSheet.tsx` passes its `ParSheetLinksPanel`
  through, since `CoreFieldsEditor` owns that whole Name/Icon/Fields/
  Est.min/Save block as one self-contained unit.
- **`ManageTaskDetailSheet.tsx`** gained a `groupLinks` prop (mirroring
  the existing `inventoryLinks` prop), always populated alongside it for
  a Company Task Catalog row (`ManageTasksView.tsx`) — a Standalone Tasks
  row still gets neither, unchanged, since it never had `coreEdit` either.

Data-model/API-wise, nothing new was needed beyond what
`task-field-par-sheet-link.md` and its refinements already added — the
existing definitionId-keyed routes
(`/api/task-definitions/[id]/inventory-group-links[/[groupId]]`,
`/api/task-definitions/[id]/inventory-links[/[itemTypeId]]`) already
supported add/remove on a saved definition; this was purely about
exposing both through one consistent UI at edit time.

## 3. Save-button fix (found while doing #1, not originally scoped)

Every edit surface's "Save changes" button was gated
`disabled={saving || editFields.length === 0}` — a rule that predates
`par-sheet-linking-refinements.md`'s §2, back when a task could never
legitimately have zero `formFields`. Now that creation allows a
field-less, par-sheet-link-only task, that old gate would have made such
a task permanently un-resavable from any edit surface (stuck disabled
forever, even to fix its name or icon) — a regression this pass's own
earlier work opened up. Fixed in the same four places as the reorder:
the gate is now just `disabled={saving}`. Par sheet links themselves
were never part of this button's payload either way (they always save
immediately via their own API calls), so this doesn't change what the
button actually submits — just when it's clickable.

## Open questions / deferred

- **Does the phase-2 `CreatedTaskPanels.tsx` view also switch from
  `LinkedInventoryPanel.tsx` to the new `ParSheetLinksPanel.tsx`?** Not
  decided, not built — still `par-sheet-linking-refinements.md`'s own
  open question, untouched here. If it's ever resolved yes, that swap
  would need its own `useInventoryGroupLinks` wiring in
  `AddTaskSheet.tsx`/`TaskCatalogPane.tsx`'s post-create views.
- **Console's reorder** — assumed identical to mobile's, and built that
  way (`TaskListDetailPane.tsx`/`TaskCatalogPane.tsx` both restructured
  the same as `TaskListEditView.tsx`/`ManageTaskDetailSheet.tsx`); no
  console-specific placement difference was found or needed.

## Depends on

[`task-field-par-sheet-link.md`](task-field-par-sheet-link.md) and
[`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md) —
the Add Field menu and its three groupings this brings to the edit
surface, and the definitionId-keyed group-link routes this is the first
UI to actually call.
[`unified-task-create-edit.md`](unified-task-create-edit.md) — the
create/edit field-parity table and the four components (`SortableRow`,
`ManageTaskDetailSheet.tsx`, `SortableTaskRow`, `CatalogRow`) this
reorders.
[`inventory.md`](inventory.md) — `LinkInventoryItemSheet.tsx`, the
existing individual-item mechanism folded into the new unified panel
alongside group-linking.
[`par-sheet-link-display-parity.md`](par-sheet-link-display-parity.md) —
the sibling gap on the output side: once a linked task is completed, its
counts now show up wherever a completed task's answers already render.
Unrelated to this file's own scope (input-side editing) beyond sharing the
same linked-item resolution.
