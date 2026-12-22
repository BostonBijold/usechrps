> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Par Sheet Linking — Refinements

**Status: BUILT.**

Four refinements to [`task-field-par-sheet-link.md`](task-field-par-sheet-link.md),
decided after using the first pass of that spec. §1–3 shipped together in
one PR; §4 is a later follow-up (removing `entryMode`, deferred at the
time §3 was written — see §3's own note). Kept as a separate file rather
than folded back in, so Claude Code can see both the original shape and
what changed about it.

## 1. Split the Add Field menu into three groupings, not one

The Add Field step now reads as three separate labeled sections stacked in
order, instead of one flat button row with a single "Par Sheet Group"
option bolted on:

1. **Fields** — `TaskFieldsEditor.tsx`'s existing Number / Temperature /
   Yes-No / Checklist set, unchanged (it already carried this label
   internally).
2. **Link Par Sheet Group** — `ParSheetGroupLinksEditor.tsx`, from
   `task-field-par-sheet-link.md`. Picks an `InventoryGroup`; every item
   currently in it becomes a count row, live.
3. **Link Individual Par Sheet Item** — new
   `components/ParSheetItemLinksEditor.tsx`. Picks one `InventoryItemType`
   directly, reusing the exact same picker
   (`components/LinkInventoryItemSheet.tsx`) the phase-2 "Linked
   Inventory" panel already uses — this exposes that same existing
   mechanism (`TaskInventoryLink`, already built per `inventory.md`'s
   "Task ↔ Inventory Linking") as an Add Field option too, rather than
   only being reachable after the task is already saved.

`LinkInventoryItemSheet.tsx`'s `onPick` callback was widened to also hand
back the picked item's `name`/`unit` as a second argument (every
pre-existing caller ignores the extra argument — TypeScript allows a
narrower callback to satisfy a wider prop type) so
`ParSheetItemLinksEditor.tsx` can render a chip immediately from local
state, with no server round-trip needed before the task exists.

Same reasoning as the group case: picking a single item doesn't need the
task to exist yet either, only the company's item-type list (already
fetchable the way the Inventory tab and the phase-2 picker both already
fetch it) — so this is also captured in local create-form state and sent
in the same create request, no phase-2 detour for this field type
specifically.

`POST /api/tasks` (the from-scratch branch) and `POST
/api/task-definitions` gained a second optional body field alongside
`parSheetGroupLinks`: `parSheetItemLinks: Array<{ itemTypeId, required }>`,
written as `TaskInventoryLink` rows (via the pre-existing
`addOrUpdateInventoryLink`) in the same handler, right after the
definition insert succeeds. Failures on an individual entry (a
since-removed or cross-location `itemTypeId`) are skipped, same
best-effort-per-entry handling as the group links.

The phase-2 "Linked Inventory" panel and its picker (`LinkedInventoryPanel.tsx`,
`lib/client/use-inventory-links.ts`) are unchanged and stay available for
adding/removing individual item links on an already-saved task — this just
adds the same capability at creation time too. Rendered in both surfaces
with an Add Field step: `AddTaskSheet.tsx`'s Custom Task path and console's
`TaskCatalogPane.tsx`'s `NewCatalogTaskForm`, right after
`ParSheetGroupLinksEditor`.

## 2. A par sheet link counts as a field for Save purposes

Built as specified. Previously, creating a task required at least one
entry in `formFields` before Save unlocked — linking a par sheet group or
item didn't satisfy that, so a manager had to add a throwaway field just
to unlock Save even when the whole point of the task was the par sheet
link itself.

**Fix, built**: the Save-enablement check (`AddTaskSheet.tsx`'s
`canSaveCustom`, console `TaskCatalogPane.tsx`'s `canCreate`) now reads
`formFields.length + groupLinks.length + itemLinks.length > 0` — any one
of a custom field, a group link, or an individual item link is enough to
unlock Save on its own; none is required in combination with another.
`TaskFieldsEditor.tsx`'s own internal "Add at least one field" hint text
is untouched (it describes that component's own section, not a
task-level requirement).

## 3. Stepper (−  count  +) replaces the numeric text box for every par count entry

Built globally: a new shared `components/CountStepper.tsx` (minus button,
current count, plus button) now backs every par sheet count entry point —
`TaskFormScreen.tsx`'s linked-item rows (both directly-linked and
group-expanded items, since both render from the same merged link list)
and `InventoryItemDetailView.tsx`'s "Log new count" card. Tapping the
count itself switches to direct text entry (a `type="number"` input,
auto-selected on focus) for a manager or employee who wants to jump
straight to a specific count rather than tapping repeatedly, then reverts
to stepper display on blur or Enter.

