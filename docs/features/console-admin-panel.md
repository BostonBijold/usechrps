**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Console — Admin Panel (Accounts / Users tabs)

**STATUS: BUILT.**

## Purpose & scope

Before this, the only way for a `developer` to see every company,
location, and user across all of Ch'rps was a direct MongoDB query — even
after [`console-account-setup.md`](console-account-setup.md) and
[`console-view-as-company.md`](console-view-as-company.md) shipped, both
only ever operate on ONE company at a time (create one, or search-then-
View-As one). This turns `/console/accounts` into a real 3-tab admin
panel: **Setup** (the pre-existing create-company/attach-owner flow,
unchanged in behavior), **Accounts** (every company that exists, with its
active `Location`s nested underneath each row, searchable, with a "View
As" action per row), and **Users** (every user across every company,
filterable by company/type/location/active-inactive, paginated).

## Why Locations get no separate tab

A `Location` has no tenant boundary of its own — it only ever exists
under exactly one `Company` (see `locations.md`'s "Scope is deliberately
narrow"). Browsing locations independent of their company would be
browsing a fragment with no useful standalone meaning, so they're embedded
directly in each Accounts-tab company row instead (`GET
/api/admin/companies`'s response includes a `locations: [...]` array per
company) rather than a separate route or tab.

## Why "active/inactive" only means something for Users, not Companies

`Company` has no `isActive`/archived concept at all — every company that
exists is implicitly active, and this pass deliberately doesn't add one
(no suspend/archive capability). `User.deletedAt` (set only by
self-service account deletion, `DELETE /api/account`) is the one
"active/inactive"-like field on `User`, so that's what the Users tab's
Active/Inactive filter maps onto — `null` = active, set = inactive. This
is a different question from `companyId: null` (unprovisioned, never
joined a company at all), which is its own separate "No company" option
in the Company filter, not conflated with active/inactive.

## Routes

### `GET /api/admin/companies` (added to the existing `app/api/admin/companies/route.ts`, which already had `POST`)

Developer-gated (`404` for anyone else). Query params, all optional:
`q` (case-insensitive `companyName` substring match), `missingOwner=true`
(companies where no `User` has `role: "owner"` — implemented as `const
ownedIds = await User.distinct("companyId", { role: "owner" })` then
`_id: { $nin: ownedIds }`, no join needed on `Company` itself),
`companyId` (exact-id filter, used by the Users tab's "jump to this
company" action), `page`/`limit` (default 20, capped at 100 — same
shape as `task-logs/history`'s pagination).

For each company on the page, a parallel `Promise.all` (same style as
`GET /api/reports/rollup`'s per-location counts — no aggregation
pipeline) fetches: its active `Location`s (embedded in full, not just a
count), `userCount` (`User.countDocuments({ companyId })`), and `owner`
(`User.findOne({ companyId, role: "owner" })`, `null` if none). Response:
`{ companies: [{ _id, companyName, timezone, createdAt, locationCount,
userCount, owner: {name,email}|null, locations: [...] }], page, limit,
hasMore, totalCount }`.

*(The pre-existing `GET /api/admin/companies/search` typeahead — top-10,
no pagination — is untouched; it's what View As Company's "View an
Existing Company" search already used, and stays that way. This new
route is the full, filterable, paginated listing that backs the Accounts
tab.)*

### `GET /api/admin/users` (new — `app/api/admin/users/route.ts`)

Developer-gated. Query params, all optional: `companyId` (a real id, or
the literal string `"none"` for `{ companyId: null }`), `role` (a real
role, or `"none"` for `{ role: null }`), `locationId` (a real id),
`active` (`"true"` → `{ deletedAt: null }`, `"false"` → `{ deletedAt: {
$ne: null } }`), `page`/`limit` (default 30, capped at 100).

`companyName`/`locationName` are resolved with a manual two-query
batch-fetch (collect the distinct `companyId`/`locationId`s referenced by
the page of users, then one `Company.find({_id:{$in:...}})` and one
`Location.find({_id:{$in:...}})`) rather than Mongoose `.populate()` — no
route anywhere in this codebase uses `.populate()`; every existing
cross-collection join (`lib/task-log-history.ts`'s `denormalizeTaskLogs`,
`GET /api/reports/rollup`'s per-location counts) is a manual,
explicit fetch-and-map, so this follows that same house style instead of
introducing a new one.

### `GET /api/team` — now also surfaces a "currently viewing" developer

This is the one existing route that changed. After its existing
company-scoped `users` query, it now also runs:

```ts
const viewers = await User.find(
  { role: "developer", viewAsCompanyId: companyId, companyId: { $ne: companyId } },
  "name image role createdAt"
).lean();
```

...and merges the result into the response (mapped to the same shape,
with `companyJoinedAt`/`locationId`/`jobTags` all null/empty, since none
of those apply to a visiting developer). `ROLE_RANK` gained `developer:
-1` so these rows always sort first. The `companyId: { $ne: companyId }`
clause excludes the edge case of a developer viewing their own real home
company (where they'd already appear in the main `users` query) — this
only ever adds a genuinely cross-tenant visit.

**No frontend changes were needed** for this to render correctly:
`components/console/TeamTable.tsx`, `components/TeamView.tsx`, and
`components/TeamMemberActionSheet.tsx` already special-case `role ===
"developer"` (gold "Developer" badge, "All locations" in the location
column, role-change/remove actions disabled) — a real, if rare,
hand-attached developer account in someone's roster was already a
supported case before this feature existed. The practical effect: the
moment a developer clicks "View As" on a company (either tab of this
screen, or the row action on the Accounts tab below), they appear as a
"Developer" row on that company's own Team page — mobile *and* console,
since both consume this same route — and disappear again the instant
they click "Exit" (which clears `viewAsCompanyId`), on that page's next
fetch. Fully automatic, no separate on/off toggle to build or forget.

## UI — the 3-tab restructuring

`components/console/AccountSetupView.tsx` is now a thin tab shell (the
same pill-toggle convention as `ManageTasksView.tsx`'s Task Lists/Task
Catalog switch, extended from 2 buttons to 3): **Setup** / **Accounts** /
**Users**. It holds one piece of cross-tab state, `focusCompanyId` — set
by the Users tab's "jump to this company" action (clicking a user's
company name), which switches to Accounts and pre-filters it to exactly
that one company, expanded.

- `components/console/AccountSetupTab.tsx` — the original Step 1/Step 2
  create-company/attach-owner content, extracted verbatim, **minus** the
  "View an Existing Company" search card that used to sit below it — that
  card is now strictly superseded by the fuller Accounts tab (a browsable
  list + search + missing-owner filter + nested locations, not just a
  name search). The "View This Company" buttons that appear right after
  creating a company / attaching its owner are unchanged.
- `components/console/AccountsTab.tsx` — new. A search input
  (Enter-to-submit, same convention as every other search box in this
  codebase — never debounced-as-you-type), a "Missing owner only"
  checkbox, a "Load more"-paginated list (same pattern as
  `ConsoleLogsTab.tsx`). Each row: company name, location/user counts,
  owner name or "No owner", created date, a "View As" button, and an
  expand toggle revealing its embedded `locations[]`.
- `components/console/UsersTab.tsx` — new. Four `<select>` filters
  (Company — including a "No company" option; Type/`role` — including a
  "No role" option; Location — populated from the selected company's own
  embedded `locations[]`, fetched once via a `GET
  /api/admin/companies?limit=200` call, disabled until a real company is
  picked; Active/Inactive), each refetching on change (no debounce, same
  convention as `ConsoleLogsTab.tsx`'s own dropdown filters), a "Load
  more"-paginated table, and a clickable company name per row that calls
  the shell's `onJumpToCompany`.
- `lib/client/view-as-company.ts` — new. The `viewAsCompany(companyId)`
  fetch-then-`window.location.href = "/console"` logic, previously
  duplicated inline in the old `AccountSetupView.tsx`, now shared by both
  `AccountSetupTab.tsx` and `AccountsTab.tsx`.

## Open questions / deferred

- **No numbered pages, only "Load more"** — same convention as
  `ConsoleLogsTab.tsx`; fine at expected scale (a solo operator's
  customer base), revisit if the company/user count ever grows enough to
  make "Load more" itself tedious.
- **Company filter dropdown caps at 200 companies** (`GET
  /api/admin/companies?limit=200`, fetched once per Users-tab mount) — an
  edge case far beyond current scale, not worth a dedicated
  all-company-names endpoint yet.
- **No audit trail of who searched for/browsed what** — same
  already-flagged gap as `console-view-as-company.md`'s own open
  questions.

## Depends on

[`console-account-setup.md`](console-account-setup.md) for the
`isDeveloper` gate, the `POST /api/admin/companies`/`GET
/api/admin/users/search`/`PATCH .../owner` routes the Setup tab still
uses unchanged, and the `AccountSetupView.tsx` screen this restructures.
[`console-view-as-company.md`](console-view-as-company.md) for the
`viewAsCompanyId` field this reuses both for the "View As" row action and
for the `GET /api/team` viewer injection. [`locations.md`](locations.md)
for the `Location` model and its single-company scope, which is why it
gets no separate tab here. [`team-invites.md`](team-invites.md) for
`GET /api/team`'s pre-existing shape and the `TeamTable.tsx`/`TeamView.tsx`/
`TeamMemberActionSheet.tsx` `role === "developer"` handling this relies on
unchanged.
