> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Reports — Basic/Pro Tiering

**STATUS: BUILT (mobile Reports; console not yet gated), but INERT by
design.** The gating mechanism, the Today/Key Metrics widget, and the
`isKeyMetric` field are all built and live in `lib/subscription-tier.ts`,
`app/api/reports/**`, `ReportsContent.tsx`, `TodayTab.tsx`, and
`KeyMetricsPickerView.tsx`. The weekly digest email described below is
**not** built. Every company still resolves as Pro today —
`lib/subscription-tier.ts`'s `PRO_GATING_ENABLED` constant is `false`
until a developer flips it once Stripe billing (`pricing-billing.md`)
actually exists and companies are sold real tiers; flipping it is the
only step left to make this gate bite. The parallel console Reports
surface (`/console/reports`, `ConsoleReportsView.tsx`) is **not** gated
by this pass — it still hits the same now-gated API routes, so once
`PRO_GATING_ENABLED` flips, a Basic company's console view will start
getting raw `403 pro_required` responses there rather than a soft
upgrade prompt, until it gets the same UI treatment mobile got.

## The pitch (why the line sits here)

**Basic answers "what's happening."** A manager can read the truth —
every log, exportable, plus a live read of today's compliance-critical
checks. Nothing is summarized or interpreted for them.

**Pro answers "what does it mean."** Everything that aggregates,
trends, ranks, or flags a pattern across the raw logs — the layer that
turns a wall of logs into "this list is failing" or "this employee is
rubber-stamping." This is the accountability tier: it's what a
multi-manager or multi-location owner pays for to manage people they
can't watch directly.

This split was chosen deliberately over gating by date-range (7-day vs.
30-day+) or by tab — a computed/raw line is simpler to build, simpler
to explain in a sales conversation, and avoids half-gated screens where
a Basic manager sees an Overview tab with holes in it.

## Tier assignment

### Basic (Starter)

- **Logs tab** — full history browsing, all existing filters (team
  member, task list, task/`definitionId`, date range), all pagination.
  Unchanged from today's build.
- **Export** — CSV/PDF export, unchanged from today's build
  (`reports-compliance-export.md`). Deliberately kept in Basic: a
  restaurant handing records to a health inspector is a baseline
  compliance need, not an upsell moment.
- **Today's status / Key Metrics widget** — new (see below). A live
  read of today's flagged checks (temps, etc.) — no trend, no history,
  just current value + in-range/out-of-range/stale/not-logged. This is
  a read-surface over existing logs, not aggregation across days, so it
  stays on the "what's happening" side of the line.
- **Employee `currentStreak`** — stays Basic. It's a personal readout
  of one person's own logs (did *I* do everything scheduled), not a
  cross-employee or cross-day analytical view.

### Pro

Everything that summarizes, aggregates, or compares:

- **Overview tab** — `TaskListChart`/`TaskStatRow` trend charts (7-day
  and 30-day), for both the manager and employee variants.
- **Leaderboard** — team ranking, on-time/late breakdown.
- **Exception callouts** — worst-performing lists, variance outliers.
- **Back-entry / rubber-stamping trust signal** — `BackEntrySignal.tsx`,
  `backEntryRate`/`staleBackEntryRate`.
- **Inventory tab** — trend charts, below-par callout.
- **Weekly digest email** — new (see below). A push summary is itself
  a summarization product, same bucket as the trend charts it's built
  from.

## Tier-gating mechanism

Shared helper, `lib/subscription-tier.ts`:

```ts
export const PRO_GATING_ENABLED = false; // flip once billing exists
export function hasProAccess(subscription: { tier?: string | null } | null | undefined): boolean {
  if (!PRO_GATING_ENABLED) return true; // fail open — see the STATUS note above
  return subscription?.tier === "pro";
}
```

`hasProAccess` reads a Company doc's own `subscription.tier` — any
tier other than `"pro"` (including today's default, `"free"`, and
`"starter"`) is Basic. Checked at the API layer, not just hidden in the
UI — every Pro-only route below returns `403 { error: "pro_required" }`
for a Basic company, mirroring the existing `isManagerOrAbove` role-gate
pattern.

