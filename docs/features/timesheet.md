> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Timesheet (NFC clock in/out)

**Status: BUILT.**

## Why (the owner's problem)

A manager needs employee hours in a shape their payroll provider (Gusto,
QuickBooks, ADP, whoever) can consume — regular hours and overtime hours,
per person, per week. Ch'rps doesn't calculate pay, withhold tax, or
replace the payroll provider; it answers one question reliably: **how
many hours did this person actually work this week**, backed by a
verified physical tap instead of a self-reported number.

This is deliberately the smallest version of "payroll time tracking" — no
pay codes beyond REG/OT, no PTO/sick, no approval workflow, no Gusto/QBO-
shaped transformers, no employee policy master. Phase 0: a punch clock
with a weekly rollup and one CSV.

## Design principles

1. **Hours are only counted while clocked in.** No lunch-deduction logic,
   no break state.
2. **A day may have multiple punch pairs.** Clock in → out → in → out all
   count as separate pairs; the day's total is the sum of every closed
   pair that date.
3. **NFC-gated, location-locked, one tap point.** Clocking in or out
   requires scanning the location's own clock tag — reusing the existing
   tag registry (`models/NfcTag.ts`, `docs/features/nfc.md`) exactly
   as-is, with a new bind target (`Location.clockTagUid`) rather than new
   NFC infrastructure.
4. **No approval workflow, no lock.** A punch is a punch. A manager can
   edit one after the fact (flagged, never silent) if someone forgets to
   clock out.
5. **Same rules for everyone.** No `classification`/`overtimeEligible`
   split — every clocked-in user gets the same regular/overtime math.
6. **One export: hours only.** `Employee, Email, Week Start, Week End,
   Regular Hours, Overtime Hours` — a manual-entry aid for whatever
   payroll provider the company uses, not a provider-shaped import file.
7. **Lives on its own "Timesheet" tab.** Originally a new section on the
   existing `/team` page rather than a new bottom-nav tab; later given its
   own always-on "Timesheet" tab (`/timesheet`) once the Team roster moved
   to a Profile card — see "UI — Timesheet tab" below.

## What this is not

- **Not a payroll calculator.** No gross pay, no tax, no direct-deposit.
- **Not PTO/sick/holiday tracking.**
- **Not an approval/lock workflow.** A week's hours are whatever the
  punches say, editable by a manager at any time.
- **Not multi-tag.** One clock tag per location — not a per-employee
  badge model.
- **Not provider-shaped CSVs.** One generic hours file.

## Data model

### `models/TimeLog.ts`

Grain: one document per punch **pair** (clock-in + its matching
clock-out), not per individual scan.

```ts
TimeLog {
  companyId,                 // plain String, same tenancy convention as everything else
  locationId,                // plain String — which location's tag was scanned
  userId,                    // who clocked in
  clockInAt: Date,
  clockOutAt: Date | null,   // null while the punch is still open
  clockInSource: "nfc",      // enum now, room to add "manual"/"web" later without a migration
  clockOutSource: "nfc" | null,
  editedByUserId: String | null,   // manager who last edited this row, if any
  editedAt: Date | null,
  createdAt,
}
```

Indexes: `{ companyId: 1, userId: 1, clockInAt: 1 }` (weekly rollup
query), `{ companyId: 1, userId: 1, clockOutAt: 1 }` partial index where
`clockOutAt: null` (fast "does this person have an open punch" check).

