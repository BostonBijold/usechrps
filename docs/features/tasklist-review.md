> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Tasklist Review

**Status: BUILT.** A manager/owner-facing "Review Task List" button on any
finished task list — today's or any past date — opens a read-only,
receipt-style view of exactly what happened: which person completed each
task, any completion photo they attached, and any form answers they locked
in. This is the manager-facing surface that closes the open question left
dangling in [`task-completion-photo.md`](task-completion-photo.md) and
[`task-completion-instructions.md`](task-completion-instructions.md): "a
manager review surface for the captured photo is not built."

**Depends on:** [Task Completion — Required Photo](task-completion-photo.md)
(`TaskLog.photoUrl`), form tasks' `TaskLog.formData` (see
[task-lists-api.md](task-lists-api.md)), `GET /api/task-logs/history`
([reports.md](reports.md)), and the existing session summary ("receipt")
screen in `TaskListSessionView.tsx` ([timer.md](timer.md)) as the visual
reference point.

## Scope

- **Any date, not just today.** Reachable for any day a task list shows as
  complete — the `< Today >` date navigator already lets a manager step to
  a past date, and this button is deliberately not gated to `!isPastDate`
  the way the "✓ Done" session-time-range row is.
- **Completion photo only.** No side-by-side against the instruction-step
  reference photo — deferred, see "Open questions" below.
- **Role-gated to manager/owner** — enforced the same way every other
  role-scoped view in this app is: hidden client-side for anyone who isn't
  manager-or-above, and self-filtered server-side (see "Auth" below).
- **Shift-window AND anytime lists.** The open scope question from the
  original spec (whether standalone/anytime lists should get this too) is
  resolved: yes — `isComplete` is computed identically for both list
  shapes in `TaskListCard.tsx`, so the button appears wherever that
  boolean is true, with no special-casing needed.

## Entry point

A "Review Task List →" button on `TaskListCard.tsx`, rendered right below
the list's status row whenever `isComplete && canManage(userRole)` — for
every list shape (shift-window and anytime alike) and every date
(`isPastDate` or today). Tapping it opens `TaskListReviewView` as a
full-screen overlay on top of the current page; closing it just clears
local `reviewOpen` state, no navigation involved.

## Data source

`GET /api/task-logs/history?taskListId=<id>&startDate=<date>&endDate=<date>`
— the exact route the Reports "Logs" tab and compliance export already use
(see [reports.md](reports.md)). No `userId` is passed, matching the route's
existing default (manager/owner → company-wide for that list+date;
employee → silently narrowed to their own logs only, see "Auth" below).

**Deviation from the original spec:** the type this route returns —
`TaskLogHistoryEntry` — actually lives in `lib/task-log-history.ts`, not
`components/reports/shared.ts` as originally guessed (that file holds
Reports' chart/aggregate types, a different concern). It also *already*
carried `formData` **and** `formFields` (the field-definition/label join
the original spec assumed would need a client-side lookup against
`TasksView.tsx`'s in-memory task catalog) — both were added earlier for
`GET /api/task-logs/export`'s CSV/PDF rendering and just needed reuse here.
The only real gap was `photoUrl`, added to `TaskLogHistoryEntry` and its
`denormalizeTaskLogs()` mapping — same query, one more field pulled off a
document already being read. `TaskListReviewView.tsx` keeps its own local
mirror of this shape (`ReviewLogEntry`) rather than importing the
server-side type directly, matching `components/reports/LogsTab.tsx`'s
existing convention for the same route (that file avoids importing
`lib/task-log-history.ts` because it pulls in Mongoose models that have no
business in a client bundle).

**Auth, and a deviation from the original spec's assumption:**
`GET /api/task-logs/history` is not actually gated to manager-or-above with
a 403 the way `GET /api/task-logs/export` is (`isManagerOrAbove(role)` →
`403`) — the plain history route only requires a signed-in company user,
and instead *narrows* an employee's results to `performedByUserId: <self>`
(`buildTaskLogHistoryFilter` in `lib/task-log-history.ts`). That's a
pre-existing, intentional design for that route (an employee can already
review their own Logs tab history) and not something this feature loosens
further — a plain employee hitting this endpoint directly for a task list
they didn't work on themselves still only ever sees their own rows, never
a teammate's, so there's no new hole to close. The manager/owner-only gate
that matters for this feature is entirely client-side: the "Review Task
List" button itself only renders for `canManage(userRole)`.

## Review screen

`TaskListReviewView.tsx` — a small, presentational, read-only component,
visually modeled on `TaskListSessionView.tsx`'s summary/"receipt" screen
(same blue-backdrop full-screen treatment, same card/row shape) but
**not** a mode of that component: it has no timer ticks, no
visibility/focus polling, and never calls `ensureOpenSession`/
`recordSessionCompletion` — it only ever issues one `GET` and renders the
result.

**Header**: task list name, reviewed date, and — when available — a
start–finish time range. That range comes from the `session` prop
(`TaskListSessionSummary`) `TaskListCard` already holds for its own "✓
Done" row; `TaskListReviewView` receives it as a prop instead of issuing a
second fetch for the same data. When a list finished without a closed
session (every task done via its own row's button, no "Start Tasks" run),
the header just omits the range — same pre-existing gap the status row
already has.

**Per-task row**:
- Icon + task name, and a Done/Missed badge (`BADGE`/`LABEL` imported
  straight from `TaskRow.tsx`, not re-implemented).
- Done only: "Completed by: `<performedByName>`" + actual minutes, a
  completion photo thumbnail (tap → full-screen lightbox, same
  black-backdrop pattern `ManageChrpDetailSheet.tsx` already uses for tag
  photos) if `photoUrl` is set, form answers (label + formatted value,
  including the same out-of-range temperature highlighting `TaskRow.tsx`'s
  own read-only form view uses) if a form task, a note in quotes if
  present, and a "Back-entered" pill if `isBackEntry`.
- Missed: badge only — no completer/photo/answers, per the original
  spec's call that a missed task has nothing else to show.

## Open questions / deferred

- **Admin Console parity** — mobile-first for this pass, matching how
  every other console surface landed. Not built here.
- **Same-day redo** — `TaskLog` is unique per `{companyId, taskId, date}`,
  so a same-day redo already overwrites the previous attempt's
  photo/answers. The review can only ever show what's currently on the
  log, never a prior attempt. Pre-existing limit, unchanged by this
  feature.
- **Instruction-photo comparison** — still out of scope; the completion
  photo renders alone, with no side-by-side against the manager-authored
  instruction-step reference photo.

## Files

- `lib/task-log-history.ts` — `TaskLogHistoryEntry` gained `photoUrl`;
  `denormalizeTaskLogs()` now maps it from `TaskLog.photoUrl`. (The route
  file itself, `app/api/task-logs/history/route.ts`, needed no change — it
  already just returns whatever `denormalizeTaskLogs()` produces.)
- `components/TaskListCard.tsx` — new `reviewOpen` state, a manager/
  owner-gated "Review Task List" button (rendered whenever `isComplete`,
  regardless of `isPastDate` or list shape), and the `TaskListReviewView`
  mount point.
- `components/TaskListReviewView.tsx` — new, read-only, fetches
  `GET /api/task-logs/history` itself and renders the receipt.