**Routes, as built:**
- `GET /api/reports` — still one route, not split (resolved the open
  question below as option (b)): it always computes `currentStreak`
  (Basic, employee-only), but returns `taskLists`/`tasks` as empty
  arrays for a Basic company instead of 403ing the whole response. Also
  now returns `hasProAccess: boolean` in the payload.
- `GET /api/reports/leaderboard` — Pro-gated outright (403
  `pro_required`, on top of its pre-existing manager-only gate).
- `GET /api/reports/inventory` — Pro-gated outright (403
  `pro_required`, on top of its pre-existing manager-only gate).
- `GET /api/reports/key-metrics` — **not** gated (Basic feature) — see
  `key-metrics-dashboard.md`.
- `GET /api/task-logs/history`, `GET /api/task-logs/export` — **not**
  gated (Basic features, unchanged).

**UI, as built:** `ReportsContent.tsx`'s segmented control always shows
"Today" (new default landing tab) and "Logs"; "Overview" and "Par
Sheet" only render as pills for a Pro company (`hasProAccess` is
resolved server-side in `app/(app)/reports/page.tsx` from
`Company.subscription` and threaded down through `ReportsView.tsx`).
Because those pills simply don't render for a Basic company, there's no
in-app route a Basic user can navigate to that would hit a 403 from the
gated routes above — no separate soft-upgrade-prompt component was
built for mobile, since there's nothing today that would trigger it.
The console Reports surface (`/console/reports`) was **not** given this
same tab-hiding treatment — see the STATUS note above; it's the one
place a 403 could currently surface once `PRO_GATING_ENABLED` flips.
`lib/subscription-tier.ts` is written generically enough (a single
`hasProAccess(subscription)` predicate, no Reports-specific
assumptions) for Admin Console / Notifications / Time Clock to reuse
later, per `pricing-billing.md`'s tier lists — but no other surface
calls it yet.

## New: Today's status (Key Metrics widget)

**BUILT.** Builds out `key-metrics-dashboard.md` as-is, with its open
questions now resolved by this spec's tier placement — see that doc for
the as-built data model/route/refresh-interval/staleness-threshold
detail:

- **Tier**: Basic. Available to every paying company regardless of
  tier — see that doc's "Decided" section for visibility (both roles,
  owner cross-location / manager own-location).
- **Data model**: `isKeyMetric: boolean` on `TaskDefinition`, as
  specced.
- **Route**: `GET /api/reports/key-metrics`, as specced — not
  Pro-gated (see gating list above).
- **Placement resolution (was open in that doc)**: **built as** the new
  default landing view of the Reports page for every company,
  Basic or Pro — a "Today" tab (`TodayTab.tsx`), first in the segmented
  control, ahead of "Logs." For a Pro company, "Overview" (trends) sits
  to the right of it. This answers that doc's "Manager placement" open
  question: Reports itself is the manager's home for this, not
  `/console` exclusively. **Not built**: the owner's additional
  cross-location rollup summary of the same data on `/console` — the
  Today tab as shipped covers both roles (owner sees every location's
  flagged items at once when no location override is set, manager sees
  their own location), but there's no second copy of this widget on the
  Rollup Dashboard yet.
- **Everything else resolved for v1** (see `key-metrics-dashboard.md`
  for the exact values): refresh interval fixed at 5 minutes, staleness
  threshold a flat 4 hours (not yet per-metric-configurable), the
  picker screen lives at `/reports/key-metrics` reached from a "Manage
  Key Metrics" link on the Today tab (manager-or-above only). **Still
  not resolved**: non-numeric key metrics — the built version only
  ever shows a value for a `number`/`temperature` form field; a
  checklist/boolean-type task can be flagged as a key metric but its
  card always reads `latestValue: null` since no non-numeric field is
  read.

## New: Weekly digest email

**STATUS: NOT BUILT — spec only**, deliberately out of scope for the
same build pass that shipped the gating mechanism and the Today tab
above. A scheduled, auto-sent summary — the "you don't have to
remember to check Reports" story flagged as a gap.