**Open-punch semantics**: a user has at most one `TimeLog` with
`clockOutAt: null` at a time, enforced at the application layer
(`lib/timesheet.ts`'s `clockAction`). A scan when the user has no open
punch creates a new `TimeLog` with `clockInAt: now`. A scan when they
have one open **for today** sets `clockOutAt: now` on it. See "Missing
punch handling" below for the case where the open punch is from a
previous calendar day.

### `models/Company.ts` — `workweekStartDay`

`0`–`6` (Sunday–Saturday), default `0`. Configurable per company, company-
wide (not per-location — see Open Questions). Drives which calendar days
group into one weekly-OT bucket (`lib/timesheet.ts`'s `buildTimesheet`).

### `models/Location.ts` — `clockTagUid`

`string | null` — the claimed UID this location's clock is bound to. Set
via `POST /api/locations/[id]/clock-tag` ("Set Clock Tag" on the Team
tab), which calls `claimNfcTag` exactly as every other bind target does —
a manager's first scan of a fresh tag claims it for their own
company+location AND binds it in the same request. **One tag per
location** — setting a new clock tag overwrites the old `clockTagUid`;
the old tag isn't auto-retired (a manager can retire it separately from
"Manage Ch'rps").

`lib/timesheet.ts`'s `assertClockNfcVerified(locationId, uid)` is what
makes clocking in/out "location-locked" AND "one tap point": it resolves
the scanned UID to its `NfcTag` registry row (404 if unrecognized, 409 if
not `status: "claimed"`), then requires the UID to equal
`Location.clockTagUid` for the scanning user's own location — not merely
"a tag claimed somewhere at this location." This deliberately rejects a
task's or Par Sheet item's own bound tag even though it's claimed by the
same company+location, since that's a different physical sticker and
scanning it must never clock anyone in/out. (The original spec draft's
"requires `NfcTag.locationId` match the scanning user's own location"
wording undershot this — a tag claimed at the right location but bound to
something else would have passed that check. The shipped check compares
against the location's specific `clockTagUid` instead, which is strictly
stronger and still yields the same "wrong location" 403 wording for both
failure shapes, since to the employee both read the same: wrong tag.)

## API

### `POST /api/timelogs/clock`

Any signed-in company member with a `locationId` (their own
`User.locationId` — not an owner's location-switcher override, since
clocking in/out is a personal action tied to home location). Body:
`{ uid: string }`.

1. Resolve `uid` → `NfcTag` row. Not found → `404`, `"Not a recognized
   Ch'rps tag."`
2. `status !== "claimed"` → `409`, `"This clock tag isn't active."`
3. `uid !== Location.clockTagUid` for the caller's location → `403`,
   `"This isn't your location's clock tag."`
4. Look up caller's open `TimeLog` (`clockOutAt: null`).
   - **None, or one from a previous calendar day** (see "Missing punch
     handling") → create `{ companyId, locationId, userId, clockInAt:
     now, clockInSource: "nfc" }`. Response: `{ action: "clocked_in", at
     }`.
   - **One from today** → `$set: { clockOutAt: now, clockOutSource:
     "nfc" }`. Response: `{ action: "clocked_out", at, durationMinutes,
     clockInAt }`.

Stamps `NfcTag.lastUsedAt`/`lastUsedByUserId` via the existing
`stampNfcTagUsage`, same as every other real verified scan.

### `GET /api/timelogs/open`

Any signed-in company member — lets `TimeClockView.tsx` know on mount
whether the caller currently has an open punch. `{ open: { _id,
clockInAt } | null }`.

### `GET /api/timesheet?startDate&endDate&userId?`

Manager-or-above (`403` for an employee — see `GET /api/timesheet/me`
below for that self-only view). Company+location-scoped via
`pickActiveLocationId` (same resolution `GET /api/team` uses, minus its
"default to All Locations" special case — Timesheet always resolves to
one location). `startDate`/`endDate` required (`YYYY-MM-DD`), `userId`
optional to narrow to one person.

Returns, per user, per workweek bucket (computed from
`Company.workweekStartDay`, not calendar week):

```ts
[{
  userId, name,
  weeks: [{
    weekStart, weekEnd,
    days: [{ date, totalMinutes, punches: [{ _id, clockInAt, clockOutAt, edited }] }],
    regularHours, overtimeHours,   // regular = min(40, weekTotal); OT = max(0, weekTotal - 40)
  }]
}]
```

`weeks` always covers every workweek that overlaps `[startDate,
endDate]` in full (`lib/timesheet.ts`'s `enumerateWeeks`) — the "Manage
Timesheet" screen (`/timesheet/manage`, `ManageTimesheetView.tsx`) always
queries `startDate === endDate` (a single anchor date), which resolves to
exactly one full week regardless of which day of that week the anchor
falls on; prev/next just shifts the anchor ±7 days, disabled once the
resolved week's `weekEnd` reaches today so the screen never shows a
future week. This is how the client stays ignorant of
`workweekStartDay` entirely — the server-side bucket boundary is the only
thing that needs to know it.

Open punches (`clockOutAt: null`) that fall inside the queried range show
with `clockOutAt: null` and contribute nothing to any total.

### `GET /api/timesheet/me?startDate&endDate`

Open to any signed-in company member, regardless of role — the self-only
counterpart to `GET /api/timesheet` above, closing the "Employee
self-view" open question below. Takes no `userId` and never reads one
from the caller; always resolves to the caller's own `userId` and their
own `sessionUser.locationId` (not `pickActiveLocationId`, so this matches
whichever location `POST /api/timelogs/clock` actually stamped this
caller's own punches with, independent of any owner's unrelated
location-switcher selection). Same `startDate === endDate` resolves to a
containing week convention as the manager-or-above route. Returns just
`{ weeks: [...] }` (the same per-week shape as above, minus the outer
per-user wrapper, since there's only ever one user).

### `PATCH /api/timelogs/[id]`

Manager-or-above, scoped to this company (`404` otherwise). Body:
`{ clockInAt?, clockOutAt? }`. Sets `editedByUserId`/`editedAt` on every
successful edit — never silent, matches the `isBackEntry` "don't hide it"
convention already established in Reports. No approval/re-lock step.

### `GET /api/timesheet/export?startDate&endDate&format=csv`

Manager-or-above. Reuses `GET /api/task-logs/export`'s
`daysBetweenInclusive`/`MAX_EXPORT_RANGE_DAYS` guard
(`lib/task-log-export-format.ts`) rather than reinventing it. One row per
person per workweek (`lib/timesheet-export-format.ts`'s
`buildTimesheetCsv`):

```csv
Employee,Email,Week Start,Week End,Regular Hours,Overtime Hours
Maria Robertson,maria@company.com,2026-09-07,2026-09-13,36.00,4.50
```

`Content-Type: text/csv`, `Content-Disposition: attachment;
filename={locationName}-timesheet-{startDate}-{endDate}.csv`. No PDF for
this pass — a plain hours CSV is the whole deliverable.

### `GET / POST / DELETE /api/locations/[id]/clock-tag`

Manager-or-above — "Scan to Set Clock Tag" on the "Manage Timesheet"
screen (`/timesheet/manage`), reached via the Timesheet tab.
`GET` returns `{ clockTagUid, label, status }` for the currently-bound
tag (or `{ clockTagUid: null, label: null }`). `POST { uid }` claims (if
unclaimed) and binds — same `claimNfcTag` reuse as every other bind
target, rejecting an invite-linked tag (`NfcTagLinkedToInviteError`,
409) or one already claimed elsewhere (409) or unrecognized (404).
`DELETE` unbinds (`clockTagUid: null`) without touching the tag's own
claim/retire state.

## Missing punch handling

**Decision made (resolving the spec draft's open question):** a scan
when the caller's open punch is from a **previous calendar day** does
**not** close it — `lib/timesheet.ts`'s `clockAction` compares
`dateInZone(openPunch.clockInAt, companyTimezone)` against
`dateInZone(now, companyTimezone)` and, on a mismatch, opens a **fresh**
clock-in for today instead, leaving yesterday's punch open. This matches
option (b) from the original draft: "if the existing open punch is from
a previous calendar day, treat today's scan as a fresh clock-in instead
... leaving yesterday's punch open and flagged," rather than silently
producing a bogus multi-day duration.

There is no explicit "flag" field for this — the stale punch is simply
still open (`clockOutAt: null`), and the "Manage Timesheet" screen
already renders any open punch as "Still clocked in" in its per-employee
day view, which is the surfacing mechanism. A manager reviewing the week
notices it themselves; there's no push notification for this (same
"explicitly deferred" posture as the rest of the notification system's
open items).

`dateInZone` falls back to the instant's own UTC date when
`Company.timezone` is unset, same best-effort posture every other
timezone-aware date computation in this app takes.

## UI — Timesheet tab

Originally a section on the Team tab (with a Timesheet/Team toggle
splitting the page in two); now its own always-on bottom-nav tab —
**"Timesheet"** (`CalendarClock` icon, `app/(app)/timesheet/page.tsx` +
`components/TimesheetTabView.tsx`), taking over `components/BottomNav.tsx`'s
second-left slot from "Team," which moved to a Profile card instead (see
[`features/team-invites.md`](team-invites.md)). The tab label/icon are
unconditional, but the tab itself is rendered **greyed out and
non-clickable** (a plain `<div>`, not a `Link`) for a company that hasn't
turned `Company.timeTrackingEnabled` on — `BottomNav` takes a
`timeTrackingEnabled` prop threaded down from `app/(app)/layout.tsx`'s own
`Company` lookup. A direct hit on `/timesheet` while the flag is off
redirects to `/tasks`, since there's nothing real to show in that case.

`components/TimesheetTabView.tsx` renders:

- A **"Clock In/Out"** button (`ClockStatusButton.tsx`, `variant="top"`)
  at the top of the tab, visible to every role (not gated to
  manager-or-above) — opens `components/TimeClockView.tsx` as a
  full-screen overlay. Unlike the Tasks page's own top instance (see
  "Clock in/out entry points on Tasks" below), this one keeps showing the
  live elapsed-time readout once clocked in rather than disappearing —
  the Timesheet tab is where a clocked-in employee is expected to go to
  check their running time.
- A **"My Hours"** section (`components/MyTimesheetSection.tsx`) below
  that, visible to every role — a read-only weekly view (this week's
  total, plus a day-by-day punch list with the same prev/next ±7-day nav
  as "Manage Timesheet" below) fed by the self-only `GET
  /api/timesheet/me`, so this is more than just a clock button and every
  role can answer "did I work 4 hours yesterday or 2" for themselves. A
  manager-edited punch shows the same edited-pencil marker "Manage
  Timesheet" uses. No editing here — that stays manager-only below.
- A manager-or-above-only **"Manage"** button below it, linking to
  `/timesheet/manage` (`components/ManageTimesheetView.tsx`) — a
  dedicated screen, same "Manage" hub convention as `/tasks/manage`,
  `/inventory/manage`, and `/nfc/manage`, rather than rendering inline on
  this tab. Server-gated (redirects to `/timesheet` for a non-manager or
  a company with `timeTrackingEnabled: false`), resolving to one location
  (`pickActiveLocationId`, i.e. an owner's switcher selection falling
  back to their own primary location). Contains:
  - **Week selector**: prev/next arrows shifting a single anchor date
    ±7 days; the label (`Sep 7 – Sep 13`) comes straight from the
    server's own resolved `weekStart`/`weekEnd`. The "next week" arrow
    disables once the currently-shown week's `weekEnd` reaches today —
    the timesheet never shows a future week.
  - **Per-employee rows**: name, week total, a pencil icon if any punch
    that week was manager-edited. Tapping a row expands to that
    person's day-by-day punches, each independently editable inline via
    two `datetime-local` inputs (`onBlur` → `PATCH /api/timelogs/[id]`)
    — no separate "edit mode" toggle.
  - **Download CSV** — a single button (no format picker, unlike the
    Logs tab's export, since CSV is the only format), calling `GET
    /api/timesheet/export` for the currently-viewed week and opening it
    in a new tab, same `window.open` pattern as
    `reports-compliance-export.md`'s Logs tab export.
  - **Clock Tag** card — shows the currently-bound tag's label/UID (or
    "No clock tag set") and a "Scan to Set Clock Tag" button.

## Clock in/out entry points on Tasks

`components/ClockStatusButton.tsx` puts two live clock-status pills on
the Tasks page (`components/TasksView.tsx`), sharing one component and
one `GET /api/timelogs/open` poll cycle (each instance fetches
independently, but both listen for `lib/timeclock-events.ts`'s
`TIMECLOCK_CHANGED_EVENT`, fired by `TimeClockView.tsx` on every
successful clock action, so clocking in/out from either pill — or from
the Timesheet tab's own "Clock In/Out" button — refreshes both immediately):

- **Top, next to `DateNav`**: idle (`GET /api/timelogs/open` returns
  `null`) shows a **"Clock In"** pill with an `Nfc` icon. Tapping it
  opens `TimeClockView` with `autoScan: true` — the scan fires
  immediately on mount, "as if the round Scan Ch'rp button had already
  been pressed," instead of making the employee open the card and then
  tap the button a second time. Once clocked in, this instance passes
  `hideWhenClockedIn` to `ClockStatusButton` and disappears entirely
  instead of switching to a live elapsed-time readout — the bottom pill
  below is where a clocked-in employee checks their running time (or the
  Timesheet tab's own "top" instance, which does NOT set this prop and
  keeps showing the readout — see "UI — Timesheet tab" above).
- **Bottom, after the day's task lists** (the "end of the day" spot):
  idle renders identically to the top pill (same label, same
  `autoScan`-on-open behavior — clocking in from here works exactly like
  clocking in from the top). Active instead reads **"Clock Out ·
  `HH:MM:SS`"**, and tapping it does NOT reopen the scan card — it
  navigates straight to `/timesheet` (the Timesheet tab, where the live
  clock status and the manager-or-above "Manage" entry point live), on
  the theory that reaching the bottom of the day's lists is the natural
  "I'm done, let me wrap up" moment rather than another scan prompt.

## Clock in/out via the FAB

A third entry point, alongside the two Tasks-page pills above and the
Timesheet tab's own button — gated the same way those are, by `Company.
timeTrackingEnabled`: the results-list route below checks the same
company-wide kill switch before even querying `Location.clockTagUid`, so
the "Clock In/Out" row never appears at all for a company that's turned
Timesheet off (rather than appearing and then 403ing on tap). The NFC
FAB's "scan to open" shortcut
(`components/BottomNav.tsx`, `GET /api/tasks/by-nfc-uid` — see
`docs/features/nfc.md`'s "FAB 'scan to open' shortcut") now also resolves
a scan against the caller's own active location's `Location.clockTagUid`,
alongside its pre-existing `TaskDefinition`/`InventoryItemType` lookups —
"any tag genuinely bound to this location should open from the FAB," not
just a task/Par Sheet tag. If the scanned UID matches, the results screen
gains a `{ targetType: "clock", targetId: locationId, clockedIn,
clockInAt }` row alongside whatever else the same UID resolves to
(multi-target binding applies here too — nothing stops a manager from
also binding the same physical tag to a task or Par Sheet item, though in
practice the clock tag is its own dedicated sticker). The row itself:

- **Label** — mirrors `ClockStatusButton.tsx`'s own idle/active split:
  plain **"Clock In"** with no open punch, or a live-ticking **"Clock Out
  · HH:MM:SS"** (via `lib/client/use-elapsed-seconds.ts`) when one exists
  — computed server-side once per scan (`getOpenTimeLog`), then ticked
  client-side for as long as the results screen stays open.
- **Tapping it fires the punch immediately** — unlike a `task`/`inventory`
  row, this does NOT re-call `GET /api/tasks/by-nfc-uid` with
  `targetType`/`targetId`; there's no placement or claim to resolve for a
  punch, so `components/BottomNav.tsx`'s `handleClockFromScan` calls `POST
  /api/timelogs/clock` directly with the uid already scanned — the exact
  same request `TimeClockView.tsx`'s own "Scan Ch'rp" button makes, just
  skipping straight to it instead of opening that card first. Server-side
  verification (`assertClockNfcVerified`) is identical either way.
- **Clock-in** → plays the chirp, fires `TIMECLOCK_CHANGED_EVENT`, and
  closes the results screen with a transient status pill ("Clocked in —
  have a good shift!") — same "no receipt on clock-in" convention as
  `TimeClockView.tsx`.
- **Clock-out** → plays the chirp, fires `TIMECLOCK_CHANGED_EVENT`, and
  shows the same receipt `TimeClockView.tsx`'s own clock-out does —
  extracted into a shared `components/ClockReceipt.tsx` so both call
  sites render byte-identical output instead of two hand-duplicated
  copies.
- **Rejected** (retired tag, wrong location) → the same transient
  scan-status pill every other FAB failure uses, no dead end.

## Clock in/out UI (employee-facing)

`components/TimeClockView.tsx`, opened from the Timesheet tab's "Clock
In/Out" button or either `ClockStatusButton` pill above. Two states,
driven by `GET /api/timelogs/open` on mount:

### State 1 — not clocked in

A **"Scan Ch'rp" card** — same blue backdrop (`#1f63b6`) and bordered
full-screen card treatment as `TaskFormScreen.tsx`'s own Scan Ch'rp step
and `TaskListSessionView.tsx`'s receipt screen, with a big circular olive
button (an `Nfc` icon, pulsing while scanning) labeled "Scan Ch'rp to
Clock In." Tapping it calls `scanNfcTag()` directly (no fields to
validate first), then `POST /api/timelogs/clock`. An `autoScan` prop
(set by the Tasks page's top/bottom idle pills, see above) fires this
same scan once automatically on mount instead of waiting for a tap.

- **Success** (`clocked_in`) → plays the company's `notificationSound`,
  fires `TIMECLOCK_CHANGED_EVENT`, and closes straight back to wherever
  it was opened from — no receipt for this direction (see "Receipt only
  on clock-out" below).
- **Tag rejected** (wrong tag, retired, wrong location) → inline error
  on the same screen; the employee can retry, no dead end.

### State 2 — clocked in

- **Clock-in time**, localized.
- **A running elapsed-time display** (`HH:MM:SS`, ticking) — anchored to
  `clockInAt` as the wall-clock reference (`setInterval` tick purely
  cosmetic, `visibilitychange`/`focus`/`pageshow` forcing an immediate
  resync), the same mechanism `TimerScreen.tsx`'s stopwatch mode uses.
  No ring, no drag-to-set, no projected-time coloring — a work shift has
  no target duration.
- **The same "Scan Ch'rp" card**, relabeled "Scan Ch'rp to Clock Out."

- **Success** (`clocked_out`) → plays the chirp, fires
  `TIMECLOCK_CHANGED_EVENT`, and shows a **receipt**
  (reusing `TaskListSessionView.tsx`'s summary-screen treatment): Clocked
  In (time), Hours (exact — `formatDuration`, e.g. "4h 12m", the same
  precision the weekly rollup itself uses, not a friendlier rounded
  figure), Clocked Out (time). A full-width "Exit" button is the only
  dismissal, same convention as every other receipt in this app.
- **Tag rejected** → same inline-error treatment as clock-in.

## Decisions made (resolving the spec draft's Open Questions)

- **Same-punch-overrun edge case** — resolved, see "Missing punch
  handling" above: a next-day scan opens a fresh punch rather than
  closing the stale one.
- **Where "Clock In/Out" lives** — resolved in stages: a section on the
  Team tab (open to every role) was the first entry point built; a later
  pass added the top/bottom `ClockStatusButton` pills on the Tasks page
  itself (see "Clock in/out entry points on Tasks" above) since a
  several-times-daily action buried behind a tab switch was the exact
  risk this same open question flagged; a still-later pass gave the
  Team-tab section its own always-on "Timesheet" bottom-nav tab, moving
  the Team roster to a Profile card instead (see "UI — Timesheet tab").
  All entry points still open the same `TimeClockView.tsx`.
- **Save chirp on clock scans** — yes, reuses
  `playNotificationSound(company.notificationSound)`, same as every
  other real NFC-verified completion.
- **Receipt's "Hours" figure** — exact minutes, formatted as `"4h 12m"`,
  matching the weekly rollup's own precision (no rounding).
- **Employee self-view of their own hours** — built. `GET /api/timesheet`
  itself stays manager-or-above only (every teammate's hours), but a new
  self-only sibling, `GET /api/timesheet/me` (open to every role, no
  `userId` param, always the caller's own), backs
  `components/MyTimesheetSection.tsx` — a read-only weekly view (this
  week's total + a day-by-day punch list, with the same prev/next ±7-day
  nav as "Manage Timesheet") rendered directly on the Timesheet tab,
  below Clock In/Out and above the manager-only "Manage" link, for every
  role. Closes the "did I hit 40 yet" gap, and a
  manager-edited punch shows the same edited-pencil marker "Manage
  Timesheet" uses, so "why does this say 2 hours, I worked 4" answers
  itself without asking a manager.
- **Its own bottom-nav tab, replacing "Team"** — the Timesheet content
  outgrew being a section on a shared Team/Timesheet toggle page: since a
  punch clock is a several-times-daily action (same reasoning as "Where
  'Clock In/Out' lives" above) while the roster is checked rarely, the
  bottom nav's second-left slot became an always-on **"Timesheet"** tab
  (`CalendarClock` icon, `/timesheet`) and the Team roster moved to a
  "Team" card on Profile instead (open to every role, not just
  manager-or-above — see `components/ProfileView.tsx` and
  [`features/team-invites.md`](team-invites.md)). The tab's label/icon
  stay the same regardless of `Company.timeTrackingEnabled` — a company
  without the feature sees a **greyed-out, non-clickable** Timesheet tab
  (`components/BottomNav.tsx`, a plain `<div>` not a `Link`, driven by a
  `timeTrackingEnabled` prop threaded down from `app/(app)/layout.tsx`)
  rather than the tab disappearing or reverting to "Team," so the bottom
  nav's shape never changes company to company.
- **Who can rebind the clock tag** — manager-or-above (`POST /api/
  locations/[id]/clock-tag`), matching every other NFC claim/bind action
  in this app.
- **Per-location `workweekStartDay` override** — still not built; stays
  on `Company`, company-wide.
- **One tag per location** — confirmed, unchanged. A per-employee badge
  model is still future work.
- **Rounding policy** — still exact minutes, no rounding to the nearest
  quarter-hour. Worth confirming against whatever payroll provider a
  company actually uses before the CSV is trusted for real payroll —
  flagged, not resolved.

## Depends on

[`features/nfc.md`](nfc.md) — the tag registry (`provision`/`claim`/
`retire`), whose claim-then-bind pattern `POST
/api/locations/[id]/clock-tag` reuses exactly for the new clock-tag bind
target.
[`features/team-invites.md`](team-invites.md) — originally the Team tab
UI this spec's Timesheet section and "Clock In/Out" button were added to;
now the source of the Team roster's own new home (a Profile card) once
that section grew into its own "Timesheet" bottom-nav tab.
[`features/reports-compliance-export.md`](reports-compliance-export.md)
— the CSV-export route shape (validation, `Content-Disposition`
download, new-tab open) `GET /api/timesheet/export` reuses.
[`features/locations.md`](locations.md) — `Location`-level scoping this
spec's clock-tag binding and `workweekStartDay` (were it ever moved to
per-location) build on.
[`features/timer.md`](timer.md) — the wall-clock elapsed-time pattern
`TimeClockView.tsx`'s running-duration display reuses, and
`TaskListSessionView.tsx`'s "receipt" summary screen the clock-out result
view is visually modeled on.