This codebase already had a stepper — `InventoryItemDetailView.tsx`'s
`item.entryMode === "stepper"` branch, a per-item manager toggle
(`InventoryItemType.entryMode: "text" | "stepper"`) — but with no
tap-to-edit escape hatch, and gated behind that toggle rather than global.
`CountStepper.tsx` is a new, shared extraction with tap-to-edit added, now
rendered unconditionally (`entryMode` is no longer read to decide
rendering in this file). `TaskFormScreen.tsx` never had an `entryMode`
concept at all — its linked-item rows just always used a plain number
input before this pass.

**`entryMode` removed (follow-up to this pass, now done)**: the model
field, its API read/write (`GET/PATCH /api/inventory-item-types`), and its
Manage UI toggle (`ManageInventoryDetailSheet.tsx`'s "Log Entry UI"
Text/Number vs. +/- Buttons control) are gone entirely — deleted, not just
made inert. There is no more direct-text-entry mode; the stepper is the
only way to enter a par count. See "4. Current count and log-a-count
merge into one widget" below for the UI change this shipped alongside.

**Floor at 0, decided and built**: the stepper clamps to 0 by construction
(`Math.max(0, display + delta)`) rather than disabling the minus button at
0 — same behavior the pre-existing `InventoryItemDetailView.tsx` stepper
already had, kept consistent.

**Step size and hold-to-accelerate, NOT decided, NOT built**: every
tap is a flat ±1, single increment, regardless of how long a par count
run is — the simplest behavior, not a confirmed final design. See "Open
questions" below.

## 4. Current count and log-a-count merge into one widget

`InventoryItemDetailView.tsx` used to show two separate pieces: a
read-only "Current count" card (`current/par unit`, below-par red tint,
"Logged X ago by Y") above a "Log new count" `CountStepper`. They're now
one card: a single `[-] value/par [+]` row — the value shown IS the draft
Save will write, pre-filled from the last logged count — with the "Logged
X ago" line and the below-par warning still rendered under it. No more
separate label, no separate read-only number.

The below-par red tint now reacts to the LIVE stepper value rather than
only the last saved count — nudging + or − updates the tint immediately,
since the merged widget only has one number to look at. It's gated on
`logs !== null` (the fetch having resolved) so the field's pre-init `""`
(read as 0) never flashes a false "below par" before the real count loads.

`CountStepper.tsx` grew three new optional props to support this without
touching its other caller (`TaskFormScreen.tsx`'s linked-item rows, which
pass none of them): `parLevel` (renders `/parLevel` next to the count,
same as `unit`), `size: "md" | "lg"` (`"lg"` is a borderless, bigger-button
hero rendering — the surrounding card supplies the border/background now
that there's no separate current-count card to hold it), and
`tone: "default" | "warning"` (tints the number burgundy when below par).

## Open questions / deferred

- **Step size** — always ±1 (built, as the default), or does it vary
  (e.g. a case-counted item steps by a different amount than an
  each-counted one)? Not decided.
- **Hold-to-accelerate** — does holding + or − speed up for large counts,
  or is every tap a single increment regardless of how long a par count
  run is (built, as the default)? Not decided.
- **Merge rule for an item reachable both directly and via a group link**
  (already decided/built in `task-field-par-sheet-link.md` — OR the
  `required` flags, one row, not duplicated) — unaffected by this file's
  changes.
- **Editing either link type post-creation, once the task is already
  saved and reopened from Manage Tasks** — **resolved** by
  [`par-sheet-link-edit-surface-parity.md`](par-sheet-link-edit-surface-parity.md)
  (same PR set): every edit surface now has a unified panel for both.
  **Still open**: does the phase-2 "Linked Inventory" panel (the screen
  shown immediately after a brand-new task is first saved,
  `CreatedTaskPanels.tsx`) also gain a group-link option, or stay
  individual-item-only? That file deliberately left this one question
  untouched — see its own "Open questions" for why.

## Depends on

[`task-field-par-sheet-link.md`](task-field-par-sheet-link.md) — the base
spec this refines; §1 and §2 here only make sense read against it.
[`inventory.md`](inventory.md) — `TaskInventoryLink`,
`LinkInventoryItemSheet.tsx`, the existing individual-item-link mechanism
§1 exposes earlier in the flow rather than replacing.
§1 exposes earlier in the flow rather than replacing, and
`InventoryItemType.entryMode` — the pre-existing toggle §3 supersedes for
rendering purposes without removing it.
[`par-sheet-link-edit-surface-parity.md`](par-sheet-link-edit-surface-parity.md) —
brings this same three-way Add Field capability to the EDIT surface too;
read together, same PR set.