- **Tier**: Pro. It's a push of the same aggregated/summarized data
  Pro's Overview tab shows, not a push of raw logs.
- **Cadence**: weekly, a fixed day/time (e.g. Monday morning covering
  the prior Sun–Sat week) — matches the existing 7-day fixed-calendar-week
  convention `getDates`/`calendarWeekDates` already use elsewhere in
  Reports, so the digest's window needs no new date logic.
- **Recipients**: owner + all managers at Pro companies, one email per
  location (not per company) so a manager only sees their own
  location's content, consistent with every other Reports surface's
  single-location scoping. Owner's email includes every location they
  have, one section each — mirrors console rollup's shape.
- **Content**: reuses `GET /api/reports` (Pro payload) + `GET
  /api/reports/leaderboard` + exception callouts' existing computation
  — condensed to: top-line completion rate, this week's exception
  callouts (worst lists, variance outliers), leaderboard top/bottom 3,
  any below-par inventory items. Not a full data dump — a "here's what
  needs your attention" digest, same philosophy as the exception
  callouts it's largely built from.
- **Delivery**: QStash standing schedule, same infra pattern already
  used for missed-list alerts/start-time reminders
  (`notifications.md`) — reuses that infrastructure rather than
  introducing a new scheduling mechanism.
- **Unsubscribe / opt-out**: not yet decided — see Open Questions.

## Open questions — not yet decided

- ~~**`GET /api/reports` payload split.**~~ **Resolved as built**:
  option (b) — one route, `taskLists`/`tasks` come back as empty arrays
  for a Basic company rather than a 403, `currentStreak` always
  computed regardless of tier.
- **Does a Basic company's employee Overview lose all charts, or just
  the ones beyond their own streak?** **Resolved as built**: just the
  charts. The Overview pill stays visible to an EMPLOYEE regardless of
  tier (unlike the manager/owner pill, which is Pro-gated) — an
  employee's Overview is mostly their own `currentStreak`, which stays
  Basic per this doc's own tier assignment. `EmployeeOverview.tsx`
  itself needed no code change: it always fetches `GET /api/reports`,
  and that route already keeps computing `currentStreak` for every
  tier while stripping `taskLists`/`tasks` for Basic — so the streak
  strip renders normally and the Task List Performance/Task Breakdown
  sections beneath it just render empty (their data arrays are `[]`),
  falling through to the pre-existing "no data yet" empty state rather
  than a purpose-built "upgrade to see this" message.
- ~~**Tab naming.**~~ **Resolved as built**: the new landing tab is
  literally called "Today"; "Overview" was left unrenamed.
- **Digest opt-out mechanism** — per-user unsubscribe link, a company-level
  toggle, or both. Not decided.
- **Downgrade behavior.** If a Pro company downgrades to Basic,
  whether historical trend/leaderboard data becomes inaccessible
  immediately or stays viewable read-only for some grace window —
  follows `pricing-billing.md`'s broader "downgrade/cancellation
  behavior... undecided" note; this spec doesn't resolve it either.
- **Free trial tier.** `pricing-billing.md` leans toward a Starter-only
  trial. If so, a trialing company should probably get a taste of Pro
  reports (time-boxed) as a conversion lever — not decided, flagging
  since it directly affects this gating logic's design (a third
  "trial" state, not just Basic/Pro boolean).

## Depends on

[`reports.md`](reports.md) — the entire existing Overview/Logs/
Leaderboard/Inventory/back-entry-signal build this spec gates.
[`key-metrics-dashboard.md`](key-metrics-dashboard.md) — the Today
widget this spec places into Basic and resolves the placement question
for. [`reports-compliance-export.md`](reports-compliance-export.md) —
the export feature this spec confirms stays in Basic.
[`pricing-billing.md`](pricing-billing.md) — `Company.subscription`
schema this gating reads, and the Starter/Pro feature lists this spec
makes concrete for Reports specifically.
[`admin-console.md`](admin-console.md) — the owner's `/console` rollup
surface the Today widget also appears on for owners.
[`notifications.md`](notifications.md) — QStash notifications
infrastructure the digest email reuses.
