> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Task-list visibility by job tag

**Status: BUILT.**

The piece [`notification-job-tag-targeting.md`](notification-job-tag-targeting.md)
deliberately left out and [`locations.md`](locations.md#job-tags) flagged as
"still unbuilt": a `TaskList` can now be scoped so only employees carrying a
matching `JobTag` see it on the Tasks page at all, instead of a tag being
pure display metadata. A manager can, for example, keep a "Bar Opening"
list visible only to teammates tagged Bartender, so a server or cook never
sees a checklist that isn't theirs to run.

This is the visibility-only half of the tag work — the mirror image of
`notification-job-tag-targeting.md`'s `notifyTags` (who gets pushed to).
The two fields are independent: a list's push audience and its on-screen
visibility can be configured differently, though in practice a manager will
usually set them to the same tags.

## Data model change

- **`TaskList.visibleToJobTags: string[]`** (`models/TaskList.ts`, default
  `[]`) — job-tag values from the company `JobTag` catalog, matched by name
  (same string-not-ref convention as `notifyTags`/`User.jobTags`). **Empty
  = visible to everyone**, i.e. pre-existing behavior, unchanged. Non-empty
  = an employee only sees this list if their own `User.jobTags` intersects
  this array (any overlap).

## Who the gate applies to

**Employees only.** A `manager`/`owner`/`developer` always sees every
active list at their location(s) regardless of `visibleToJobTags` — same
"administers everything" rule every other manager-or-above surface in this
app already follows (`lib/roles.ts`'s `isManagerOrAbove`). This was a
deliberate product decision, not an oversight: gating managers out of a
list they're responsible for running/reviewing would remove their ability
to do their job, and there's no in-app path for an ungated manager to
un-hide a list they can no longer see. An employee with zero `jobTags`
never matches a tag-scoped list, by construction — same "line cooks only
see their own list" reasoning `notifyTags` already documents.

`lib/task-visibility.ts`'s `isTaskListVisibleToUser(taskList, role,
userJobTags)` is the single gate function — pure, synchronous, no DB
access — called everywhere a list of `TaskList` documents is turned into
what an employee actually sees:

- **`app/(app)/tasks/page.tsx`** — the Tasks page's own SSR load. An
  employee's `jobTags` are fetched (one extra `User.findById` projection,
  skipped entirely for manager/owner/developer) and every list is filtered
  before its tasks/logs/sessions are even queried, so a hidden list's tasks
  never reach the page at all.
- **`GET /api/task-lists`** — the same gate, same reasoning. This route
  backs two other surfaces an employee's own `jobTags` should apply to
  identically:
  - The **offline SQLite mirror** (`lib/offline-sync.ts`'s `pullSync`) —
    without this, an employee going offline would see every list the cache
    downloaded, regardless of tag, defeating the feature the moment the
    device loses signal.
  - The **Reports Logs tab** — an employee's own historical log list. A
    known, accepted side effect: if a list's `visibleToJobTags` changes
    (or an employee's own tags change) such that a list they previously
    completed tasks in is no longer visible to them, that list's name also
    stops resolving in their own past Logs entries going forward. Treated
    the same as a soft-deleted list's history staying queryable but
    unlisted — a narrow, low-stakes gap, not a bug.
- **`GET /api/task-lists/start-next`** — the FAB's "is there a next task to
  nudge toward" check. Filtered the same way so the nudge never points an
  employee at a list they can't see.

**Not gated**, by design: `app/api/cron/check-missed-lists` (the missed-list
alert sweep) and `app/api/cron/task-list-reminder` (start-time reminders).
Both stay exactly as `notifyTags`/role-based targeting already defined them
— an escalation to managers, or a reminder to whoever `notifyTags`
resolves to — independent of whether the eventual completer can currently
see the list. A tag-gated list still needs to get done and still needs its
reminders/escalations to fire on schedule.

**Not enforced at the write path.** Same house convention as the existing
`scheduledDays`/`isTaskVisibleOn` day-of-week gate (see
`lib/task-visibility.ts`'s own comment) — this only gates what renders,
never what `POST`/`PATCH /api/task-logs` will accept. An employee who
somehow already has a task id for a list they can't see (e.g. a stale
client) can still complete it; nothing new is exposed by this, since the
same is already true of a day-of-week-hidden task today.

## UI

`components/console/TaskListsPane.tsx`'s `VisibleToJobTagsPicker` — same
chip-picker UI as `NotifyTagsPicker` (both now share a `JobTagChipPicker`
base), placed directly below it in both the create form and each list's
inline edit form. No tags selected shows "Visible to · everyone (default)";
one or more selected shows the tag chips with each one's live `userCount`.
If every currently-selected tag has zero holders, a warning renders below:
"No teammate currently holds a selected tag — this list would be invisible
to every employee." The collapsed list row appends `· visible to <tags>`
to its summary line when non-empty, alongside the existing `· notifies
<tags>`/`· review required` suffixes.

Console-only, same as `notifyTags` — no mobile assignment UI
(`TaskListEditView.tsx` on mobile has no picker for either field). A
manager configures both a list's notification audience and its visibility
from the Admin Console's Task Management page.

## JobTag rename/archive cascade

`lib/job-tags.ts`'s `renameJobTag`/`archiveJobTag` — already cascaded into
`TaskList.notifyTags` — now also cascade into `TaskList.visibleToJobTags`
the same way: a rename rewrites the old name to the new one in place, an
archive strips the tag via `$pull`. Without this, an archived tag could
strand a list's `visibleToJobTags` pointed at a name no `User.jobTags`
entry can ever hold again — worse here than for `notifyTags`, since that
would leave the list permanently invisible to every employee rather than
merely silent.

## Depends on

[`locations.md`](locations.md#job-tags) — the `JobTag` catalog and
`User.jobTags` this reads. [`notification-job-tag-targeting.md`](notification-job-tag-targeting.md) —
the sibling spec this mirrors structurally (same catalog, same
rename/archive cascade pattern, same chip-picker UI), while staying
functionally independent (a list's push audience and its visibility are
two separate fields, set independently).
