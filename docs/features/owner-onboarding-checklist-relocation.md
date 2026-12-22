**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Owner Onboarding — Move Checklist Setup Out of the Wizard

**STATUS: BUILT.**

## Purpose & scope

Changes [`owner-onboarding.md`](owner-onboarding.md)'s old Step 3
("Checklists"). Before this, the wizard silently ran
`seedDefaultTaskLists`/`ensureAnytimeTaskList` before that step loaded,
then showed all four seeded lists with toggles to turn any off and adjust
`startTime`/`scheduledDays`, before the owner ever saw a real Tasks page.
In practice this was confusing — a brand-new owner was looking at
fabricated data before they understood what the product even does.

This removes that step from the wizard entirely, and removes the
automatic seed call that ran ahead of it. A first-time owner finishing
the wizard now lands on a genuinely empty Tasks page. From there, two
explicit buttons let them either start from scratch or opt into the same
seeded lists as before — reusing the exact same review/toggle screen
that used to be wizard Step 3, just relocated and reached by choice
instead of by default.

## Wizard changes

`components/OnboardingWizardView.tsx` drops from six steps to five:

| Step | What it edits |
|---|---|
| 1. Company | `companyName`, `industry`, `timezone` |
| 2. Location | this location's `name`, `address` |
| ~~3. Checklists~~ | **removed** |
| 3. Alerts (was 4) | `notificationsEnabled`, `missedAlertGraceMinutes`, `missedAlertIncludeOwner` |
| 4. Invite (was 5) | generate a team invite link/short code |
| 5. Done (was 6) | mark the wizard finished |

