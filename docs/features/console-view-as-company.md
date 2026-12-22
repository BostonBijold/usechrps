**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Console — View As Company (developer cross-tenant impersonation)

**STATUS: BUILT.**

## Purpose & scope

A `developer` account belongs to exactly one company, same as anyone else
— `User.companyId` is a single field, and per `CLAUDE.md`'s Multi-Tenancy
section this app deliberately never supports "one login, many companies."
That's a problem the moment a developer needs to actually look at, or fix
something in, a specific customer's company — e.g. after
[`console-account-setup.md`](console-account-setup.md) is used to onboard
a new company, or when a customer reports a bug and the fastest way to
help is to see exactly what they see.

This feature adds a reversible, session-level override: a developer can
temporarily browse (and act inside) any company as themselves, without
permanently changing their own `companyId`. It does **not** give a
developer membership in two companies at once — it's an impersonation
layer, not a second tenant relationship.

## Access

Gated on `isDeveloper(role)` (`lib/roles.ts`), same as
[`console-account-setup.md`](console-account-setup.md) and `nfc.md`'s tag
provisioning. Not reachable by `owner` or below.

## Data model changes

One new field, no new collection:

- `User.viewAsCompanyId: ObjectId | null` (ref `Company`, default `null`)
  — this developer's own override. Set via
  `PATCH /api/session/view-as-company`. Meaningless for any other role;
  `lib/session.ts`'s `resolveSessionUser()` only ever applies it for a
  `"developer"` caller. Crucially, this **never touches** the developer's
  own real `companyId`/`role`/`locationId` — those stay their actual home
  company throughout, so clearing this field (setting it back to `null`)
  instantly and losslessly returns them to their own company on the very
  next request.

## How the override applies

All the actual work happens in `lib/session.ts`'s `resolveSessionUser()`,
which every route and page already calls to scope its queries — so **no
other route in the codebase needed to change** to support this:

- If the caller's real role is `"developer"` and `viewAsCompanyId` is set,
  the returned `companyId` is the impersonated company's id instead of
  the developer's own.
- `locationId` is recomputed as the impersonated company's own first
  active `Location` (sorted by `createdAt`) — the developer's own home
  `locationId` would point at a `Location` under a completely different
  company and be meaningless here.
- `activeLocationId` is always returned as `null` while impersonating,
  rather than reusing the developer's own stored value — a location id
  chosen while viewing one company would silently resolve to nothing
  once resolved against a *different* company's `Location` collection
  (queries scoped by both `companyId` and `locationId` would just match
  zero rows, not error — a confusing, silent-feeling bug). This means the
  owner-level location switcher doesn't persist a selection across page
  loads while impersonating a multi-location company; a one-off
  `?locationId=` query param (which every switcher-aware route already
  accepts) still works per-request. Deliberate simplification, not a
  currently-felt limitation.
- `role` is **not** overridden — it stays the developer's real,
  stored `"developer"`, which is already a strict superset of every
  other tier, so every existing `isOwner`/`isManagerOrAbove`/
  `isDeveloper` gate in the app keeps working unchanged and grants full
  access inside whichever company is currently effective.
- `viewAsCompanyId` (the raw override, distinct from the now-effective
  `companyId`) is also returned on `SessionUser`, purely so the UI (the
  banner below) can tell "is an override active" without re-deriving it.

**Writes stay honestly attributed.** `sessionUser.userId` is never
touched by any of this — every write a developer makes while
impersonating (`performedByUserId`, `createdByUserId`, etc.) still stamps
their own real user id, not the impersonated company's own users. This is
intentional: the audit trail should show a developer acted, not that some
random member of that company did.

## Routes

- `PATCH /api/session/view-as-company`
  (`app/api/session/view-as-company/route.ts`) — developer-only (`404`
  for anyone else, non-disclosure convention). Body `{ companyId: string
  | null }`. A non-null id must resolve to a real `Company` (`404`
  otherwise); `null` clears the override. Returns `{ viewAsCompanyId,
  companyName }`.
