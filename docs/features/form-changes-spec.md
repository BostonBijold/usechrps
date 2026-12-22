**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Form Changes — Zero-Field Tasks & Selective Checklists

**Status: BUILT.** Two changes to `TaskDefinition`'s `form` type, both scoped
to the manually-typed field path (`formFields`/`FormFieldDef`). Neither
touches the Par Sheet Group/Item linking mechanism
(`TaskInventoryGroupLink`/`TaskInventoryLink`, see
[task-field-par-sheet-link.md](task-field-par-sheet-link.md)) — that stays
exactly as built, kept deliberately separate.

---

## 1. Zero-field tasks ("tap-proof only")

`formFields: []` is now a valid, saveable `TaskDefinition` state — a task
like "take out the trash" no longer needs a throwaway `boolean`/single-item
`checklist` field just to unlock Save.

- **Save validation** — `TaskEditCard.tsx` (mobile) and console's
  `TaskCatalogPane.tsx` `NewCatalogTaskForm` both had a client-side gate
  requiring `formFields.length + groupLinks.length + itemLinks.length > 0`
  before Save unlocked; both are now just `!!name.trim()`. There was never
  a server-side equivalent to relax — `sanitizeFormFields`/`POST
  /api/tasks`/`POST /api/task-definitions` already accepted an empty array.
- **`TaskFieldsEditor.tsx`** — the empty-Fields hint changed from "Add at
  least one field" to "No fields — this task just needs a tap to complete,"
  so an intentionally empty Fields section reads as a choice, not an
  unfinished form.
