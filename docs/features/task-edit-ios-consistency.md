> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Task Edit Surfaces — iOS Design Consistency Pass

**Status: BUILT — mobile only** (console inherits the restyled panel internals
only; its own row/pane chrome is unchanged, see "Deferred").

A visual/UX consistency pass over the mobile surfaces that share the
task-editing panels: `ManageTaskDetailSheet.tsx` (Task Catalog detail) and
`TaskEditCard.tsx` (the one create-and-edit card used by
`TaskListEditView.tsx` and `AddTaskSheet.tsx`'s Custom Task path). No data
model, API, or behavior changes. Builds on
[`unified-task-edit-surface.md`](unified-task-edit-surface.md),
[`unified-task-create-edit.md`](unified-task-create-edit.md), and
[`task-edit-card.md`](task-edit-card.md), which unified the *fields* across
these surfaces — this unifies how they *look and feel*.

## Why

The shells were iOS-native in character, but bodies mixed four button
treatments (outlined pill, dashed box, solid-blue segmented, mono-caps text
link), used IBM Plex Mono uppercase for form labels, and drew the save state as
a button-shaped "Saved" pill beside the close X — a passive status that
looked tappable. Rarely used options carried the same weight as Name.

## Brand decision

Playfair Display stays for sheet/screen titles; the blue accent, `done` green
(completion only), and palette are unchanged. **Inter** now carries section
headers, form labels, buttons, and row text; **IBM Plex Mono** narrows to
*data* (minutes, counts, tag UIDs, `current/par`). CLAUDE.md's Typography
section was updated to match.

## The three control types

Every interactive element is exactly one of these; components live in
`components/ui/`.

1. **Action row** — `ActionRow.tsx`. Leading lucide icon (20px, accent) +
   Inter 16px accent label, full width, 44px min. Optional trailing chevron
   (navigational rows), `destructive` (burgundy), `center`. **No outline, fill,
   dashed border, or pill.** Renders a `<Link>` when given `href`.
2. **Choice control**
   - 2–3 short options → `SegmentedControl.tsx` (gray `card-hover` track, white
     selected segment; `role="radiogroup"`). Used for Required/Optional on a
     linked Par Sheet row and the °F/°C temperature unit.
   - 4+ options → `PickerRow.tsx` (`Label … value ›` with an invisible native
     `<select>` over the row, so tapping opens the platform picker — the field
     **Type** control: Number / Temperature / Yes-No / Checklist).
   - On/off → `SwitchRow.tsx` (51×31 native-style switch, optional hint/error).
3. **Status text** — `StatusText.tsx`. Inter 12/13px, never button-shaped. The
   one tappable case is a failed save's "Couldn't save — tap to retry".

`SheetSection.tsx` provides the grouped card (white, 12px radius, hairline
dividers) with a sentence-case Inter header above and optional footer below;
`SheetRow` is a padded 44px row for inputs/status. `task-panels/LinkRow.tsx` is
the single linked-Par-Sheet row (name, detail, segmented Required/Optional,
trailing `Trash2` unlink).

## Save state

- The header's right side is the close `X` only. **No header Save/Saved pill.**
- Save state is subtitle status text beside the field count / list name:
  `Saved` (dim) · `Saving…` (dim) · `Unsaved changes` (amber) · `Couldn't save —
  tap to retry` (burgundy, tappable, re-runs the save).
- **As built — sticky footer.** Explicit save is one full-width filled accent
  button (`Save changes`, or `Save & Add to Task List` while creating) pinned to
  the **bottom of the sheet** and always visible however far the body scrolls —
  chosen over the spec's original "bottom of the Basics card" placement so it
  never ends up buried mid-sheet. It is the single filled control in the sheet,
  disabled until there are unsaved changes.
- Leaving with unsaved core-field edits (X or backdrop) opens a "Discard
  changes?" dialog: Save & close (only closes if the save landed) / Discard /
  Keep editing. Definition-level panels (NFC, Instructions, photo/presence
  switches, and Par Sheet links on an existing task) self-save as you tap and
  never count as unsaved.
- Both `ManageTaskDetailSheet` and `TaskEditCard` are explicit-save surfaces
  (core fields), so both have the footer button; `ManageTaskDetailSheet` shows
  it only when it has a `coreEdit` (a Standalone Tasks row has none).

## Section order

1. **Basics** — Name, Icon (`TaskEditCard.tsx`); the catalog sheet's
   `CoreFieldsEditor.tsx` also keeps Est. minutes here, since it has no Schedule.
2. **Schedule** — `TaskEditCard` only: Est. minutes, days expected, and win
   threshold. Sits above Fields; the catalog sheet has no Schedule section.
3. **Fields** — `TaskFieldsEditor.tsx`, a self-contained "Fields" card (see
   "As built" below).
4. **Par Sheet** — directly under Fields. One card, "Link Par Sheet Group" /
   "Link Par Sheet Item" action rows and linked rows. Collapsed to a single "Par
   Sheet · Nothing linked ›" row when nothing is linked; a task with any link
   opens expanded.
5. **Instructions** — steps + "Add Step" action row (hidden at the 3-step cap).
6. **Verification** — scan-to-complete tag row(s), Require Photo switch, Require
   Presence to Review switch, wrapped in one `SheetSection` by each caller. Last
   form section, just above Used in / Remove / Delete.
7. **Used in** — `ManageTaskDetailSheet` only; status rows plus an "Edit in
   `<list>`" action row with a chevron (hidden when there are no placements).
8. **Remove/Delete** — own card, one centered burgundy row, **two-tap confirm**
   (first tap reads "Tap again to confirm", auto-reverts after 3s; no modal).
   Blocked-delete text is the card footer.

A section is omitted, never reordered, and no section is re-implemented per
surface.

## Fields section

Each field: label input row (with a `Trash2` remove, 44px tap target), a **Type
picker row**, then per-type options — Number: Unit / Min / Max in three equal
inputs with Inter 12px captions; Temperature: °F/°C segmented control + Min/Max
captioned inputs (the unit toggle still converts the range); Checklist: item rows
(each with a `Trash2` when there is more than one), an "Add item" action row, and
a "Require all items checked" switch. "Add field" is an action row.

## As built — deviations from the original spec

- **Save button placement**: sticky footer instead of the Basics card (above).
- **Fields is its own card**, not rows inside Basics, so `TaskFieldsEditor` stays
  a self-contained section reusable by console (`TaskCatalogPane`,
  `TaskListDetailPane`, `NewCatalogTaskForm`).
- **`SortableRow`** no longer exists — `TaskListEditView` renders `TaskEditCard`,
  so that surface is covered by the `TaskEditCard` restyle.
- **`bare` prop** on `ParSheetGroupLinksEditor` / `ParSheetItemLinksEditor`:
  `TaskEditCard`'s create mode renders both as rows in one "Par Sheet" card;
  console's `NewCatalogTaskForm` uses the default self-contained section.
- **Tag/switch rows are helper-text-inline**: the "Optional — bind a physical
  tag…" helper is the Verification card's footer on mobile; the bound-state
  helper is a status line inside the tag row.
- **Type picker** is the native `<select>` overlay (spec open question 2) rather
  than a custom sheet-over-sheet.
- **Icon** stays the existing `IconPicker` grid inside a Basics row, not a picker
  row.

## What doesn't change

All behavior, data, and APIs; every hook (`useTaskDefinitionPanel`,
`useInventoryLinks`, `useInventoryGroupLinks`), route, and permission gate; the
`AddTaskSheet` Store / Company / Custom landing menu; colors, radii, 420px max
width, 44px tap targets, the `done` green; employee-side surfaces.

## Files touched

- **New** `components/ui/`: `ActionRow`, `SegmentedControl`, `PickerRow`,
  `SheetSection` (+ `SheetRow`), `StatusText`, `SwitchRow`;
  `components/task-panels/LinkRow.tsx`.
- Restyled: `ManageTaskDetailSheet`, `TaskEditCard`, `TaskFieldsEditor`,
  `task-panels/{CoreFieldsEditor, NfcBindingPanel, InstructionsEditorPanel,
  RequiresPhotoTogglePanel, ReviewPresenceTogglePanel, ParSheetLinksPanel,
  LinkedInventoryPanel, CreatedTaskPanels}`, `ParSheetGroupLinksEditor`,
  `ParSheetItemLinksEditor`.
- Console: `TaskCatalogPane`, `TaskListDetailPane` — only wrap the two switch rows
  in a "Verification" `SheetSection`; their own chrome is unchanged.
- `CLAUDE.md` — Typography (labels → Inter, mono → data) and a "Task-edit
  controls" note.

## Deferred / follow-ups

- **Console** row/pane chrome is still desktop-styled (mono labels, old Save
  button). The restyled panels must be eyeballed at desktop widths.
- **Inventory sheets** (`InventoryItemSheet`, `AddInventoryItemTypeSheet`,
  `LinkInventoryItemSheet`) show the same pill/mono patterns and should adopt
  `components/ui/`; not in scope here.
- `PickerRow` uses a native `<select>` — verify the iOS wheel presentation in the
  Capacitor shell.

## Depends on

[`unified-task-edit-surface.md`](unified-task-edit-surface.md) /
[`unified-task-create-edit.md`](unified-task-create-edit.md) /
[`task-edit-card.md`](task-edit-card.md) — the shared panels and single edit
card this restyles. [`task-lists.md`](task-lists.md) — the two-tap confirm
convention. [`add-task-source-menu.md`](add-task-source-menu.md) — the
AddTaskSheet landing menu, structurally unchanged.
