# Par Sheet — Low Stock Alerts

A third push alert type, alongside the two shift-window alerts in
[`notifications.md`](notifications.md): a manager-only push fires the
moment a newly-logged Par Sheet count crosses AT OR BELOW an item's
`parLevel`. Deferred as a "natural fast-follow" in `notifications.md`'s own
"Deferred / open questions" section and in `inventory.md`'s "Par-level
alerting" section — this doc covers the pass that built it.

## What "marked low" means

`InventoryItemType.parLevel` (see [`inventory.md`](inventory.md)'s
"Par-level alerting") already drives a read-time `belowPar` computation for
the in-tab red-tint cascade — `latest InventoryLog.count ≤ parLevel`. This
feature reacts to the same condition, but at *write* time instead of read
time: the instant a `POST /api/inventory-logs` (or a task-linked
completion write, see `inventory.md`'s "Task ↔ Inventory Linking") saves a
count that is at or below the item's `parLevel`, a push goes out.

An item with `parLevel: null` can never be "low" — nothing to compare
against, same as the in-tab cascade.

## Event-driven, not a QStash sweep

`notifications.md`'s "Deferred" section originally sketched this as reusing
the missed-list sweep's QStash infra with a different condition/dedup key.
That polling design was reconsidered in favor of an event-driven check
inline on the write path itself, for two reasons:

- **"Marked low" is a write-time fact, not a time-window fact.** The two
  existing alert types poll (or schedule) because "has the shift window
  closed yet?" isn't knowable except by checking the clock periodically. A
  logged count crossing below par is known with certainty the instant the
  write happens — there's no clock to poll, so a sweep would only add
  latency (waiting for the next 5-minute tick) with no upside.
- **No new QStash schedule to provision.** The two existing alert types
  each depend on infrastructure set up outside this codebase (a per-list
  schedule, or the shared sweep's own schedule — see `notifications.md`'s
  "Setting it up"). An inline check on an existing write path needs none of
  that — it ships working the moment the code deploys.

The tradeoff: unlike the missed-list sweep, there's no periodic
reconciliation pass and no dedup row in the database (see "Dedup: crossing,
not level" below) — a bug in the crossing check can't be caught by a
later sweep re-evaluating the same condition, the way a missed-list sweep
retry effectively self-heals.

## Dedup: crossing, not level

Re-alerting on every single low count while an item *stays* low would be
noise — a busy walk-in cooler logged five times in a shift while
perpetually under par shouldn't page managers five times. Instead, the
check only fires on the **crossing**: the previous latest log (before this
write) was *not* at/below `parLevel` (or didn't exist at all), and the new
one is.

```
previous count > parLevel (or no previous log)  AND  new count ≤ parLevel
  → alert
previous count ≤ parLevel  AND  new count ≤ parLevel
  → no alert (already told once for this dip)
```

Going back above par and dipping again re-arms it — there's no
once-per-day cap the way `MissedListAlert` has one (see
[`notifications.md`](notifications.md)'s "Missed-list alerts"), since a
crossing is already a naturally rare event compared to "the window closed
and nothing's been touched in 5 minutes."

No new collection was needed for this dedup: the "previous count" is read
from the existing `InventoryLog` history (`lib/inventory.ts`'s
`getLatestInventoryLogs`, the same join the in-tab `belowPar` computation
already uses) immediately before the new log is written, and compared
against the just-written value.

## Where it's wired in

Both places an `InventoryLog` document can be created call the same
crossing check (`lib/inventory.ts`'s `maybeSendLowStockAlert`) right after
the write:

- **`POST /api/inventory-logs`** — the direct "log a count" flow (Inventory
  tab, item detail screen). Reads the item's current latest log *before*
  creating the new one, creates the log, then checks the crossing.
- **`lib/inventory.ts`'s `writeInventoryLogsForTaskCompletion`** — the
  task-linked write path (see `inventory.md`'s "Task ↔ Inventory Linking").
  Reads every linked item's latest log for the whole batch before
  `insertMany`, then checks each entry's crossing after the batch write
  succeeds.

Both paths await the check before returning, but wrap the actual send
(`lib/notifications.ts`'s `sendLowStockAlert`) in a try/catch — a push
failure (a DB blip on the `Company`/`User` lookup, an APNs outage) must
never fail the underlying `InventoryLog` write, the same "a missed push is
lower-stakes than a missed task" tradeoff `notifications.md`'s "Failure
handling" already accepts for token-level send failures.

## Audience

Same shape as `sendMissedListAlert` (see
[`notifications.md`](notifications.md)'s "Missed-list alerts"): managers
and owners at the item's own `locationId`, plus every owner regardless of
location (an owner administers every location, so a low-stock push from
any store reaches them). `locationId: null` (a pre-Locations item, or a
pre-migration row) falls back to every manager/owner company-wide.

Unlike the missed-list alert, there is no `includeOwner` toggle — owners
are always included. No `notifyTags`-style job-tag narrowing either (see
[`notification-job-tag-targeting.md`](notification-job-tag-targeting.md))
— job tags target *shift-window* task lists, and have no obvious analogue
for a Par Sheet item.

Respects `Company.notificationsEnabled`, the same all-or-nothing
company-wide push kill switch the other two alert types already check —
turning it off silences every alert type, not just this one. There is no
separate per-alert-type toggle (same limitation `notifications.md`'s
"Deferred" section already calls out for the existing two types).

## Push payload

```js
{
  title: "Low on <item name>",       // e.g. "Low on Toilet Paper"
  body: "<name> is at <count>[ <unit>] — at or below par (<parLevel>)",
  data: { itemTypeId: "<id>", alertType: "low_stock" },
}
```

`alertType: "low_stock"` distinguishes this from the existing `"start_time"`
and `"missed"` values on the notification payload's `data` field. No
tap-to-deep-link behavior is wired up yet, same open gap
`notifications.md`'s "Deferred" section already notes for the other two
alert types.

## Deferred / open questions

- **Tap-to-deep-link into the item's detail screen** — not built, same gap
  as the other two alert types.
- **Bottom-nav badge** — still not built, see
  [`inventory.md`](inventory.md)'s "Deferred" section.
- **Per-item or per-company mute for this alert type specifically** — v1
  is the single existing `Company.notificationsEnabled` kill switch,
  covering all three alert types together.
- **A "back above par" resolved push** — not built, mirroring
  `notifications.md`'s own "a resolved follow-up push" deferral for the
  missed-list alert.
- **Reconciliation / self-healing** — since this is event-driven rather
  than a sweep, a bug that silently skips the check on some code path
  (or a crash between the `InventoryLog` write and the alert check) has no
  later pass that re-evaluates and catches it, unlike the missed-list
  sweep's every-5-minutes re-check of the same condition.

## Depends on

[`inventory.md`](inventory.md) — `InventoryItemType.parLevel`,
`InventoryLog`, `getLatestInventoryLogs`, and both write paths this hooks
into. [`notifications.md`](notifications.md) — `Company.notificationsEnabled`,
`lib/notifications.ts`'s shared `sendPushToUsers` fan-out/token-pruning
loop, and `lib/apns.ts`'s underlying signing/send logic, all reused rather
than rebuilt. [`locations.md`](locations.md) — the manager/owner,
per-location audience shape.