- **Completion flow** — a `form` task with `formFields.length === 0`, no
  Par Sheet Group/Item link attached (see `hasParSheetLinks` below), AND no
  required completion photo (`!requiresPhoto` — excluded even though it
  isn't a "field": the quick-complete path below has no photo capture UI,
  and the server's `assertPhotoProvided` would just reject the write, so a
  photo-required task always needs the real form screen regardless of
  `formFields`) is "tap-proof only": Start Task/a scan skips
  `TaskFormScreen.tsx` entirely and logs `done` immediately:
  - `TaskRow.tsx`/`TaskCard.tsx`: a new `isZeroFieldTapOnly` local (`isForm
    && formFields.length === 0 && !item.hasParSheetLinks &&
    !item.requiresPhoto`) is OR'd into every place `isCheckbox` already
    branched the UI toward an instant "✓ Mark Done" button calling
    `onStateChange("done", { isBackEntry })` directly — same NFC-bound
    gating (`disabled={nfcBound}`) a checkbox task already has, so a
    tag-bound zero-field task still requires scanning, not a quiet skip.
    The ordinary `Start Task` button (which calls `onStartTimer`, opening
    `TaskFormScreen`/`TimerScreen`) is excluded for this case instead.
  - `TaskListSessionView.tsx`: **not** folded into the legacy `isCheckbox`
    ring/big-button render (that whole branch — and the "jump to another
    task"/pause list beneath it — is unreachable in practice today, since
    every creatable task is `taskType: "form"` and the `isForm` early
    return intercepts before ever reaching it; the checkbox `taskType` only
    survives for pre-pivot data). Folding a zero-field task in there would
    have made that dead jump/pause screen reachable again for real
    companies, every time the guided walkthrough's current task happened to
    be a zero-field one. Instead `isZeroFieldTapOnly` gets its own early
    return (`ZeroFieldTaskCard`, checked before the `isForm` guard) with
    the *same full-screen blue-backdrop chrome as `TaskFormScreen`* — a
    name, a single "mark done" tap (or, if NFC-bound, a scan-in-place step
    mirroring `TaskFormScreen`'s own Save-button NFC branch, including the
    already-FAB-verified skip-the-second-scan case) — and no jump list, no
    ring, no pause/resume. `handleDone`'s `advance("done", 0)` branch (used
    by the legacy checkbox path) still exists separately; the new card
    calls `advance()` directly with the scanned/pre-verified uid so an
    NFC-bound zero-field task's completion write actually carries
    `verifiedNfcUid` (the legacy `isCheckbox` path never did — harmless
    there since nothing creates NFC-bound checkbox tasks anymore, but would
    have silently 409'd for a real NFC-bound zero-field task).
  - `components/BottomNav.tsx`'s FAB "scan to open" shortcut: a scan that
    resolves to a zero-field, tap-proof-only task (`FabScanResolution`'s
    `isZeroFieldTapOnly`, `lib/task-list-session-actions.ts`'s
    `resolveFabScanTarget`) completes it with one direct `PATCH
    /api/task-logs` (`state: "done", verifiedNfcUid: <the uid that just
    resolved it>`) instead of navigating into `/tasks?openTaskId=...` to
    open an empty `TaskFormScreen` for a second, redundant "Save" tap.
    `completeInProgressLog` (the PATCH handler) upserts, so no prior
    `in_progress` log is needed first. Not replicated in the offline
    resolution path (`lib/offline-nfc-resolver.ts`) — same accepted gap as
    `hasParSheetLinks`/`requiresPhoto` not being tracked in the offline
    cache at all, see below.
  - **Back-entry mode needed no special-casing** — `TaskRow.tsx`'s/
    `TaskCard.tsx`'s existing back-entry branch for a form task already
    renders `formFields.map(...)` and gates its Done button on
    `backFormComplete` (`formFields.every(...)`, vacuously `true` on an
    empty array); an empty `formFields` array already degrades correctly
    to "just a Done button, no fields to fill." (Photo/NFC still apply as
    normal in back-entry mode — only the LIVE, non-back-entry completion
    button is what `isZeroFieldTapOnly` bypasses.)
- **Start/stop time** — a tap-proof completion still needs a real
  `completedAt`, and, where a genuine "screen was open" duration exists, a
  real `actualMinutes` too — not a blank/zero timestamp:
  - **Row/card single tap or a matching NFC scan** (`TaskRow.tsx`'s/
    `TaskCard.tsx`'s own round button, or the FAB's instant scan-complete
    below) has no separate "start" moment — one tap both starts and
    finishes it. `POST /api/task-logs`'s `done` branch now stamps
    `completedAt: new Date()` for this case (previously left `null`
    forever); `startedAt` is deliberately left untouched — there's no
    genuine start event for a single tap, only a completion one. Scoped to
    a LIVE write only (`!isBackEntry`) — a back-entry completion is an
    honest "recorded later" entry, and stamping the actual save time as
    `completedAt` would misrepresent it as having just happened live.
  - **`TaskListSessionView.tsx`'s `ZeroFieldTaskCard`** (the guided
    walkthrough's card for this task type) DOES have a real "screen open"
    window — the per-task switch effect already POSTs an `in_progress` log
    (with a server `startedAt`) the moment this task becomes current, same
    as it does for every task type. The card now runs its own elapsed
    clock (same pattern as `TaskFormScreen.tsx`'s, seeded from that
    `startedAt` via the same `initialElapsed` value `TaskFormScreen`
    itself would receive) and, on Done, calls `advance()` with a real
    `Math.max(1, Math.round(elapsed / 60))` and `formData: {}` (not
    `undefined`) — the non-`undefined` `formData` is what routes `saveLog`
    through `PATCH`/`completeInProgressLog` instead of the plain `POST`
    quick-complete path, so the server derives its own authoritative
    `actualMinutes`/`completedAt` from that real `startedAt`, the same way
    a real form task's completion already does; the client's computed
    value is only the fallback.
- **`hasParSheetLinks`** — a new resolved field, added to
  `lib/task-definitions.ts`'s `ResolvedTaskFields`/`resolveTasks` (batched
  `TaskInventoryGroupLink.distinct`/`TaskInventoryLink.distinct` existence
  check, one extra query pair per call) and threaded through
  `app/(app)/tasks/page.tsx`'s SSR mapping into `TaskRow.tsx`'s shared
  `RowItem` type (reused by `TaskCard.tsx` and `TaskListSessionView.tsx`
  too — one type, one thread-through). This is an **existence** check, not
  the fully resolved active-group-membership list
  `getInventoryLinksForTaskDefinition` computes — a link row pointing at a
  since-archived/emptied group still counts as "has links," so the task
  opens `TaskFormScreen` even though it turns out to have nothing further
  to fill in. Accepted as a harmless, rare miss rather than paying for a
  second per-definition resolution pass on every Tasks page load just to
  catch it.
  - Not threaded into the offline SQLite cache
    (`lib/offline-db.ts`) — that cache doesn't track `requiresPhoto`
    either, an existing, documented gap (see `docs/features/offline.md`),
    not one this feature introduces. Offline, a task with Par Sheet links
    could incorrectly resolve as tap-proof; low-risk given how narrow
    Par Sheet linking + offline overlap already is in practice.
  - Console never renders `TaskRow.tsx`/`TaskCard.tsx`/
    `TaskListSessionView.tsx` (no task-completion UI at all — see
    CLAUDE.md's Admin Console section), so `hasParSheetLinks` has no
    console-side consumer.
- **Elapsed time** — a zero-field, tap-only completion has no dwell time to
  measure; `actualMinutes` isn't meaningfully populated the way a timed/
  form task's is, same as a `checkbox` task's existing `0`. No new
  variance/timing UI was needed — this already falls into the same
  no-target-to-compare case `task-lists.md`'s "Timing color" section
  covers for a `checkbox` task.
- **Button copy** — the open question of whether a zero-field row should
  still say "Start Task" was resolved by reusing the checkbox precedent
  exactly: "✓ Mark Done" (live) / the existing back-entry "✓ Done" — no new
  copy needed, and it stays visually consistent with every other instant-
  complete task type already in the app.

## 2. Selective (partial) checklists

A `checklist` `FormFieldDef` gained `requireAll?: boolean`
(`models/TaskDefinition.ts`, `FormFieldDefSchema`) — absent/`true`
preserves every existing checklist's behavior exactly (all items must be
checked to save this field, the right fit for a compound single check like
"cleaned the bathroom"). `false` makes the checked state itself the
reported data: any combination, including **zero** checked, is a valid,
saveable answer — the right fit for "mark all things you needed to
restock" from a list of five, where zero/some/all are all meaningful.

