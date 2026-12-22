> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Inventory — Weekday/Hourly Pattern Report

**Status: BUILT — console and mobile, shipped together.**

Builds on the existing par-level ("Par Sheet") Inventory feature — see
[`inventory.md`](inventory.md) for the data model this reuses and
[`console-reports.md`](console-reports.md) for the existing Inventory
reporting tab (`GET /api/reports/inventory`, `InventoryTrendChart.tsx`)
this sits alongside as a second, deeper view rather than a replacement.

## Why

The existing Inventory trend chart shows *recent* counts over the last
7/30 days — useful for "what happened," not for "what should I expect."
This report answers a different question: **across many weeks, what does
a typical Friday look like for this item, hour by hour?** If cheese
reliably drops below par around hour 6 on Fridays, a manager can see that
curve *before* Friday starts and stock up in advance, rather than
discovering it live.

Explicitly scoped to par-level counts only — this is not a step toward
full inventory-value/cost tracking. Same reasoning as
[`inventory.md`](inventory.md)'s "Why not decrement-on-task-completion":
Ch'rps stays at count-vs-par, not dollar figures.

## Data model

No schema changes. This is a read-only aggregation over the existing
`InventoryLog` collection (`{ companyId, itemTypeId, count, loggedByUserId,
loggedAt, verifiedNfcUid }` — see [`inventory.md`](inventory.md)'s "Data
model"). `loggedAt` already carries the timestamp this report buckets by;
nothing new is written.

## Aggregation — `lib/inventory-patterns.ts`

Pure, framework-agnostic functions (no DB/Next imports — same "one pure
module, hand-verifiable on its own" convention as `lib/task-list-window.ts`/
`lib/task-progress.ts`), called from the API route below:

- `dayOfWeekAndHourInZone(date, timeZone)` — resolves a `Date` to a
  `{ dayOfWeek, hour }` pair local to an IANA zone, via
  `Intl.DateTimeFormat` (the same zone-conversion approach
  `lib/task-list-window.ts`'s `todayInZone`/`minutesNowInZone` already use
  — no date library dependency added for this).
- `buildPatternBuckets(logs, timeZone, parLevel)` — buckets every log by
  `(dayOfWeek, hour)`, returns **all 168 buckets** (7 days × 24 hours)
  always, each carrying `avgCount`, `avgPercentOfPar`, and `sampleSize`.
  `avgCount: null` (sampleSize 0) is a real, un-interpolated "no data"
  result, per "Sparse buckets" below — never carried forward from a
  neighboring hour.
- `findBelowParCrossings(buckets, parLevel)` — per day, the earliest hour
  whose `avgCount` is at or below `parLevel`; `hour: null` if `parLevel` is
  unset or no bucket that day ever reaches it. This is the number behind
  the UI's plain-language callout.

**Sparse buckets**: a bucket with very few samples (fewer than 3 logs
across the whole lookback window) still renders its average, but visually
lighter (opacity 0.45) with a tooltip showing the real `sampleSize` — see
`InventoryWeeklyPatternPanel.tsx`'s `SPARSE_THRESHOLD`. Not configurable;
if real usage shows 3 is wrong, revisit the constant directly rather than
exposing a setting for it.

**Below-par crossing summary** drives the callout, e.g. "Typically below
par by 2pm on Fridays" / "Hasn't dropped below par on Fridays in this
window" (`hour: null`) / "No counts logged on Fridays in this window" (no
samples that day at all) / "No par level set for this item" (`parLevel`
unset).

## API — `GET /api/reports/inventory-patterns`

`GET /api/reports/inventory-patterns?itemTypeId=&weeks=4|8|12`

- Gate: any signed-in company user — same read-only gate as
  `GET /api/inventory-logs`/`GET /api/reports/inventory` (not
  manager-only; a manager and an employee scanning the same catalog can
  both read this).
- Resolves `locationId` via `pickActiveLocationId`/`validateLocationId`,
  same convention as every other Inventory/Reports route — one location's
  data only.
- **Blocks on a missing `Company.timezone`** — returns `400` with
  `{ error: "Set a company timezone in Profile > Company Settings to see
  weekly patterns." }` rather than silently bucketing in server UTC. This
  was a deliberate call (not the missed-list sweep's silent-skip
  precedent): a sweep skipping a company is invisible, but a report
  quietly showing a UTC-shifted curve to someone deciding when to
  restock would be actively misleading. A company with no timezone set
  sees this message instead of a chart.
