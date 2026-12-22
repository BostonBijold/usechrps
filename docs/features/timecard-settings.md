> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Timecard Settings & Weekly Schedule

**Status: BUILT (Phase 1 + 2 + 3's code — Phase 3's QStash schedule still
needs one manual production setup step, see "Setting it up" below).**

## Why (the manager's problem)

Timesheet (`docs/features/timesheet.md`) gives every company member with a
`locationId` an ungated punch clock the moment `Company.timeTrackingEnabled`
is on — there was no way to say "this specific person shouldn't punch a
clock" (a salaried manager, say), no reference for what someone is actually
paid, and no concept of an expected shift at all. This feature adds three
things, built incrementally:

1. Per-employee timecard access control (`User.timecardEnabled`).
2. A manager's own $/hr reference per employee (`User.hourlyRate`,
   display-only — never payroll math).
3. A simple, static weekly recurring shift pattern per employee
   (`User.weeklySchedule`) — deliberately the *easiest* scheduling case:
   same days, same times, every week. No per-week overrides, no
   date-range exceptions, no PTO, no multiple shifts per day, no
   overnight shifts.

## What this is not

- **Not a scheduling system with exceptions.** A schedule is one static
  weekly pattern. Swapping a shift for one specific week, calling out
  sick, or a manager building next week's roster from scratch are all out
  of scope.
- **Not a payroll calculator.** `hourlyRate` never touches
  `lib/timesheet.ts`'s regular/overtime math, the CSV export, or any
  computed pay figure — same "not a payroll calculator" posture as
  Timesheet itself.
- **Not overnight-shift aware.** `endTime` must be later than `startTime`
  on the same day. A shift crossing midnight isn't representable yet.

## Data model

### `models/User.ts`

```ts
User {
  // ...
  timecardEnabled: boolean;   // default true — preserves pre-feature behavior
  hourlyRate: number | null;  // default null, $/hr, display-only
  weeklySchedule: [{
    weekday: number;   // 0=Sun..6=Sat
    startTime: string; // "HH:MM", 24h
    endTime: string;   // "HH:MM", 24h, same-day after startTime
  }];                  // default [], at most one entry per weekday
}
```

`timecardEnabled` defaults `true` so every existing employee/manager keeps
today's zero-gating clock-in behavior; a manager explicitly flips it off.
`hourlyRate` is sensitive — see "API" below. `weeklySchedule` is embedded
directly on `User` (not a new top-level collection), same convention as
`jobTags: string[]` — it's small (at most 7 entries), always
wholesale-replaced by one manager PATCH, and never independently
created/queried the way `TaskLog` rows are.