- `GET /api/admin/companies/search?q=`
  (`app/api/admin/companies/search/route.ts`) — developer-only, same
  non-disclosure `404` convention and the same reasoning
  `console-account-setup.md`'s `GET /api/admin/users/search` already
  documents (a developer already has implicit access to every account, so
  this isn't a new cross-tenant leak). Case-insensitive substring match on
  `companyName`, capped at 10.

## UI

### Triggering it

**Updated by [`console-admin-panel.md`](console-admin-panel.md)**:
`components/console/AccountSetupView.tsx` is now a 3-tab shell rather
than a single page, and every trigger below calls a shared
`lib/client/view-as-company.ts` helper (`viewAsCompany(companyId)`) that
wraps the same `PATCH /api/session/view-as-company` + full-page
navigation to `/console` (not a client-side route push — the console
layout's session resolution is server-side and needs a fresh request to
pick up the just-set override):

1. A "View This Company" button on the **Setup** tab
   (`AccountSetupTab.tsx`), shown right after Step 1 creates a new company
   (before an owner is even attached).
2. The same button shown after Step 2 successfully attaches an owner.
3. A "View As" button on every row of the **Accounts** tab
   (`AccountsTab.tsx`, fed by `GET /api/admin/companies`) — a full,
   filterable, paginated listing of every company that exists, not just a
   name search. This is what closes the actual support scenario this
   feature was built for: a developer helping a customer whose company
   already existed before this conversation. (The original single-page
   version of this screen had a standalone "View an Existing Company"
   search card here instead, calling `GET /api/admin/companies/search`
   directly — removed once the Accounts tab superseded it; that search
   route itself is untouched and still exists, just no longer called from
   this screen.)

### Showing up in the target company's own roster

A related, separately-documented consequence of View As: while active,
the developer also appears as a real, visible "Developer" row on the
target company's own Team page (mobile *and* console) — see
`console-admin-panel.md`'s "`GET /api/team` — now also surfaces a
'currently viewing' developer" for the mechanism (a `GET /api/team` query
against `viewAsCompanyId`, no changes needed to any Team-rendering
component). This was **not** part of the original View As Company design
— it was requested afterward, specifically so a customer can see a Ch'rps
team member is actively helping, rather than the developer acting
invisibly.

### The banner — `components/ViewAsBanner.tsx`

A slim, sticky olive bar — "Viewing `<Company Name>` as developer ·
Exit" — shown at the very top of the page whenever the override is
active. Rendered from **both** root shells, since the override is global
(every route's session resolution is affected, not just the console):

- `app/(console)/console/layout.tsx` passes a `viewAsCompanyName` prop
  into `components/console/ConsoleShell.tsx`, which now renders the
  banner above its existing sidebar/main row (wrapped in a `flex flex-col`
  column so the banner takes its own space out of the bounded `h-dvh`
  height instead of the main row overflowing past it).
- `app/(app)/layout.tsx` — previously a single `"use client"` component
  with no server-side session resolution — was split: the layout itself
  is now a small async server component that resolves the session,
  fetches the impersonated company's name if applicable, and renders the
  pre-existing client logic (scroll-reset, `BottomNav`, the NFC FAB sheet
  host — all unchanged) via a new `components/AppLayoutClient.tsx`. Same
  `flex flex-col` / `flex-1 min-h-0` restructuring as `ConsoleShell.tsx`,
  needed because `body` is `position: fixed; inset: 0; overflow: hidden`
  (see `globals.css`) — a flat `h-full` scroll container stacked below a
  banner would overflow that fixed box by the banner's own height and get
  silently clipped at the bottom.

"Exit" calls `PATCH /api/session/view-as-company` with `{ companyId: null
}` and then `router.refresh()`, landing the developer back in their own
company on the very next request.

## Open questions / deferred

- **No expiry/TTL** — the override persists until manually cleared, same
  simplicity as `activeLocationId`'s own switcher (no TTL there either).
  A developer who forgets to exit stays impersonating indefinitely.
- **No audit log of who viewed which company when** — a developer's own
  writes are honestly attributed via `performedByUserId`, but there's no
  separate record of "developer X viewed company Y from time A to B" for
  after-the-fact review. Not built.
- **Location-switcher selection doesn't persist across page loads** while
  impersonating a multi-location company (see "How the override applies"
  above) — a deliberate simplification, revisit if this becomes a real
  friction point.

## Depends on

[`console-account-setup.md`](console-account-setup.md) for the
`isDeveloper` gate precedent, the `GET /api/admin/users/search`-style
non-disclosure convention this reuses for company search, and the
`components/console/AccountSetupView.tsx` screen this extends.
[`locations.md`](locations.md) for `pickActiveLocationId`/
`activeLocationId`'s existing switcher pattern, which this deliberately
does NOT reuse across companies (see "How the override applies"). See
[`console-admin-panel.md`](console-admin-panel.md) for the Accounts tab
that's now the primary way to trigger this on an existing company, and
for the `GET /api/team` viewer-injection this override also drives.
