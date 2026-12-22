> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Manager Task List Review

**Status: BUILT — v2, per-task presence-gated review.** A manager-side
review step for a completed task list, opt-in per list via
`TaskList.requiresReview`. Not every list needs a human check after the
fact (an Anytime-style spot check doesn't warrant it the way a Closing
Shift might) — this is deliberately per-list, not company-wide, and
defaults off so nothing already in production silently starts demanding
review the day this ships.

**This is the second rebuild of this feature.** The very first version
(v0, see git history) shipped a soft accept/flag pair with no reopen and
no per-task detail. That was rebuilt into v1: a per-task reject with a
required note, a `TaskRejection` audit trail, and a targeted push — still
documented in this same file's prior revision. **This v2 rebuild** keeps
everything from v1 (per-task reject, `TaskRejection`, targeted push,
missed-sweep exemption, auto-resolve) and adds: owner-only authority over
both `requiresReview` and a new per-task "require physical presence to
review" setting, a redesigned one-task-at-a-time review screen (reused
completion order, explicit Accept/Reject with no default, optional notes
on an accepted task folded in as the "flag" mechanism), an
owner-facing pacing report, and a proactive "Needs Rework" recovery
surface on the employee's own Tasks screen.

## Why this exists

NFC verification + required photos prove a task was *done*. This feature
adds a second, distinct layer: a manager attesting the work was
*acceptable* — with real consequence, not just a note. A list can be sent
back for rework, the system tracks that a rejection happened even after
the rework fixes it, and — new in v2 — an owner can require a manager to
be physically present (a tap against the task's own NFC tag) before they
can even render a verdict on a task that has nothing else capturing proof
it happened (a plain checkbox, no photo, no reading).

## Data model

### `TaskList.requiresReview` — owner-only

Unchanged field (`boolean`, default `false`), but **authority moved from
manager to owner** in v2 — an accountability mechanism shouldn't be
configurable by the person being held accountable. `PATCH
/api/task-lists/[taskListId]` gates this ONE field on `isOwner(role)`
(403 "Owners only"), independent of the rest of that route's
manager-or-above gate — a plain manager can still rename/reschedule a
list, just not toggle this. `components/TaskListEditView.tsx` and
console's `TaskListsPane.tsx` render the toggle only for an owner; a
manager sees the current value as read-only text instead.

### New: `TaskDefinition.reviewRequiresPresence: boolean | null`

Owner-only, per task (`PATCH /api/task-definitions/[id]`, same
field-level gate as above). `null` (never explicitly set) is a real,
distinct state — it resolves to a **derived default** wherever
`TaskDefinition` fields are joined onto the client shape
(`lib/task-definitions.ts`'s `resolveTasks`/`resolveTask`):

```ts
reviewRequiresPresence: definition.reviewRequiresPresence
  ?? !(definition.requiresPhoto || (definition.formFields?.length ?? 0) > 0)
```

A task that already captures a photo or a form/numeric reading defaults to
`false` (remote-reviewable — there's already an artifact to look at); a
plain checkbox with nothing captured defaults to `true` (presence
required — nothing to review remotely except trusting it happened). An
owner's explicit `true`/`false` always wins once set. **Blocked
combination**: the API refuses (400) setting this `true` on a task with no
`nfcTagUid` bound — there'd be nothing to tap. UI: a "Require Presence to
Review" toggle next to "Require Photo at Completion" in the shared
task-definition panels (`components/task-panels/ReviewPresenceTogglePanel.tsx`),
disabled with an explanatory label until a tag is bound, and read-only for
a plain manager.

### `TaskListReview` — a per-task decision record

One document per `{companyId, taskListId, date}` (unchanged unique index),
but the shape is now a list of per-task decisions rather than a single
flat status:

```ts
// models/TaskListReview.ts
{
  companyId, locationId, taskListId, date,
  reviewStartedAt: Date | null,      // set once, the first time the review screen opens
  reviewSubmittedAt: Date | null,    // set only by the final Save
  reviewedByUserId: string | null,
  taskReviews: [{
    taskId,
    decision: "accepted" | "rejected",
    decidedAt: Date,                  // the real per-task pacing signal
    requiredPresence: boolean,        // snapshot of reviewRequiresPresence at review time
    presenceVerifiedAt: Date | null,
    note: string | null,              // required when rejected, optional when accepted — the "flag" mechanism, see below
  }],
}
```

A fresh full walkthrough **overwrites** `taskReviews`/`reviewSubmittedAt`/
`reviewedByUserId` — a re-review after rework fully replaces the prior
submission, it doesn't append to a history log the way v1's `history`
array did (dropped entirely; `TaskRejection` is what actually survives as
the permanent audit trail — see below). **`status` is never stored** —
it's always derived at read time (`lib/task-list-reviews.ts`'s
`getReviewSummariesForDate`/`deriveStatus`), because a `TaskRejection` can
auto-resolve independently of this document ever being touched again:

- Any task on this list/date has an **open** `TaskRejection` → **"rejected."** Takes priority over everything else.
- No submitted review yet → **"pending"** (Ready for Review).
- A submitted review exists, no open rejections, but some rejection
  resolved (auto, via redo) **after** that review was submitted → back to
  **"pending."** The prior verdicts are stale — the work changed since a
  human last looked, even though nothing is technically "open."
- Otherwise → **"reviewed."**

### `TaskRejection` — unchanged from v1, **auto-resolve kept**

Same shape and behavior as before (see the data model in
`CLAUDE.md`'s "TaskRejection" entry) — the audit trail behind a per-task
reject, and it still **auto-resolves** the moment the redone task's
`TaskLog` next lands on `done` or `missed`
(`lib/task-rejections.ts`'s `resolveOpenRejectionForTask`, called from
every relevant write path in `app/api/task-logs/route.ts`). An earlier
v2 draft of this spec proposed removing auto-resolve in favor of always
requiring a second manual manager confirmation — **that proposal was
NOT adopted**; auto-resolve stays exactly as v1 built it, since the
list-level Accept (see "Pill/status derivation" above) already requires
its own separate, deliberate manager action regardless of how the
per-task rejection itself resolved.

## API changes

**`PATCH /api/task-lists/[taskListId]`** — `requiresReview` is now
owner-only (400/403 semantics: 403 if a manager sends it at all — see
above). Every other field unchanged.

**`PATCH /api/task-definitions/[id]`** — new `reviewRequiresPresence`
field, owner-only, blocked without a bound tag (see above).

**`POST /api/task-list-reviews`** — redesigned around two actions instead
of a single Accept:

- `{ taskListId, date, action: "start" }` — idempotent; only writes
  `reviewStartedAt` the first time it's ever called for this list/date
  (`$setOnInsert`, so a later call once the document already exists is a
  no-op regardless of that document's own state). Fired once when the
  review screen mounts.
- `{ taskListId, date, action: "submit", taskReviews: [...] }` — the
  batch Save. Manager-or-above. 400s if the list isn't `requiresReview:
  true` or isn't fully resolved. Validates every entry has a `taskId` +
  `decision`, and a `note` wherever `decision: "rejected"`. For each
  rejected entry, calls `lib/task-rejections.ts`'s `applyRejection` (the
  same core write v1's single-task reject used, now called in a loop
  rather than from its own route) to create the `TaskRejection` + flip
  that `TaskLog`; then overwrites the whole `TaskListReview` document.
  An empty `taskReviews` array is valid — a list where every task ended
  up "missed" has nothing to review, and submitting with zero decisions
  is how a manager closes that out.

**`GET /api/task-rejections`** unchanged (list/date scoped, manager-only,
feeds the Review screen's "previously rejected, redone since" context).
**`POST /api/task-rejections` is gone** — nothing calls a standalone
single-task reject anymore; a reject only ever happens as part of a full
review submission.

**New: `GET /api/task-rejections/open-for-me`** — every open
`TaskRejection` where the caller is the original performer, any date, any
signed-in company user (not manager-gated). Powers "Needs Rework" below.

**New: `GET /api/task-rejections/open-count`** — manager/owner-only count
of open rejections across the team at the current location. The manager's
own, much lighter analogue of the above — a count, not a list, in v1 (no
drill-down UI yet).

**New: `GET /api/reports/review-pacing`** — owner-only. Returns every
*submitted* `TaskListReview` in a date range with computed
`elapsedMs` (`reviewSubmittedAt − reviewStartedAt`) and the fastest gap
between consecutive `decidedAt` timestamps, flagged against a hardcoded
`SUSPICIOUSLY_FAST_GAP_SECONDS` (5s) — see "Owner-facing pacing report"
below. No manager/task-list filter UI wired up yet in the console tab that
consumes this (date-range only) — the route itself already accepts
`userId`/`taskListId` query params if that's added later.

**`lib/task-log-history.ts`** (`GET /api/task-logs/history`, and therefore
the Logs tab + CSV/PDF export's raw data) gained `reviewDecision`,
`reviewNote`, `reviewedByName`, `reviewedAt`, `nfcTagUid`, and
`reviewRequiresPresence` per log — the first four looked up from the
matching `TaskListReview.taskReviews` entry for that exact `(taskId,
date)`, the last two just re-exposing what `resolveTasks` already
resolves. Export column display wasn't extended (Logs tab only, v1
scope, same reasoning the original spec used).

## Review flow

`components/TaskListManagerReviewView.tsx` — full-screen, one task in
view at a time, walking only the list's **"done"** tasks (a missed task
has nothing captured to accept/reject), in the order they were actually
completed:

1. Shows that task's captured photo/form data/duration/performer, plus a
   context banner if this exact task was previously rejected and redone
   (pulled from `GET /api/task-rejections`, `status: "resolved"`).
2. If the resolved `reviewRequiresPresence` is `true` and this task hasn't
   been scanned yet this session: Accept/Reject stay disabled behind a
   "Scan Tag to Verify Presence" button. Calls `lib/native/nfc-scan.ts`'s
   `scanNfcTag()` directly and compares the UID client-side against the
   task's own `nfcTagUid` — **no server round-trip**, this never touches
   `assertNfcVerified`/`/api/task-logs` at all, since it's proving the
   manager's presence, not completing the task.
3. Neither Accept nor Reject is pre-selected. A note field is always
   available — required to Reject, optional to Accept (**this is the
   entire "flag" mechanism**: "it was done, but this could be better" is
   just an optional note on an otherwise-accepted task, no separate
   state/UI — see "Deliberately out of scope" in the original draft this
   supersedes). Choosing one records the decision locally with a real
   `decidedAt` timestamp and auto-advances to the next task.
4. **Back is always available** (revisit and change an earlier decision);
   **Next only unlocks once the current task has a decision** — no
   skipping ahead past an undecided task.
5. Nothing is written to the server until the bottom **Save** button
   (visible once every "done" task has a decision, or immediately if
   there were none to review) submits the whole batch. `reviewStartedAt`
   was already written on mount via the `action: "start"` ping, so an
   abandoned-and-resumed review still has an honest start time.

Deliberately its own component, not a mode of
`components/TaskListSessionView.tsx` — that component is wired into live
timer/session mechanics (Live Activity, foreground polling,
wrap-around "resume the next unfinished task" navigation) a passive
multi-task decision flow doesn't want, same reasoning
`TaskListReviewView.tsx` (this component's read-only sibling, still built
and unchanged — see `tasklist-review.md`) documents for itself. This
screen reuses that sibling's per-log detail rendering rather than
anything from the live session view.

## Manager UI (Today view)

Unchanged from v1's pill/button split — **pill = state** (passive,
non-tappable: Ready for Review / Reviewed / Rejected), **button = action
needed** (the card's existing bottom slot: olive "Review" opens the
Accept/Reject screen above when there's something to do, muted-grey
"Review" opens the plain read-only `TaskListReviewView.tsx` once
`status` reads "reviewed" or the list never required review at all).

## Owner-facing pacing report

New in v2 — `app/(console)/console/reports`'s "Review Pacing" tab
(owner-only, hidden entirely for a plain manager), `GET
/api/reports/review-pacing`. Shown per submitted review: list, date,
reviewer, task count, whole-review elapsed time, and the fastest gap
between consecutive per-task decisions, flagged (red pill) when that gap
is suspiciously short. Framed to owners explicitly as **a tell for the
worst offenders, not proof of engagement** — a manager who walks away
mid-review and blasts through on return still reads as "spent N minutes,"
which looks fine and means nothing; the per-task gap is the sharper
signal, since a real look takes real seconds and a cluster of
near-identical timestamps doesn't. The 5-second flag threshold
(`SUSPICIOUSLY_FAST_GAP_SECONDS` in the route file) is a hardcoded,
clearly-provisional placeholder — the original spec explicitly wants real
usage data before this becomes a tunable setting, not a guessed number
shipped as a real control.

## Needs Rework (employee recovery surface)

New in v2 — `components/NeedsReworkSection.tsx`, rendered at the very top
of `components/TasksView.tsx`, above the date navigator and today's own
lists (deliberately NOT woven into them — a rejected task is tied to its
**original** date, not today's schedule). Fed by `GET
/api/task-rejections/open-for-me`: every OPEN rejection where the viewer
was the original performer, any date. Red rows (passive — "something's
wrong"), each with one blue "Redo" button (blue being this app's one
color for "this needs action").

**Redo doesn't open a special pinned-date modal.** It calls
`setSelectedDate(rejection.date)` — jumping `DateNav` straight to that
task's original date — and lets the existing back-entry rendering do the
rest: a "rejected" `TaskLog` already falls through to the exact same
pending-task UI as a fresh task on `TaskRow.tsx`/`TaskCard.tsx` (see
"Employee UI" below), which on a past date is already in back-entry mode.
This was a deliberate simplification over building a parallel
fixed-date completion path — it reuses 100% of the already-correct
`selectedDate`-driven machinery (which is threaded through dozens of
handlers in `TasksView.tsx`) instead of forking it, and arguably reads
better anyway: the employee sees that whole day's context, not one task
isolated in a modal.

Manager/owner sees a lighter analogue — a plain count line ("N tasks
across the team need rework") sourced from `GET
/api/task-rejections/open-count`. **v1 scope trim**: informational only,
no drill-down/deep-link into which specific list(s) yet — revisit if this
proves genuinely useful and someone wants to click through.

## Acknowledgment (performer feedback inbox)

`NeedsReworkSection` doubles as the performer's feedback inbox. A rejection
used to vanish silently the moment ANYONE redid the task, and a manager's
note on an *accepted* task was never shown to the performer at all. Now
`GET /api/task-rejections/open-for-me` (name kept, scope widened) returns
three entry kinds, all for work the caller originally performed:

- `rework` — open rejection; blue **Redo** (unchanged).
- `redone` — rejection resolved by SOMEONE ELSE (redo or marked missed);
  shows "Redone by X" until the performer taps **Acknowledge**. A rejection
  the performer resolved themselves never needs one.
- `note` — a manager's note on an accepted task (`TaskListReview.taskReviews[].note`),
  until acknowledged.

`POST /api/task-feedback/acknowledge` (`{ kind: "rejection", id }` or
`{ kind: "note", taskListId, taskId, date }`) stamps `acknowledgedAt`/
`acknowledgedByUserId` on `TaskRejection` or on the matching `taskReviews`
entry; performer-only (404 otherwise). A re-review overwrites `taskReviews`,
so a fresh note needs a fresh acknowledgment. Unacknowledged `redone`/`note`
rows only surface for 14 days (`FEEDBACK_LOOKBACK_DAYS`) — this also bounds
the one-time surfacing of pre-existing history, since rows written before
this feature have no `acknowledgedAt`. The manager open-count is unchanged
(open rejections only).

## Employee UI

Unchanged from v1 — a rejected task reuses the exact same "pending" render
block as a fresh/never-logged task on both `TaskRow.tsx` and
`TaskCard.tsx`, with a small red "Rejected — needs rework" note banner
above the normal Start/back-entry controls, sourced from
`TaskLogEntry.rejectionNote` (denormalized by `GET /api/task-logs` from
the matching open `TaskRejection`).

## Notifications

Unchanged from v1 — see `CLAUDE.md`'s "Notifications" section's "Task
rejected alerts." Fires once per rejected entry during the batch submit
(`lib/task-rejections.ts`'s `applyRejection`, called in a loop from
`POST /api/task-list-reviews`'s submit handler), targeted at the original
performer + that list/date's pre-assigned shift lead, never a broadcast.
Exempt from the missed-list sweep (`app/api/cron/check-missed-lists`
explicitly excludes any task currently `state: "rejected"`).

## Deliberately out of scope for v2

- **A manual `PATCH /api/task-rejections/[id]` resolve endpoint** — not
  built. Every realistic path a rejected task takes (redone to `done`, or
  given up on and marked `missed` through the normal employee UI) already
  auto-resolves the `TaskRejection` via the `app/api/task-logs` write
  paths.
- **Manager/list filter UI on the owner-facing pacing report** — the API
  route accepts `userId`/`taskListId` already; the console tab doesn't
  expose them yet (date range only).
- **Deep-linking from the manager's "N tasks need rework" count** into
  the specific list(s) — count-only for v1.
- **Employee-facing history of past rejections** on a task beyond the
  current open one, and the CSV/PDF export's own column layout for the
  new review-annotation fields — both same as v1's own scope cuts.

## Open questions

- **Pacing-flag threshold** — 5 seconds is a guess, not tuned against real
  review timestamps yet.
- **Owner escalation on a rejection sitting open a long time** — no
  escalation path exists (unlike the missed-list alert's manager-wide
  notification). Worth revisiting once there's evidence rejections go
  unaddressed for a while, not before.

## Depends on

[`task-lists-api.md`](../api/task-lists-api.md) — `TaskList`/`TaskLog`/
`TaskDefinition` schemas. [`task-lists.md`](task-lists.md) — session vs.
direct-tap completion paths, both of which already needed
`isTaskListFullyResolved` generalized. [`reports.md`](reports.md) —
`computeCurrentStreak`'s done-log walk (unaffected, just fed a new
non-done state), and the Logs tab this extends.
[`shift-lead-preassignment.md`](shift-lead-preassignment.md) —
`TaskListSession.assignedUserId`, the second notification recipient.
[`tasklist-review.md`](tasklist-review.md) — the pre-existing, unrelated
read-only "Review" button this feature's button slot shares.
[`nfc.md`](nfc.md) — `lib/native/nfc-scan.ts`'s `scanNfcTag()`, reused
directly for the presence-verification tap. `task-completion-photo.md` —
the original "manager review of the completion photo" open item this
feature (and `tasklist-review.md` before it) resolves. `notifications.md`
— the `task_rejected` push, the first alert type in this app targeted at
specific users rather than a role-based query.