`app/(app)/onboarding/page.tsx` no longer calls `seedDefaultTaskLists`/
`ensureAnytimeTaskList` ahead of the old Step 3 — that call, and the
`TaskList` query that fed the step's initial state, are removed from the
wizard's code path outright, not just skipped conditionally. Nothing
else about the wizard's trigger conditions
([`owner-onboarding.md`](owner-onboarding.md)'s "Trigger" section)
changes. The final "Done" step's copy was adjusted to stop implying
checklists are already set up ("Your company and location are ready to
go — next you'll set up your first checklists" instead of "...and
checklists are ready to go").

## Tasks page changes

`app/(app)/tasks/page.tsx` used to redirect a brand-new owner straight
into the wizard, and separately seed default lists unconditionally on
first load for every other case (an already-onboarded owner's other
locations, a manager, an employee — see the pre-existing "First-time
seeds — per LOCATION" comment this replaced). With the wizard's own seed
call gone, a first-time owner finishing it now hits `app/(app)/tasks/page.tsx`
with zero `TaskList` documents and no seed call has ever run for them —
which is really the same "zero-TaskList location" case every other role
could already hit, just reached by a new path.

**Resolved during implementation** (the original spec draft only talked
about "a brand-new owner"): this empty-state view isn't owner-specific —
it applies to *any* manager-or-above landing on a zero-`TaskList`
location, matching the pre-existing seed call's own role-agnostic scope.
An **employee** hitting the same zero-`TaskList` case keeps the *old*
silent-auto-seed behavior instead (`seedDefaultTaskLists` +
`ensureAnytimeTaskList` still fire unconditionally for that one case) —
there's no list-creation UI an employee is allowed to use
(`TaskList` create/rename/schedule/delete are manager-only server-side,
see `CLAUDE.md`'s "Task Lists"), so showing them a "Create Task List" /
"Use Recommended Setup" choice would be a dead end.

For the manager-or-above empty state, the Tasks page renders
`components/TasksEmptyState.tsx` instead of the normal `TasksView` (a
much cheaper render too — none of `TasksView`'s heavy per-list/per-task
data fetching runs, since there's nothing yet to fetch). Two entry
points:

- **"Create Task List"** → `/tasks/manage?addTaskList=1`. No seed call
  fires on this path, ever. `?addTaskList=1` auto-opens the existing
  "+ Add Task List" sheet (`components/AddTaskListSheet.tsx`, already
  used by `components/ManageTasksView.tsx`'s own "+ Add Task List"
  button) the moment Manage Task Lists loads — a new `autoAddTaskList`
  prop on `ManageTasksView`, same "consume a one-shot query param in a
  `useEffect`, then `router.replace` it away" convention
  `components/TasksView.tsx`'s `autoAddTask`/`autoStartNext` already use.
- **"Use Recommended Setup"** → `/tasks/setup-checklists`
  (`app/(app)/tasks/setup-checklists/page.tsx`, manager-or-above gated).
  Runs the exact same seed call the wizard used to run ahead of its old
  Step 3 (`seedDefaultTaskLists`/`ensureAnytimeTaskList`, idempotent —
  a no-op if lists already exist), then renders
  `components/ChecklistSetupReviewView.tsx` — all four seeded lists
  shown with toggles to turn any off, and `startTime`/`scheduledDays`
  adjustable, unchanged from the old Step 3's behavior and its existing
  "toggle off then back on before continuing is a no-op" rule (still
  only ever calls `DELETE /api/task-lists/[taskListId]` for a list whose
  *final* state, at Continue-time, is off).

Both paths converge on the same destination: `/tasks/manage` (Manage
Task Lists), populated with whatever lists exist at that point (none,
for the "Create" path until the manager adds one; the seeded set minus
whatever they toggled off, for the "Use Recommended Setup" path).
`ChecklistSetupReviewView`'s own "Continue" button calls
`router.replace("/tasks/manage")` once its PATCH/DELETE calls resolve.

This empty-state view only applies while the location has zero
`TaskList` documents. Once at least one list exists (either path), the
Tasks page reverts to its normal populated view on the next load — the
two-button choice never reappears for that location, since the branch
that renders it is gated on `taskListCount === 0`.

## New files

- `components/TasksEmptyState.tsx` — the two-button empty state, a plain
  (non-`"use client"`) component since it's just `Header` + two
  `next/link`s, no interactivity of its own.
- `app/(app)/tasks/setup-checklists/page.tsx` — seeds (if needed), fetches
  the current `TaskList`s, renders the review screen.
- `components/ChecklistSetupReviewView.tsx` — the relocated old-Step-3
  UI and its PATCH/DELETE save logic, adapted from a wizard step (index
  into a shared multi-step `goNext`) into a standalone page with its own
  `Header`/back-link and a single "Continue" button.

## Open questions / deferred (resolved during implementation)

The original spec draft raised three open questions; all three were
resolved during implementation:

- **Copy** — "Use Recommended Setup" / "Create Task List" were kept
  as-is; no better copy surfaced during implementation.
- **Whether the relocated review/toggle screen is a real route or a
  modal** — a real route (`/tasks/setup-checklists`), not a modal. It
  needs its own server-side data load (seed-if-needed, then fetch the
  resulting `TaskList`s) the way every other manager screen in this app
  works, and a modal would have meant either duplicating that data flow
  client-side or awkwardly layering a client fetch on top of a
  server-rendered parent.
- **Whether "Create Task List" needs to stay reachable later** (e.g. a
  location that chose "Use Recommended Setup" and then deleted every
  seeded list) — yes, but nothing new was needed for it: once
  `taskListCount` is back to zero for any reason, the same
  `app/(app)/tasks/page.tsx` branch that showed the empty state the
  first time shows it again. This isn't a one-shot "only ever the very
  first visit" gate — it's a live `taskListCount === 0` check on every
  load.

## Depends on

[`owner-onboarding.md`](owner-onboarding.md) for the wizard's other
steps and trigger conditions, unchanged by this doc except for the step
list itself. [`task-lists.md`](task-lists.md) for the Manage Task Lists
screen both paths land on, and for why list create/rename/schedule/delete
staying manager-only server-side is what rules out this empty state ever
showing to a plain employee.
