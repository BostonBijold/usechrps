> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Par Sheet Linking — Display Parity on Completed Tasks

**Status: BUILT.**

Fourth file in this set. The previous three
([`task-field-par-sheet-link.md`](task-field-par-sheet-link.md),
[`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md),
[`par-sheet-link-edit-surface-parity.md`](par-sheet-link-edit-surface-parity.md))
covered setting a par sheet link up. This covers the gap on the *output*
side: once a task with linked par sheet items is completed, the counts
that were entered now show up everywhere a completed task's answers
already do (or, in two cases below, everywhere they now do for the first
time).

## Correction to this doc's own original premise

The original spec assumed all three named surfaces "today render `formData`
answers only." Actually building this surfaced that only **two** of the
four eventual surfaces already had answer rendering to extend:

- `TaskRow.tsx` (Tasks page, shift-window tasks) — already rendered
  `formData` per field. Extended.
- `TaskListReviewView.tsx` (Manager Review) — already rendered `formData`
  per field. Extended.
- **`TaskCard.tsx`** (Tasks page, anytime tasks) — had **no** answer
  rendering at all once a task was done, not even for its own `formFields`
  (no tap-to-expand mechanism exists on this component). Built net-new.
- **`TaskListSessionView.tsx`'s summary/Receipt screen** — had **no**
  answer rendering at all, for either `formFields` or par sheet counts —
  each row was icon/name/minutes/variance/status-glyph only. Built
  net-new, as a compact single-line summary rather than the full per-field
  row layout the other three surfaces use (see "Receipt is compact by
  design" below).

Both gaps are closed the same way the group-link and edit-surface-parity
work reused existing mechanisms rather than inventing new ones: mirroring
`TaskRow.tsx`'s own established row style.

## The gap (original framing, still accurate for what motivated this)

Confirmed example from the walkthrough: a "Syrups" task linked to four par
sheet items, completed with counts 3 / 3 / 5 / 2 entered. None of the four
counts showed up anywhere. All four now-covered surfaces show the resolved
par sheet counts (group-expanded + individual item links, the same merged
set `task-field-par-sheet-link.md` already defined for the employee-side
form) alongside a task's own form answers — one list, not two sections.

## Data model / API changes

- **`lib/inventory.ts`** gained `resolveInventoryCountsForTaskLogs` and a
  `ResolvedParSheetCount` type (`{ itemTypeId, name, unit, count,
  verifiedNfcUid }`). This is the "one join function reused by all call
  sites" the spec asked for — read-side only, no new write path, no new
  stored field.
  - **How the join actually works, since there is no stored foreign key**
    from `InventoryLog` back to the `TaskLog`/completion that wrote it
    (see `inventory.md`'s own still-open "Does an InventoryLog need to
    record it came from a linked task?" question — still open, not
    resolved here): for each candidate `TaskLog` (state `done`, has a
    `completedAt`), it resolves the task's linked items (direct + group,
    already-merged via `getInventoryLinksForTaskDefinition`), then matches
    each linked item to the single closest `InventoryLog` row logged by
    the SAME `performedByUserId` (exact, not a heuristic —
    `writeInventoryLogsForTaskCompletion` always stamps `loggedByUserId`
    from that same param) within a window around `completedAt` — 30s
    positive slack (generous for a same-request sequential write, not a
    measured value), and, since
    [`par-sheet-link-nfc-required-items.md`](par-sheet-link-nfc-required-items.md),
    a much wider 4-HOUR negative slack rather than the original 2-second
    clock-skew-only tolerance: an NFC-required linked item now writes its
    own `InventoryLog` row immediately on its own per-item confirm, which
    can happen well *before* the task's own `completedAt` (mid-form,
    while the rest of the task is still being filled in), not only
    right after it like every other linked item's batched write still
    does. Batches every candidate log's item-set + performer-set into ONE
    `InventoryLog` query rather than one query per log.
  - **Known limitation, accepted rather than solved**: a task completed
    via **back-entry never calls `writeInventoryLogsForTaskCompletion` at
    all** (see `app/api/task-logs/route.ts`'s PATCH handler — the
    `startOverride && endOverride` manual-time-edit branch only ever sets
    `formData`/`photoUrl`, never `inventoryCounts`) — a pre-existing gap,
    not something this pass introduced or fixed (fixing it would be a new
    write path, out of this file's stated scope). A back-entered task with
    par sheet links shows no counts, same as if nothing were linked.
    Flagged as an open question below rather than silently left
    undiscoverable.
- **`lib/task-log-history.ts`**: `TaskLogHistoryEntry` gained
  `inventoryCounts: ResolvedParSheetCount[]`. `denormalizeTaskLogs` — the
  function `GET /api/task-logs/history` and `GET /api/task-logs/export`
  both already shared — now takes `companyId`/`locationId` as its first
  two params (needed to call the join) and resolves `inventoryCounts` for
  every row in the same batch pass as its existing task/task-list/
  performer/review lookups. Both callers updated to pass the two new
  params; no other change needed in either route file — the export route
  inherits `inventoryCounts` for free, per this doc's original "Open
  questions" note (its own rendering doesn't use it yet — still an open
  question, see below).
- **`GET /api/task-logs`** (the live Tasks page route — distinct from
  `/history`, and NOT already going through `denormalizeTaskLogs`) gained
  its own equivalent: a batch `Task.find` to resolve each log's
  `definitionId` (which `TaskLog` doesn't carry directly), then the same
  `resolveInventoryCountsForTaskLogs` call, attached to each serialized
  row as `inventoryCounts`.
- **`app/(app)/tasks/page.tsx`** (the Tasks page's SSR initial load) gained
  the same resolution for `initialLogs`, reusing `allTasks` (already
  resolved via `resolveTasks` earlier in the same file) for the
  `taskId → definitionId` map instead of a second `Task.find`.

## UI

- **`lib/form-fields.ts`** gained `buildAnswerRows` (and a `TaskAnswerRow`
  type) — the "reads as one list, not two separate sections" merge
  function. Takes a task's `formFields`/`formData` and its resolved
  `inventoryCounts`, returns one ordered array of `{ key, label, display,
  outOfRange, verifiedNfc }` rows: form field rows first (via the
  already-shared `formatFieldValue`), Par Sheet count rows appended after,
  in the order `getInventoryLinksForTaskDefinition` already resolved them
  (direct links, then group-expanded members — ordering wasn't decided
  beyond reusing that existing order, see "Open questions"). Every surface
  below renders through this one function instead of separately mapping
  `formFields` and `inventoryCounts`.
- **`TaskRow.tsx`**: its existing done-state read-only block now calls
  `buildAnswerRows` instead of mapping `formFields` alone, and the
  block's gate widened from "is a form task with formData" to "is a form
  task with formData, OR has any inventoryCounts" (a par-sheet-only task —
  no `formFields` at all — still needs to show something). A count row
  whose `verifiedNfcUid` is set shows the same small olive `Nfc` glyph
  `inventory.md`'s recent-history list already uses.
- **`TaskCard.tsx`**: net-new done-state answer block (this component had
  none before), inserted between the "Done by X" line and the streak
  dots, same `buildAnswerRows`/glyph treatment as `TaskRow.tsx`, just at
  the card's own (slightly smaller) type scale. No expand/collapse
  affordance was added — since there was no prior tap-to-expand
  infrastructure to extend here, the simplest fix was showing the answers
  inline, always, matching this card's already-compact done-state design
  rather than inventing a new interaction pattern.
- **`TaskListReviewView.tsx`**: its existing `formFields.map(...)` block
  replaced with one `buildAnswerRows(...).map(...)` block, same visual
  treatment, `Nfc` glyph added for a verified count row. Its own local
  `formatFieldValue` duplicate (a small pre-existing copy of the function
  now shared via `lib/form-fields.ts`, used only by `buildAnswerRows`
  internally) was dead code once this landed and was removed.
- **`TaskListSessionView.tsx`'s summary/Receipt screen**: net new, and
  deliberately **not** the same full per-field row layout the other three
  surfaces use — see "Receipt is compact by design" below. `DayLogRecord`
  (the type backing `latestLogs`, populated by `fetchDayLogs`'s periodic
  `GET /api/task-logs` poll) gained `formData`/`inventoryCounts`; the
  summary phase's `logMap` construction now carries them through (falling
  back to whatever `latestLogs` already had when `sessionLogs`' own
  optimistic, pre-server-confirmation record wins on `state`/
  `actualMinutes` — see "Timing note" below), and each done task's row
  gets a second, small dim line: `buildAnswerRows(...)` joined into one
  `"Label: value · Label: value"` string.

### Receipt is compact by design

The session Receipt lists every task in the list as one line each — icon,
name, minutes, variance, a ✓/✗/~ glyph. Rendering `buildAnswerRows`' full
per-field row layout there (as built for the other three surfaces) would
turn a compact multi-task summary into a long per-field breakdown,
duplicating what Manager Review already exists to show in full. Instead,
the Receipt's answer rows are joined into one small dim line under the
task name (`"Vanilla: 3 · Chocolate: 3 · Cherry: 5 · Blueberry: 2"`) —
same underlying merged list, different (compacter) rendering, per this
doc's own "no visual distinction... reads as one list" intent applied to
a screen whose own design intent is already "compact."

### Timing note (Receipt only)

`sessionLogs` (this session's own optimistic completions, pushed the
instant `advance()` fires, before the server write is even confirmed)
never carries `formData`/`inventoryCounts` — only `latestLogs` (a
periodic live re-poll of `GET /api/task-logs`) does. So a task THIS
session just completed may briefly show no answer line in the Receipt
until the next poll catches up. Accepted as the same eventual-consistency
tradeoff this screen's live-polling design already makes elsewhere (e.g.
detecting an externally-completed task) — not treated as a bug to fix
with a new mechanism.

## Open questions / deferred

- **Back-entry never writes the underlying `InventoryLog` rows at all**
  (see "Known limitation" above) — a real, pre-existing gap this pass
  discovered but didn't fix, since fixing it needs a new write path and
  this file's own scope is read-side only. Worth a dedicated follow-up if
  back-entry-with-par-sheet-links turns out to be a real workflow.
- **Ordering of counts within a task's answer list** — resolved as
  "whatever `getInventoryLinksForTaskDefinition` already returns" (direct
  links first, then group-expanded members) — not a deliberately chosen
  order, just the path of least resistance. Still open whether that's the
  right order long-term.
- **Group label context** — decided: no label. A group-linked item's row
  shows only its own name, same as a directly-linked item's row — nothing
  indicates which items came from a linked group vs. were linked
  individually, matching "no visual distinction" from the base spec.
- **Export (CSV/PDF)** — `inventoryCounts` is present on every
  `TaskLogHistoryEntry` the export route now produces (inherited for
  free, as predicted), but neither `lib/task-log-export-pdf.ts` nor the
  CSV path renders it yet. Still an open question whether/how it should,
  same as this doc's own original framing left it.
- **`TaskListManagerReviewView.tsx`** (the Accept/Reject screen, distinct
  from the read-only `TaskListReviewView.tsx` this doc extended) has its
  own separate local `formatFieldValue` copy and its own `formFields.map`
  block, structurally identical to the one `TaskListReviewView.tsx` had.
  Not touched — not named in this doc's original scope, and a manager
  accepting/rejecting a task doesn't obviously need par sheet counts the
  same way a passive review does. Flagged as a natural follow-up if it
  turns out managers want it there too.

## Depends on

[`task-field-par-sheet-link.md`](task-field-par-sheet-link.md) — the
merged (group + individual) linked-item resolution this reuses to know
which items belong to a given task, and `inventory.md`'s still-open
"does InventoryLog need to record it came from a linked task" question,
directly relevant to why this join is best-effort.
[`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md) —
`lib/form-fields.ts`'s `formatFieldValue`, reused inside `buildAnswerRows`.
[`inventory.md`](inventory.md) — `InventoryLog`, the NFC-verified glyph
convention this reuses.
[`par-sheet-link-nfc-required-items.md`](par-sheet-link-nfc-required-items.md) —
widened this file's join window (2s → 4h negative slack) to account for
that file's own per-item confirm firing well before a task's `completedAt`.