- **`lib/form-fields.ts`** — `sanitizeFormFields` now reads/preserves
  `requireAll` (only ever materializing an explicit `false`; absent stays
  `undefined`, read as `true` everywhere else, so no migration was needed
  for existing saved checklists). `formatFieldValue` shows a selective
  checklist's answer as `"N/M checked"` (including `"0/M checked"`) even
  for a single item, instead of the required-checklist shorthand
  `"✓ Done"` — the count IS the answer, not a done/not-done signal.
- **`TaskFieldsEditor.tsx`** — a toggle under each checklist field's items
  ("Require all items checked" / "Any combination is valid"), defaulting
  on (`requireAll !== false`) for both new fields and any pre-existing
  saved checklist with nothing stored for the flag yet.
- **Save-button gating** — every place that used to hard-require every
  checklist item checked now skips the check when `requireAll === false`:
  `TaskFormScreen.tsx`'s `handleSave` (the live, full-screen form path),
  and `TaskRow.tsx`'s/`TaskCard.tsx`'s own duplicated `backFormComplete`
  checklist branch (the back-entry path). `boolean` fields are unaffected
  — this is scoped to `checklist` only.
- **Employee UI** — no rendering change; a checklist looks identical
  whether `requireAll` is `true` or `false` (single big checkbox for a
  1-item list, grouped rows for multiple). The only difference is whether
  Save is blocked on an unchecked item.
- **Storage** — confirmed no change needed: `TaskLog.formData` already
  stores a checklist field's raw `{ [itemLabel]: boolean }` map regardless
  of how it was validated at save time, so a selective checklist saved
  with zero items checked still records exactly which items were/weren't
  checked (all `false`), same as it always has — `requireAll` only ever
  gates whether Save is *allowed*, never what gets written.

## Data model touch points

- `models/TaskDefinition.ts`'s `FormFieldDef` — `requireAll?: boolean` on
  the `checklist` variant (default/absent = `true`), plus the matching
  `FormFieldDefSchema` field.
- `lib/form-fields.ts` — `sanitizeFormFields` preserves `requireAll`;
  `formatFieldValue` reads it for display.
- `lib/task-definitions.ts` — `resolveTasks`/`ResolvedTaskFields` gained
  `hasParSheetLinks: boolean`.
- `app/(app)/tasks/page.tsx` — threads `hasParSheetLinks` into the
  client-facing task shape.
- `components/TaskRow.tsx`'s `RowItem` (shared by `TaskCard.tsx` and
  `TaskListSessionView.tsx`) — gained `hasParSheetLinks?: boolean`; all
  three components compute their own local `isZeroFieldTapOnly`, each also
  excluding `requiresPhoto`.
- `components/TaskFormScreen.tsx` — Save-button checklist gate now
  conditional on `requireAll`.
- `components/TaskFieldsEditor.tsx` — new per-checklist-field toggle; the
  empty-Fields hint copy changed.
- `components/TaskEditCard.tsx` / `components/console/TaskCatalogPane.tsx`
  — Save/Create no longer requires at least one field or Par Sheet link.
- `components/TaskListSessionView.tsx` — new `ZeroFieldTaskCard` component
  (its own full-screen card, no jump/pause chrome) plus a dedicated early
  return for `isZeroFieldTapOnly`, ahead of the `isForm`/`TaskFormScreen`
  guard; no longer folded into the legacy `isCheckbox` ring/big-button
  branch.
- `lib/task-list-session-actions.ts`'s `resolveFabScanTarget`/
  `FabScanResolution` — the `"open"` kind gained `isZeroFieldTapOnly:
  boolean`, resolved via `lib/task-definitions.ts`'s `resolveTask`.
- `components/BottomNav.tsx` — `navigateFromResolution` completes a
  zero-field task directly (`handleZeroFieldTaskFromScan`, one `PATCH
  /api/task-logs`) instead of navigating to `/tasks?openTaskId=...`.

### Fixed after initial build

The two changes above (`requiresPhoto` exclusion, and
`TaskListSessionView.tsx`'s dedicated `ZeroFieldTaskCard` instead of
reusing the legacy checkbox render) were both bugs in the original "BUILT"
pass, not new scope:

- A zero-field task with `requiresPhoto: true` got the instant "✓ Mark
  Done" button with no way to attach the required photo; the write then
  failed server-side (`assertPhotoProvided`, 400) while the client's
  optimistic update had already shown it as done — a silent, misleading
  false-positive with no visible error and no rollback
  (`components/TasksView.tsx`'s `handleStateChange` only updates `logs` on
  `res.ok`, never reverts the optimistic state otherwise — a pre-existing
  gap in that function generally, not something this feature's fix
  attempts to address beyond avoiding triggering it here).
- Reusing `isCheckbox`'s ring/big-button render for a zero-field task made
  `TaskListSessionView.tsx`'s "jump to another task"/pause list reachable
  again for real, `form`-only companies (it also skipped NFC verification
  entirely, since that legacy branch never threaded a scanned uid into
  `advance()`) — exactly the regression this whole feature exists to
  avoid. `ZeroFieldTaskCard` fixes both at once.
