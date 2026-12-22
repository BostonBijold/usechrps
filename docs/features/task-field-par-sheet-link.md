> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Task Field — Par Sheet Group Link

**Status: BUILT** (creation-time linking; see "Deferred" below for what's
still not built). Refined further in four more files (same PR set) —
read all five together:
[`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md)
splits the Add Field step into three labeled groupings (adding "Link
Individual Par Sheet Item" as a sibling to this doc's group link, at
creation time too), makes either link type alone enough to unlock Save,
and replaces every par sheet numeric count input with a stepper.
[`par-sheet-link-edit-surface-parity.md`](par-sheet-link-edit-surface-parity.md)
brings that same three-way linking capability — group AND individual
item — to EDITING an already-saved task too (previously creation-only for
the group link, and edit-time item-linking lived in a separate,
differently-shaped panel), retiring `LinkedInventoryPanel.tsx` at every
edit surface in favor of one unified panel, and reorders the edit form so
Fields → Par Sheet links → Est. min read as one contiguous block, matching
the create flow.
[`par-sheet-link-display-parity.md`](par-sheet-link-display-parity.md)
covers the output side: once a task with linked par sheet items is
completed, its counts now show up everywhere a completed task's answers
already render (Tasks page, session Receipt, Manager Review).
[`par-sheet-link-nfc-required-items.md`](par-sheet-link-nfc-required-items.md)
makes a linked item's own `nfcRequiredToLog` gate actually interactive
inside the task form — previously an inert "Requires NFC scan" placeholder
— with its own scan-to-unlock/confirm flow that writes a real
`InventoryLog` row immediately, independent of the task's own completion.

## Why (the owner's problem)

Building a stock-check task today means typing every item by hand into a
`checklist` field — e.g. a "Stock" task with a manually-typed sub-item for
every item on the walk-in par sheet. That list already exists as an
`InventoryGroup` (a Par Sheet group, e.g. "Freezer," "Dry Storage") in
Inventory — retyping it into a task is duplicate data entry, and it drifts
the moment someone adds or removes a par sheet item without also going back
to edit the task.

This adds a way to point a task field at a Par Sheet **group** instead of
typing items by hand: every item currently in that group becomes its own
line on the task, and checking one off records a real count — not just a
checkbox.

## What this is not

- **Not a new checklist variant.** The existing `checklist` field type
  (manually-typed to-do sub-items, see [`task-lists.md`](task-lists.md))
  is unchanged and stays available side by side with this.
- **Not a replacement for individual item linking.** Individually linking
  one or two specific items to a task (e.g. "Clean Bathroom" → Toilet
  Paper, Soap) is a different use case — a handful of specific items, not
  "every item in this par sheet group" — and its data model/picker
  (`TaskInventoryLink`/`LinkInventoryItemSheet.tsx`, see
  [`inventory.md`](inventory.md)'s "Task ↔ Inventory Linking") stay
  exactly as built. This adds a *group-level* sibling to it.
  (`par-sheet-linking-refinements.md`'s §1 later exposes that same
  individual-item mechanism as a creation-time Add Field option too,
  alongside this group link — still not a replacement, just an earlier
  entry point into the same existing thing. The one UI piece that DID
  change: `task-panels/LinkedInventoryPanel.tsx`, the component that used
  to render individual-item linking at edit time, was retired at every
  edit surface by [`par-sheet-link-edit-surface-parity.md`](par-sheet-link-edit-surface-parity.md)
  in favor of a unified panel showing both link types — the underlying
  mechanism it called didn't change, only which component renders it.)
- **Not a snapshot.** A linked group is never copied into the task at
  creation time — see "Live, not a snapshot" below.

## Live, not a snapshot

Built as specified: the linked group stays **live** — if a manager adds or
removes an item from "Freezer" in Inventory tomorrow, every task linked to
"Freezer" reflects that automatically, with no re-edit. This rules out
copying the group's current members into the task at creation time; the
link has to store the *group*, and its member items get resolved fresh
every time the task's links are read — the same "never store a derived
value, compute it at read time" convention `belowPar` already uses (see
`inventory.md`'s "Par-level alerting"). `lib/inventory.ts`'s
`getInventoryLinksForTaskDefinition` — the single function both the
item-level and group-level GET routes, and `TaskFormScreen.tsx` (via the
placement-keyed route), already read through — now transparently expands
every `TaskInventoryGroupLink` into that group's current active
`InventoryItemType` members on every call, merged with any direct
`TaskInventoryLink` rows. Nothing about a group's membership is copied
anywhere.

**Merge rule, decided and built**: when the same item is reachable two
ways — directly linked *and* a member of a linked group, possibly with
conflicting `required` flags — the two flags are OR'd together (required
if either side says required) and the item appears once, not twice.

**Archived/deleted group behavior, decided and built**: a link to a
since-archived (or cross-location) group silently resolves to zero
members — same "don't show what's gone" convention a stale item-level
link already follows — rather than surfacing any visible "this field is
now empty" signal to the manager.

## Checking off an item records a real count

Built as specified: checking off a par-sheet-linked item inside the task
isn't a plain checkbox — it's the same numeric count entry the existing
"Linked Inventory" employee-side form already does, and it writes a real
`InventoryLog` row for that item. This is the same mechanism
`inventory.md`'s "Employee side — the task form" already describes end to
end (numeric input per linked item, required/optional gating,
`writeInventoryLogsForTaskCompletion` on save, NFC-verification passthrough
when a linked item's tag matches the task's own tag) — a group link just
changes *how the set of linked items is assembled*, not what happens once
they're linked. `writeInventoryLogsForTaskCompletion` now validates a
submitted count entry against this same merged (direct + group-expanded)
set, not just direct links, so a group-linked item's count is accepted
exactly like a directly-linked one's.

## Where it lives: the Add Field step, not a post-creation panel

Built as specified: this lives on the **first** screen — the same "Add
Field" step where a manager already picks Number / Temperature / Yes-No /
Checklist — not the phase-2 "Linked Inventory" panel that only appears
after the task is saved once (see [`unified-task-create-edit.md`](unified-task-create-edit.md)'s
two-phase create flow).

This is a genuine simplification, not just a UI move: the reason
individual-item linking was deferred to phase 2 is that its picker
(`LinkInventoryItemSheet.tsx`) needs a `TaskDefinition` id to call
`POST /api/task-definitions/[id]/inventory-links` against — there's
nothing to link *to* until the task exists. A group link has no such
dependency — picking "Freezer" doesn't need the task to exist yet, only
the company's list of `InventoryGroup`s (already fetchable the same way
the Inventory tab's own grouping UI fetches it). So the group selection
can be held in local create-form state and sent in the *same* create
request as the core fields, with no two-phase dance needed for this field
type specifically.

- **Built as its own section, not a 5th field-type button.** A group link
  isn't structurally a `FormFieldDef` — no `key`/`label`/numeric-`type`
  semantics the way Number/Temperature/Yes-No/Checklist all are — so it
  doesn't belong inside `TaskFieldsEditor.tsx`'s per-row type toggle.
  Instead, a new sibling component, `components/ParSheetGroupLinksEditor.tsx`,
  renders directly below `TaskFieldsEditor` in the same Add Field step: a
  "Link Par Sheet Group" label, any already-added groups as chips (name +
  item count at time of picking, informational only + a Required/Optional
  toggle + an X to remove), and a dashed "+ Add Par Sheet Group" button
  matching `TaskFieldsEditor`'s own "+ Add field" button styling. Tapping
  it opens `components/PickParSheetGroupSheet.tsx`, a picker over the
  location's active `InventoryGroup`s (same modal pattern as
  `LinkInventoryItemSheet.tsx`), fetched from `GET /api/inventory-groups`
  (which now also returns each group's `itemCount` for the chip/picker
  display). As of `par-sheet-linking-refinements.md`'s §1, a third
  section — `components/ParSheetItemLinksEditor.tsx`, "Link Individual Par
  Sheet Item" — renders directly below this one, so the Add Field step now
  reads as three labeled groupings (Fields / Link Par Sheet Group / Link
  Individual Par Sheet Item) rather than this group link being the only
  thing bolted onto the fields list.
- Rendered in both creation surfaces that have an Add Field step:
  `AddTaskSheet.tsx`'s Custom Task path and console's
  `TaskCatalogPane.tsx`'s `NewCatalogTaskForm`.
- More than one group can be added to the same task (e.g. a "Weekly Stock"
  task linking both "Freezer" and "Dry Storage") — no cap, same as
  checklist items today.
- On Save/Create, the request that creates the `TaskDefinition` also
  carries the selected group(s) as `parSheetGroupLinks`; the server writes
  their link rows in the same handler, right after the definition insert
  succeeds — no separate phase-2 step required to finish setting this
  field up (unlike NFC/Instructions/Require Photo/individual Linked
  Inventory, which still need the definition to exist first and stay in
  phase 2, unchanged). Failures on an individual group entry (a
  since-removed or cross-location `groupId`) are skipped rather than
  failing the whole task create.

## Data model / API changes

- **`models/TaskInventoryGroupLink.ts`** — `{ companyId,
  taskDefinitionId, groupId, required: boolean, createdByUserId }`, one row
  per `(taskDefinitionId, groupId)` pair (unique index) — the same shape
  and reasoning as `TaskInventoryLink`, just keyed by group instead of
  item. Lives at the `TaskDefinition` level, same as the item-level link
  (shared across every list placement, same as NFC binding).
- **`lib/inventory.ts`** gained `getGroupLinksForTaskDefinition`,
  `addOrUpdateGroupLink`, `removeGroupLink` (mirroring the item-level
  functions, returning each group's current active member `itemCount`
  too). `getInventoryLinksForTaskDefinition` — the function
  `TaskFormScreen.tsx` and both GET routes already read through — was
  extended in place to also expand every group link into that group's
  *current* active `InventoryItemType` members and merge them with any
  directly-linked items into one list (OR-merged `required`, deduped by
  itemTypeId); nothing about a group's membership is ever copied or
  cached. `writeInventoryLogsForTaskCompletion` was changed to build its
  "is this itemTypeId actually linked" check from this same merged
  function instead of querying `TaskInventoryLink` directly, so it
  automatically honors group-linked items too.
- **`POST /api/tasks`** (the from-scratch/`name`+`icon` branch only — not
  the `definitionId` reuse or `cloneFromDefinitionId` clone branches) and
  **`POST /api/task-definitions`** accept a new optional body field,
  `parSheetGroupLinks: Array<{ groupId, required }>` — written as
  `TaskInventoryGroupLink` rows immediately after the definition is
  created, in the same handler.
- **New definitionId-keyed route pair**, mirroring the existing item-level
  one: `GET/POST /api/task-definitions/[id]/inventory-group-links` and
  `PATCH/DELETE /api/task-definitions/[id]/inventory-group-links/[groupId]`.
  Built for API completeness/future editing, but nothing in the UI calls
  the PATCH/DELETE routes yet — see "Deferred" below.
- **Employee side — no rendering change beyond the widget itself.**
  `TaskFormScreen.tsx` already renders "one count input per linked item,
  positioned after the task's own fields" (`inventory.md`) — that list is
  just assembled from the merged (direct + group-expanded) set described
  above instead of only direct links. Save/NFC-verification/required-gating
  logic is unchanged. (The input itself became a stepper as of
  `par-sheet-linking-refinements.md`'s §3, applying to every linked item
  regardless of source — a separate, later change from this doc's own
  group-linking work.)

## Deferred (not built in this pass)

- ~~No post-creation editing UI for a GROUP link.~~ **Resolved** by
  [`par-sheet-link-edit-surface-parity.md`](par-sheet-link-edit-surface-parity.md)
  (same PR set): every edit surface (mobile `SortableRow`/
  `ManageTaskDetailSheet.tsx`, console `SortableTaskRow`/`CatalogRow`) now
  has a "Link Par Sheet Group" section via the new
  `components/task-panels/ParSheetLinksPanel.tsx`, calling the
  definitionId-keyed routes below — the ones this doc built "for API
  completeness/future editing" turned out to be exactly what that later
  pass needed.
- **Employee-facing form stays a flat list**, not grouped/sub-headered by
  source Par Sheet group, even when a task pulls from more than one group
  — unchanged from before this feature, since `TaskFormScreen.tsx` itself
  wasn't touched.
- **`TaskTemplate`s do not carry `parSheetGroupLinks`** — picking a
  template still reproduces only `formFields`, same as before. Matches how
  item-level `TaskInventoryLink`s were never template-portable either;
  revisit together if ever addressed.

## Depends on

[`inventory.md`](inventory.md) — `InventoryGroup`, `InventoryItemType`,
`TaskInventoryLink`, and the full employee-side count-entry/verification
mechanism this reuses without change.
[`unified-task-create-edit.md`](unified-task-create-edit.md) — the
two-phase create flow this partially sidesteps for the group-link case
specifically (captured in the initial create request instead of a phase-2
panel).
[`task-lists.md`](task-lists.md) — the existing Add Field options (Number/
Temperature/Yes-No/Checklist) this sits alongside.
[`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md) —
three refinements decided after using this doc's first pass (the Add
Field step's 3-way split, Save-enablement, and the global count stepper);
read together, same PR.
[`par-sheet-link-edit-surface-parity.md`](par-sheet-link-edit-surface-parity.md) —
brings creation-time group/item linking to the EDIT surface too, resolving
this doc's own "no post-creation editing UI" gap; read together, same PR.
[`par-sheet-link-display-parity.md`](par-sheet-link-display-parity.md) —
the output-side sibling: shows a completed task's resolved counts wherever
its other answers already render; read together, same PR set.
[`par-sheet-link-nfc-required-items.md`](par-sheet-link-nfc-required-items.md) —
makes an `nfcRequiredToLog` linked item's row interactive instead of an
inert placeholder; read together, same PR set.
