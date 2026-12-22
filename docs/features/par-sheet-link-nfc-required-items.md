> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Par Sheet Linking — NFC-Required Items in a Linked Task

**Status: BUILT.**

Fifth file in this set. Covers a par sheet item that has
`nfcRequiredToLog: true` (see `inventory.md`'s "NFC enforcement") when it's
one of the items linked into a task via
[`task-field-par-sheet-link.md`](task-field-par-sheet-link.md). Previously
that case just rendered inert placeholder text — `TaskFormScreen.tsx`
showed "Requires NFC scan" in place of the numeric input, with no way to
actually satisfy it from inside the task. This makes that placeholder real
and interactive.

## The flow, as built

Each NFC-required linked item (specifically: one whose own tag differs
from — or is absent while — the task's own bound tag, so the task's own
completion scan can never verify it) gets its own row in
`TaskFormScreen.tsx`, independent of every other linked item on the same
task:

1. **Locked state**: the row renders as a full-width NFC button (same
   `border-olive/30 bg-olive/10 text-olive` treatment as
   `InventoryItemDetailView.tsx`'s existing "Save via NFC" button) instead
   of the `CountStepper` (`par-sheet-linking-refinements.md` §3) every
   other linked item uses. Label: "Scan to Enter" (never confirmed yet) or
   `"{count}{unit} — Rescan to edit"` (already confirmed this session).
2. **Scan unlocks it**: tapping the button calls `scanNfcTag()`
   (`lib/native/nfc-scan.ts`, the same native scan every other in-app NFC
   flow uses); a result matching *this item's own* `nfcTagUid` switches
   the row from the button into the normal `CountStepper`, pre-filled with
   its last confirmed value on a rescan, blank the first time — for that
   row only.
3. **Confirm is a save within a save**: a "Confirm" button under the
   unlocked stepper fires `POST /api/inventory-logs` immediately, for that
   one item, with `verifiedNfcUid` set to the item's own bound tag — a
   real write, right then, not staged for the task's own completion write.
   The row then re-locks, showing the confirmed count (with the small
   olive `Nfc` glyph inline in the button — the same NFC-verified
   convention `par-sheet-link-display-parity.md` established) instead of
   the bare "Scan to Enter" button.
4. **Rescan reopens it**: tapping a confirmed row's button again re-runs
   the scan-verify step and, on success, reopens the stepper pre-filled
   with the current confirmed value. Confirming again writes a NEW
   `InventoryLog` row — same "latest wins" read convention every other
   count already uses.
5. **Only one row unlocked at a time**: while any NFC-required row is
   unlocked (`unlockedNfcItemId` — a single value, not a per-row flag),
   every other NFC-required row's button is disabled
   (`nfcLockedByAnotherRow`). Scoped to NFC-required rows only — every
   ordinary (non-NFC-required) linked item's stepper stays independently
   fillable in any order the whole time, unaffected.

**No tag bound yet, a state the original spec didn't call out**: an item
can have `nfcRequiredToLog: true` with `nfcTagUid: null` (a manager turned
the toggle on before binding a physical tag — `InventoryItemDetailView.tsx`
already has its own static warning for this exact case). Rather than
render a scan button that would always fail with a confusing "wrong tag"
error, that row shows the same kind of static warning text instead:
"Requires an NFC scan, but no tag is bound yet — ask a manager to bind
one."

## What stays unaffected (built exactly as specified)

- **Non-NFC-required linked items stay exactly as
  `par-sheet-linking-refinements.md` §3 already describes** — free-form
  stepper, fillable in any order, unaffected by another row's NFC state.
- **`required` vs. `nfcRequiredToLog` stay separate dimensions.**
  `TaskInventoryLink.required` (or the group-link equivalent) still
  decides whether an item must be filled in before the task can complete,
  independent of `nfcRequiredToLog` — an *optional* NFC-required item can
  still be skipped entirely, exactly like any other optional linked item.
- **The shared-scan shortcut is preserved.** When an NFC-required item's
  own tag matches the TASK's own bound tag
  (`canLinkBeVerifiedByThisTask(link)` — unchanged, pre-existing logic),
  the task's own completion scan already verifies it; that item renders
  the ordinary `CountStepper`, never this file's scan/confirm flow. This
  file only applies to `blockedByNfcRequirement` rows — the case where the
  item's tag genuinely differs from (or is absent while) the task's own.

## Required-check now actually enforced, not exempted

Before this pass, `handleSave`'s required-field loop explicitly SKIPPED a
required-and-NFC-required-and-unverifiable-by-the-task item — there was
truly no way to fill it in, so exempting it from the block was the only
option. Now that there's a real entry path, that exemption is gone: a
required NFC-required item not yet in `confirmedNfcCounts` blocks Save
with `"{name} count is required — scan to enter it"`, same as any other
missing required field.

## Data model / API changes — one deliberate deviation from the spec draft

- **No new collection.** `POST /api/inventory-logs` is reused exactly as
  it exists today, called once per confirmed item from inside
  `TaskFormScreen.tsx`'s new `handleNfcItemConfirm`.
- **`TaskFormScreen.tsx` gained local state**: `unlockedNfcItemId` (the
  step 5 mutual-exclusion lock), `confirmedNfcCounts` (a
  `Record<itemTypeId, { count, verifiedNfcUid }>` of what's already been
  individually written this session), plus per-item `nfcItemScanning`/
  `nfcItemSaving`/`nfcItemError` for button state and messaging.
- **Deviation: `writeInventoryLogsForTaskCompletion` was NOT changed.**
  The spec draft called for that function to skip already-confirmed
  items server-side. Built differently, and simpler: `buildInventoryCounts`
  (the one function that builds the payload for every `onComplete` call in
  `TaskFormScreen.tsx` — verified there's no other path) already excludes
  anything in `confirmedNfcCounts`, AND excludes any still-unconfirmed
  `blockedByNfcRequirement` item (so a stray typed-but-abandoned value
  from an unlocked-then-cancelled row never leaks into the batch either).
  Since the client never sends an already-confirmed item's count in the
  completion payload at all, there's nothing for the server-side batch
  writer to redundantly skip — the double-log risk the spec worried about
  is prevented one layer earlier, and `writeInventoryLogsForTaskCompletion`
  needed no change.
- **`lib/inventory.ts`'s `resolveInventoryCountsForTaskLogs`
  (`par-sheet-link-display-parity.md`) needed a real fix, discovered while
  building this.** That join assumed every linked item's `InventoryLog`
  write happens within moments of the TaskLog's own `completedAt` (true
  for the batched, task-completion-time write every other linked item
  still uses) — but an NFC-required item's confirm can now fire well
  *before* `completedAt`, mid-form, while the employee keeps filling in
  the rest of the task. `INVENTORY_COUNT_JOIN_NEGATIVE_SLACK_MS` widened
  from a 2-second clock-skew tolerance to 4 hours (a generous single-
  session bound, not a measured value) so an early per-item confirm still
  gets picked up by the completed-task display surfaces
  (`par-sheet-link-display-parity.md`'s `TaskRow.tsx`/`TaskCard.tsx`/
  Manager Review/Receipt) instead of silently vanishing from them.

## Open questions / deferred

- **Edit window for rescan** — a confirmed NFC item stays rescannable for
  as long as `TaskFormScreen.tsx` itself is open (local component state,
  `confirmedNfcCounts`), with no persistence once the form closes/the task
  shows Done — there's no "reopen this task's form after the fact" path
  today, so this resolved itself by construction rather than being a
  deliberate design choice. A correction after the task is already Done
  goes through the standalone Inventory item detail screen instead, same
  as any other count correction.
- **Failed/cancelled scan on an already-unlocked row** — confirmed
  behavior: `unlockedNfcItemId` is only ever set on a SUCCESSFUL,
  matching scan (inside `handleNfcItemScan`), so a failed/cancelled scan
  before that point leaves the row exactly as it was (locked if never
  confirmed, confirmed-showing-old-value if this was a rescan attempt) and
  the mutual-exclusion lock was never taken in the first place.
- **Order among multiple NFC-required rows** — unordered, as specified;
  any locked row can be the next one scanned once the current unlock
  resolves (confirmed or abandoned).
- **Step size/hold-to-accelerate on the unlocked `CountStepper`** —
  unaffected by this file; still the same open, undecided defaults
  `par-sheet-linking-refinements.md` already flags.

## Depends on

[`task-field-par-sheet-link.md`](task-field-par-sheet-link.md) — the
merged linked-item list this attaches per-row NFC gating to.
[`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md) —
the `CountStepper` this NFC flow unlocks into once scanned.
[`par-sheet-link-display-parity.md`](par-sheet-link-display-parity.md) —
the NFC-verified glyph convention this reuses, and
`resolveInventoryCountsForTaskLogs`'s join window, widened here to still
attribute an early per-item confirm to the right task completion.
[`inventory.md`](inventory.md) — `nfcRequiredToLog`,
`assertInventoryNfcVerified`, `POST /api/inventory-logs`, and the existing
shared-scan-not-duplicated principle this coexists with.