`lib/weekly-schedule.ts` holds the shared logic:
`validateWeeklySchedule` (HH:MM format, `endTime` after `startTime`,
at most one entry per weekday — the server-side source of truth, called
from `PATCH /api/team/[userId]`), `weeklyScheduledMinutesTotal`,
`scheduledEntryForWeekday`, and `summarizeWeeklySchedule` (a one-line
display string — "Mon–Fri 9a–5p" / "3 days/wk" / "—" — used by the Admin
Console's `TeamTable.tsx`).

## Clock-route gating

`lib/timesheet.ts`'s `clockAction` checks `User.timecardEnabled` **before**
`assertClockNfcVerified`, so a disabled employee gets a clear
`TimecardDisabledError` (`403`, "Timecard access is off for your
account — ask a manager to turn it on.") regardless of which tag they
scanned — a confusing "wrong tag" error would be misleading here.
`POST /api/timelogs/clock` maps this to `403`.

A disabled employee is **not** filtered out of `buildTimesheet`'s roster
query — their earlier-in-week hours (from before they were disabled)
still show on the weekly rollup and export; `ManageTimesheetView.tsx` and
`components/console/ConsoleTimesheetView.tsx` instead render a small
"Off" pill next to their name.

## API

### `PATCH /api/team/[userId]`

Gained three more independently-optional body fields alongside the
pre-existing `role`/`locationId`/`jobTags`:

```ts
{ timecardEnabled?: boolean; hourlyRate?: number | null; weeklySchedule?: WeeklyScheduleEntry[] }
```

`hourlyRate` validated `null` or a non-negative finite number.
`weeklySchedule` validated via `validateWeeklySchedule` (`400` on
failure — the client-side check in `WeeklyScheduleEditorPanel.tsx` is
only for instant feedback, never the source of truth). Any manager may
set these for a teammate they can otherwise see — no extra
location-visibility gate the way `locationId` reassignment has, since
these don't change who administers what (the existing "only an owner may
touch a fellow owner/developer row" guard still applies to the whole
request regardless of which fields are present).

### `GET /api/team`

`timecardEnabled` and `weeklySchedule` are always included (same
"additive, safe for everyone" convention as `locationId`/`jobTags`) — a
restaurant schedule is conventionally shared/posted, and `timecardEnabled`
isn't sensitive. **`hourlyRate` is sensitive** and is projected — and
included in the response — only when the *requesting* session's role is
manager-or-above; an employee's own response has no `hourlyRate` key at
all on any row, including their own. No rate self-view in this pass.

### `GET /api/timesheet` / `GET /api/timesheet/export` / `GET /api/timesheet/me`

All three now select `weeklySchedule` alongside `name`/`timecardEnabled`
and pass it into `buildTimesheet`, so every consumer of that function
(the manager rollup, the CSV export, and the employee's own "My Hours")
gets `scheduledHours`/`scheduledStartTime`/`scheduledEndTime` for free
from one shared implementation.

## Scheduled vs. actual — `lib/timesheet.ts`

`buildTimesheet`'s `users` param widened to accept each user's
`weeklySchedule`. Per user, per week:

- **`TimesheetWeek.scheduledHours`** — the user's current static weekly
  total (`weeklyScheduledMinutesTotal`), the **same figure for every
  week** in the requested range, since this pass has no per-week
  overrides or history. A *past* week's `scheduledHours` reflects
  *today's* schedule, not whatever it may have been back then — there's
  nothing to reconstruct from.
- **`TimesheetDay.scheduledStartTime` / `scheduledEndTime`** — the
  matching `weeklySchedule` entry for that date's weekday, attached only
  to a date that already has at least one punch (`TimesheetDay` is
  punch-driven, not a synthesized full 7-day calendar). A day the user
  was scheduled but never punched in for isn't represented in this array
  at all — closing that gap is Phase 3's job (see "Build order" below),
  not this report's.

`lib/timesheet-export-format.ts`'s CSV gained a trailing `Scheduled
Hours` column (least disruptive position for any existing consumer):

```csv
Employee,Email,Week Start,Week End,Regular Hours,Overtime Hours,Scheduled Hours
Maria Robertson,maria@company.com,2026-09-07,2026-09-13,36.00,4.50,40.00
```

## UI

### Manager editing — `components/team-panels/`

Three standalone panels, mirroring `components/task-panels/`'s existing
composition idiom — each panel owns its own presentation, the parent
sheet/drawer owns data + the PATCH call:

- `TimecardAccessTogglePanel.tsx` — on/off switch.
- `HourlyRatePanel.tsx` — a `$___/hr` number input, save-on-blur.
- `WeeklyScheduleEditorPanel.tsx` — the schedule editor. Two modes:
  - **Simple** (default) — one start/end time pair + 7 weekday toggle
    pills. This directly *is* "same shift every week," the feature's
    target case — no separate "apply to all days" step needed.
  - **Advanced** (a "Different times per day →" link) — 7 independently
    editable rows, for a genuinely varying schedule.
  - Initial mode is inferred from the incoming data (uniform times across
    every entry → simple; anything else → advanced).
  - One explicit "Save Schedule" button (unlike the other two panels'
    save-on-blur) — a schedule is several fields applied atomically.
  - Client-side validation via the same `validateWeeklySchedule` the
    server uses, for instant feedback before the round-trip.

`lib/client/use-team-member-settings.ts` is the shared hook behind all
three panels (`updateTimecardEnabled`/`updateHourlyRate`/
`updateWeeklySchedule`, each a thin `PATCH /api/team/[userId]` wrapper
with shared `saving`/`error` state).

**Console-only**: `components/console/TeamMemberDrawer.tsx` (a centered
modal, not a table-cell edit — a 7-row schedule editor doesn't fit a
`TeamTable.tsx` cell) composes all three panels, opened from a
"Timecard" + "Schedule" column pair on `TeamTable.tsx` (both only
rendered when `timeTrackingEnabled`, fetched by
`app/(console)/console/team/page.tsx` — `ConsoleShell`/`layout.tsx`
already reads this flag for the sidebar but doesn't thread it into page
content, so the team page reads it again itself, same "duplicate small
read across a page/layout boundary" tradeoff this codebase already
accepts elsewhere). The Schedule column shows `summarizeWeeklySchedule`'s
one-line summary next to a small pencil glyph (clarifying the whole cell
is tappable, not just decorative text); every console viewer is already
an owner (the page's own gate), so there's no owner/developer-row
restriction on opening the drawer.

Editing a teammate's timecard access, hourly rate, or weekly schedule is
Admin Console-only — mobile originally also had a
`components/TimecardSettingsSheet.tsx` bottom sheet (reached from
`components/TeamMemberActionSheet.tsx`'s "Timecard & Schedule →" row),
removed in a later pass so this settings surface lives in exactly one
place rather than two independently-maintained copies of the same three
panels. `components/TeamMemberActionSheet.tsx` is now just Change
Role/Remove from Team, same as before this feature existed.

### Employee self-view — `components/MyScheduleSection.tsx`

Every role sees their own `weeklySchedule` (read-only, no edit
affordance at all) in two places, both gated on
`Company.timeTrackingEnabled`:

- The Team page (`components/TeamView.tsx`, above the company-wide
  roster) — derived directly from the already-fetched `GET /api/team`
  response (`team.find(m => m._id === currentUserId)`), no new fetch or
  endpoint. Always fully expanded here (`collapsible` omitted).
- The Timesheet tab (`components/TimesheetTabView.tsx`, via
  `components/MyTimesheetSection.tsx`, above the "My Hours" card) — fed
  by the `weeklySchedule` field `GET /api/timesheet/me` now also returns
  alongside `weeks`, so no second fetch is needed. Rendered with
  `collapsible` set: a tappable header shows `summarizeWeeklySchedule`'s
  one-line summary and a chevron, defaulting closed, since this page
  already has a Clock In/Out button and My Hours competing for the same
  screen — expanding it reveals the same per-day list the Team page shows
  fully expanded.

### Manager rollup — scheduled-hours surfaced

`ManageTimesheetView.tsx` (mobile) and
`components/console/ConsoleTimesheetView.tsx` (console) both show a
week's `scheduledHours` next to regular/overtime, and each day's
scheduled start/end next to its actual punches, when present.
`MyTimesheetSection.tsx` (the employee's own "My Hours," fed by the same
`GET /api/timesheet/me`) gets the identical treatment for consistency.

## Build order

Three phases, each independently shippable:

- **Phase 1 (built)** — `timecardEnabled` + `hourlyRate`: clock-route
  gating, manager settings UI (no schedule concept yet).
- **Phase 2 (built)** — `weeklySchedule`: model, validation, editor UI,
  employee self-view, scheduled-vs-actual threaded into the weekly
  rollup/CSV/self-view.
- **Phase 3 (code built; QStash schedule not yet registered in
  production, see "Setting it up" below)** — a missed-clock-in alert
  sweep. Alerts managers when a scheduled employee hasn't clocked in
  shortly after their scheduled start — the piece that actually surfaces
  "scheduled but never punched in," the gap `TimesheetDay`'s punch-driven
  shape deliberately leaves open in Phase 2 (see "Scheduled vs. actual"
  above).

### Phase 3 detail

- **`Company.missedClockInGraceMinutes`** — minutes past a scheduled
  shift start before the sweep alerts, same nullable-means-off convention
  as `missedAlertGraceMinutes`, default `15`. Manager-editable from
  Company Settings' new "Missed Clock-In Alert Timing" card, shown only
  when `timeTrackingEnabled` is on (mirroring the existing "Missed Alert
  Timing" card's structure exactly — toggle, minutes input, and a note
  that it reuses `missedAlertIncludeOwner` rather than a second
  include-owner switch).
- **`models/MissedClockInAlert.ts`** — the dedup row, mirroring
  `MissedListAlert` exactly: `{ companyId, locationId, userId, date,
  sentAt }`, unique index on `{companyId, userId, date}`.
- **`lib/notifications.ts`'s `sendMissedClockInAlert`** — reuses the
  module's existing internal `sendPushToUsers` fan-out, same
  manager(+owner) targeting as `sendMissedListAlert`.
- **`app/api/cron/check-missed-clockins/route.ts`** — the sweep itself,
  structurally identical to `check-missed-lists`: QStash-signature-only
  auth, per qualifying company (`timeTrackingEnabled`,
  `notificationsEnabled`, `timezone` set, grace minutes not `null`) →
  per active location → every `timecardEnabled` user with a
  `weeklySchedule` entry for today's weekday. For each: once
  `now >= scheduledStart + grace` (via `lib/task-list-window.ts`'s
  existing `isPastGraceWindow`), checks for any `TimeLog` with a
  `clockInAt` falling on today (company-local, via `lib/timesheet.ts`'s
  `dateInZone`, over a cheap 36-hour lookback window) — none found writes
  the dedup row **then** sends the push (write-then-send, same ordering
  as `check-missed-lists`).
- **Scheduling** — a separate QStash schedule from the missed-list
  sweep's (not folded into that route's invocation), same `*/5 * * * *`
  cadence. Kept independent so one sweep's slowdown/bug can't affect the
  other; QStash's free-tier schedule cap has headroom for one more shared
  schedule (this needs exactly one, not one per employee).

## Setting it up

Phase 3's cron route is deployed but has **no QStash schedule pointed at
it yet** — same one-time, manual step `docs/features/notifications.md`'s
"Setting it up" section describes for `check-missed-lists`
(`scd_78Le9ufNBjK2MwErCFtrNz4nsfXH`). Before creating this schedule,
confirm the actual current production origin — that doc's own "Setting it
up" section (`https://chrps.vercel.app/api/cron/check-missed-lists`) and
`lib/qstash-schedules.ts`'s `PRODUCTION_ORIGIN` constant
(`https://www.chrps.app`) disagree, so don't assume either is still
correct without checking. Once confirmed:

```
POST {QSTASH_URL}/v2/schedules
Authorization: Bearer {QSTASH_TOKEN}
{
  "destination": "https://<confirmed-production-origin>/api/cron/check-missed-clockins",
  "cron": "*/5 * * * *"
}
```

Record the returned schedule id here once created, same convention as
`check-missed-lists`'s own id. `middleware.ts`'s route matcher already
excludes the whole `api/cron` prefix (not a per-route list), so this new
route needs no middleware change — confirmed by inspection, not
guessed, given `docs/features/notifications.md`'s own "Gotcha" about a
QStash schedule getting auto-paused after consecutive 401s when this
exclusion was still missing for `check-missed-lists`.

## Depends on

[`features/timesheet.md`](timesheet.md) — the punch clock, weekly
rollup (`lib/timesheet.ts`'s `buildTimesheet`), CSV export, and
`Company.timeTrackingEnabled` gate this feature builds directly on top
of; every route/component here reuses that feature's existing shapes
rather than introducing parallel ones.
[`features/team-invites.md`](team-invites.md) — the Team page
(`components/TeamView.tsx`) and `PATCH /api/team/[userId]` this feature
extends.
[`features/admin-console.md`](admin-console.md) — the Team & Access
table (`components/console/TeamTable.tsx`) this feature adds two columns
to.