- `itemTypeId` required (400 if missing/invalid, 404 if it doesn't belong
  to the caller's own company+location) — this is a per-item report only;
  no multi-item overview exists (see "Deferred" below).
- `weeks` defaults to 8, clamped to `[1, 12]`.
- Response shape:

  ```ts
  {
    itemTypeId: string;
    itemName: string;
    unit: string | null;
    parLevel: number | null;
    weeks: number;
    buckets: Array<{
      dayOfWeek: number;   // 0=Sunday..6=Saturday
      hour: number;        // 0-23, local time
      avgCount: number | null;
      avgPercentOfPar: number | null;
      sampleSize: number;
    }>;
    belowParCrossing: Array<{ dayOfWeek: number; hour: number | null }>;
  }
  ```

## UI — `components/reports/InventoryWeeklyPatternPanel.tsx`

**One shared component, not two hand-duplicated copies** — a deliberate
departure from `InventoryTrendChart.tsx`'s existing per-surface-duplication
convention (mobile's inline `TrendChart` vs. console's own file), since
this panel's fetch/bucket/day-picker/chart logic is identical on both
surfaces with no layout-driven reason to diverge — it's self-fetching
(only needs an `itemTypeId` prop) and its chart is `viewBox`-responsive,
so it renders correctly in both mobile's full-width card
(`components/reports/InventoryTab.tsx`'s `ItemRow`) and console's
narrower 2-column grid card (`components/console/reports/
ConsoleInventoryTab.tsx`'s `ItemCard`) without surface-specific sizing.

- **Collapsed by default** — a "Weekly Pattern" row under the item's
  existing recent-trend chart; expanding triggers the first fetch (not
  fetched eagerly for every item on tab load, unlike the existing trend
  chart's batched fetch — this is a heavier per-item query only worth
  running once someone actually wants it).
- **Day-of-week pills** (Sun–Sat) — filters the already-fetched 168-bucket
  array client-side; no refetch per day.
- **Weeks pill** (4 / 8 / 12) — does refetch, since it changes the
  server-side query window.
- **Chart**: bar chart by default (one bar per hour, gray for
  `sampleSize: 0`, blue for a normal average, red for a below-par
  average, dashed red reference line at `parLevel`), with a "Show as
  line" toggle to the same data as an SVG polyline (broken into segments
  across no-data gaps rather than interpolating through them). Both read
  the same fetched buckets; no separate request per style.
- **Callout** — the plain-language sentence described above.
- Hovering/long-pressing a bar shows its exact average and `sampleSize`
  via a native `title` tooltip (no custom tooltip component built).

## Open questions resolved

- **Sparse-sample threshold** — fixed at 3, not user-configurable (see
  above).
- **Console vs. mobile parity** — shipped on both at once, not
  console-first, per the build decision for this feature specifically
  (a departure from several recent Reports additions' console-first
  precedent).
- **Does this replace or sit beside the existing recent-trend chart?** —
  Sits beside it, exactly as scoped: an expandable section under the same
  item card, not a mode toggle that hides the trend chart.

## Deferred / open questions

- **Multi-item overview** — still per-item, one chart at a time. A
  company-wide "which items have a below-par pattern on which day"
  summary view across every item at once is a plausible follow-up, not
  built here.
- **Timezone edge cases** — a location that changed timezone mid-window,
  or logs predating a location's timezone being set correctly, could
  bucket oddly (a log's `loggedAt` is a fixed instant; only the *current*
  `Company.timezone` is used to reinterpret it, same limitation
  `lib/report-dates.ts`'s existing window logic already has). Not
  specially handled — same known gap, not new to this report.

## Depends on

[`inventory.md`](inventory.md) — `InventoryLog` model, `parLevel`,
location scoping this reuses unmodified.
[`console-reports.md`](console-reports.md) /
[`reports.md`](reports.md) — existing Inventory reporting tab and
`pickActiveLocationId`/timezone handling this follows.
`lib/task-list-window.ts` — the `Intl.DateTimeFormat`-in-a-zone pattern
this report's own timezone bucketing reuses.
