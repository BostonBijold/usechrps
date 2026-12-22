**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Console — Account Setup (Developer-only company creation & owner attach)

**STATUS: BUILT.**

## Purpose & scope

Before this, a company's very first record was created by hand directly
in MongoDB (see `notifications.md`'s "No self-serve company creation UI
exists in this codebase" and `locations.md`). This screen gives Boston
(the `developer` role) an in-app way to do the same thing without a Mongo
shell: create a `Company` + its first `Location`, then search existing
Ch'rps users and attach one as that company's `owner`.

Stripe/billing fields are out of scope — `Company.subscription` is left
at whatever `models/Company.ts`'s own schema defaults already are
(`status: "trialing"`, `tier: "free"`, everything else `null`); this
screen never touches it. **Correction from the original spec draft**: no
`POST /api/company` route, and no `docs/features/overview.md`, exist
anywhere in this codebase — company creation has always been a manual
MongoDB insert (per `CLAUDE.md`'s Multi-Tenancy section), so
`POST /api/admin/companies` (below) is the first code path in this
codebase that ever calls `Company.create()`.

**Two separate steps, not one combined form**: create the company first;
attaching an owner is a distinct action taken afterward against an
already-created company. This mirrors how real onboarding will work
later — a company can exist before its owner has signed up.

## Why this isn't an extension of Team & Invites

`team-invites.md` deliberately has **no cross-company user directory
search** — a manager can only pull people in via a scoped invite token,
specifically to avoid leaking the full user catalog across tenants. This
screen is different: it's gated on `developer`, a role tier above
`owner` that already has implicit access to every account (per
`nfc.md`'s `isDeveloper`), so a cross-tenant user search here isn't a new
privilege leak — it's exposing search on data the developer already has
unrestricted access to.

## Access

Gated on `isDeveloper(role)` (`lib/roles.ts`, same helper `nfc.md`'s
provisioning screen uses). Not reachable by `owner` or below — no card,
no link, in any owner-facing UI.

Two layers of gating, same pattern `console/team/page.tsx` uses for its
own owner-only check:
- `app/(console)/console/accounts/page.tsx` self-gates on
  `isDeveloper(sessionUser.role)`, redirecting to `/console/tasks`
  otherwise — the console layout's own blanket gate is manager-or-above,
  same as every other page in this section.
- The two mutating API routes (`POST /api/admin/companies`,
  `PATCH /api/admin/companies/[companyId]/owner`) and the search route
  (`GET /api/admin/users/search`) each re-check `isDeveloper` themselves
  and return a `404` (not `403`) for anyone else — the same
  non-disclosure convention `app/api/admin/nfc-tags/provision/route.ts`
  already uses.

**Redirect, not 404, for the page itself** — resolved during
implementation, was an open question in the original spec draft: both
`app/(app)/nfc/provision/page.tsx` (developer-gated) and
`app/(console)/console/team/page.tsx` (owner-gated) redirect rather than
404, so `/console/accounts` follows that same precedent.

## Route structure

- `app/(console)/console/accounts/page.tsx` — the Account Setup screen,
  renders `components/console/AccountSetupView.tsx`.
- Sidebar: a new nav item, **"Accounts"** (`Building2` icon), appended
  last in `ConsoleSidebar.tsx`'s `navItems`, shown only when
  `isDeveloper` — additive to the existing owner/manager-conditional
  item list.
  - **Implementation note not called out in the original spec draft**:
    `ConsoleSidebar.tsx` previously only ever received a collapsed
    `isOwner: boolean` prop (from `ConsoleShell.tsx`, from
    `ConsoleLayout`'s own `isOwner(sessionUser.role)`) — and
    `isOwner()` returns `true` for `developer` too (strict superset), so
    the sidebar had no way to tell an owner apart from a developer.
    `ConsoleLayout` → `ConsoleShell` → `ConsoleSidebar` all gained a new,
    separate `isDeveloper: boolean` prop for exactly this nav item.

## Data model changes

No new collections. Reuses `Company`, `Location`, `User` as they already
exist — no schema changes to any of the three.

- `Company.name`/`Company.timezone` — set at creation via
  `POST /api/admin/companies`, the first in-app path that ever sets
  either at creation time (Company Settings' own "Detect" flow only ever
  edits an existing company's timezone afterward).
- `Location` — created in the same request, same shape
  `app/api/locations/route.ts`'s existing `POST` already writes
  (`companyId`, `name`, `address`, `timezone`, `isActive: true`).
- `User.companyId` / `role` / `locationId` / `companyJoinedAt` — set on
  attach, the exact same fields `lib/invites.ts`'s `redeemInvite()`
  already writes at ordinary invite redemption.

## Flow

### Step 1 — Create company

`components/console/AccountSetupView.tsx`'s top card: **Company name**,
**Timezone** (a `<select>` over the shared `lib/timezones.ts`'s
`TIMEZONE_OPTIONS` — see "Shared timezone list" below; no "Detect"
button, since the developer isn't necessarily in the company's own
timezone), **First Location Name**, **Location Address** (optional).

Submit → `POST /api/admin/companies` (`app/api/admin/companies/route.ts`):

1. Creates the `Company` (`companyName`, `timezone`; `subscription` left
   untouched — the schema's own defaults apply).
2. Creates the first `Location` under it (`companyId`, `name`, `address`,
   `timezone`, `isActive: true`) in the same request — a company with
   zero locations is a dead end (nothing to attach an owner's
   `locationId` to), so this route never leaves one in that state.

Response: `{ companyId, locationId }`. On success the UI moves straight
into Step 2 for that same company, in the same page state — no
navigation, no re-search.

### Step 2 — Attach owner

Once a company is created, a second card appears with a search field:
`GET /api/admin/users/search?q=` (`app/api/admin/users/search/route.ts`)
does a case-insensitive substring match on `name`/`email`, restricted to
`companyId: null` — a user who already belongs to a company never shows
up in results — capped at 10 matches.

If nothing matches, the UI shows a plain "needs to sign up first, then
search again" message. The company itself is already created and
persists regardless of whether Step 2 is ever completed.

Picking a result → `PATCH /api/admin/companies/[companyId]/owner`
(`app/api/admin/companies/[companyId]/owner/route.ts`), body
`{ userId }`:

- `404` if the company doesn't exist.
- `409` (`{ error: "Company has no location" }`) in the unreachable case
  a company somehow has none — defensive only, `POST
  /api/admin/companies` never leaves a company without one.
- `409` (`{ error: "User is no longer available" }`) if the target
  `User.companyId` is no longer `null` — an atomic
  `findOneAndUpdate({ _id: userId, companyId: null }, ...)` compare-and-
  set closes the race between search and confirm (someone else got
  attached elsewhere in between) rather than silently reassigning them;
  the UI drops that row from the results list and shows the message
  inline, no auto-retry.
- On success: `$set: { companyId, role: "owner", locationId: <the
  company's first Location's _id>, companyJoinedAt: new Date() }` on the
  target `User` — identical field set to `redeemInvite()`, so this reads
  the same as an invite-based join in any future "when did this person
  join" reporting.

No invite/token generated for this path — direct attach, since the
developer is asserting the match directly rather than a self-service
redemption.

## Shared timezone list

`lib/timezones.ts`'s `TIMEZONE_OPTIONS` (the curated US-zone list) was
extracted out of `components/CompanySettingsView.tsx`, which previously
declared it as a module-private `const` — Account Setup needed the same
list and there was no shared location for it before this. Company
Settings' own picker (and its "Detect automatically" flow, unaffected)
now imports from this shared module instead of declaring its own copy.

## UI

`components/console/AccountSetupTab.tsx` (the "Setup" tab body — see
"This screen is now a 3-tab admin panel" below for the tab shell it lives
in) — a plain two-card layout, not a wizard/modal: Step 1's form at top,
Step 2's search appearing below it once a company exists. Reuses the
app's existing plain-form conventions (`border border-border rounded-card
bg-card p-5`, `font-mono text-[10px] uppercase` labels, `bg-olive`
primary buttons) — same conventions `components/console/LocationsPanel.tsx`
already uses, no new design system pieces. Search results render as a
simple list (name, email, a "Set as Owner" button per row), same
lightweight-list convention as `TeamTable.tsx`'s roster rows. A "Set up
another company" link resets the whole form back to Step 1 without
leaving the tab, so a developer onboarding several companies in one
sitting doesn't need to reload.

## This screen is now a 3-tab admin panel

**Superseded by [`console-admin-panel.md`](console-admin-panel.md)**: this
document's Step 1/Step 2 flow is now one of three tabs
(`components/console/AccountSetupTab.tsx`, under the "Setup" tab),
unchanged in behavior, alongside new **Accounts** and **Users** tabs. The
"View an Existing Company" search card that originally lived below Step 2
(see the now-removed "View As Company" section this replaces) has been
**removed** from this tab — it's superseded by the fuller Accounts tab
(a full browsable/paginated company list, a "missing owner" filter,
nested locations per company, all with a "View As" action), not just a
name search. The "View This Company" buttons that appear right after
creating a company / attaching its owner are unchanged, now calling a
shared `lib/client/view-as-company.ts` helper. See
[`console-view-as-company.md`](console-view-as-company.md) for the View
As mechanism itself, and [`console-admin-panel.md`](console-admin-panel.md)
for the tab restructuring and the new Accounts/Users tabs.

## Attaching an owner who hasn't signed up yet

**Superseded, for Step 2 only, by
[`console-account-setup-pending-owner.md`](console-account-setup-pending-owner.md)**:
the search-only flow described above still stalls on "needs to sign up
first, then search again" when nothing matches. Step 2 now also has an
email-only fallback — `POST
/api/admin/companies/[companyId]/owner/pending` — that creates a
placeholder `User` bound to the company immediately and reconciles it
onto the real account automatically the first time that person actually
signs up or logs in. See that doc for the full flow, including why OAuth
sign-in needed more than the obvious "check for a placeholder at signup"
fix.

## Mobile counterpart

This whole screen was desktop/Admin-Console-only, and blocked entirely
inside the native iOS shell — see
[`mobile-account-setup.md`](mobile-account-setup.md) for a mobile
version of the same Step 1/Step 2 flow (including the email-invite path
above), reached from a developer-only "Account Setup" card on Profile.
No new routes: it's a mobile UI wrapper around the exact same endpoints
this document and `console-account-setup-pending-owner.md` describe.

## Open questions / deferred (unchanged from the original spec draft)

- **No way to list/revisit companies created but never given an owner.**
  Step 1 and Step 2 are presented together in one page session; if a
  developer navigates away between them, there's no "resume" list.
  Closed by the Accounts tab's "Missing owner only" filter
  (`console-admin-panel.md`) — a developer can now list every ownerless
  company directly, not just find one by name.
- **Stripe/billing fields** — out of scope, `Company.subscription` stays
  at its schema default.
- Whether `POST /api/admin/companies` should also let the developer pick
  an *existing* company as the Step 2 target (rather than always
  creating a new one) — still not built; the Accounts tab finds the
  company but doesn't feed back into Step 2's owner-attach form.

## Depends on

[`admin-console.md`](admin-console.md) for the `(console)` route group,
layout-level gate, and `components/console/` folder convention this adds
to. [`team-invites.md`](team-invites.md) for the `User.companyId`/`role`/
`companyJoinedAt` fields this writes directly (bypassing the invite/token
path). [`locations.md`](locations.md) for the `Location` model and the
`owner` role tier. [`nfc.md`](nfc.md) for the precedent `developer` role
gate (`isDeveloper`) this reuses. See
[`console-view-as-company.md`](console-view-as-company.md) for the
cross-tenant browsing feature layered onto this same screen.
