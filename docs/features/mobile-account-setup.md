**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Mobile Account Setup (Developer)

**STATUS: BUILT.**

## Purpose & scope

[`console-account-setup.md`](console-account-setup.md) (create a
`Company` + first `Location`, then attach an owner) and
[`console-account-setup-pending-owner.md`](console-account-setup-pending-owner.md)
(attach an owner by raw email before they've signed up) previously only
existed in the desktop Admin Console — a `developer`-only surface,
blocked entirely inside the native iOS shell along with the rest of
`/console` (`app/(console)/console/layout.tsx`).

In practice this was a real gap: setting up a new company/owner while
away from a desktop — at a client site, mid-demo, on a phone — wasn't
possible at all. This adds the same capability as a mobile screen,
reached from the Profile page.

## Access

Gated on `isDeveloper(role)`, same helper the console screen already
uses. `app/(app)/account-setup/page.tsx` self-gates server-side and
redirects to `/tasks` for anyone else — same "redirect, not 404"
precedent `app/(app)/nfc/provision/page.tsx` already set for a
developer-only mobile page. Not shown to `owner`/`manager`/`employee` —
no card, no route reachable, on any non-developer account.

## Entry point

A new card on `components/ProfileView.tsx`, visible only when
`isDeveloper` — same visibility convention as the existing "Provision
Tag" card right above it. Card label: **"Account Setup"** (`Building2`
icon, same icon the desktop sidebar's own "Accounts" nav item uses per
`console-account-setup.md`). Taps through to `/account-setup`, a full
page rather than a bottom sheet, since this is a multi-step flow (create
company, then attach owner), not a quick action.

## What it does

Functionally identical to the desktop console screen — no new API
routes, no new data model. This is a mobile UI wrapper around the
existing endpoints:

- **Step 1 — Create company**: company name, timezone, first location
  name, location address (optional). Submits to the same
  `POST /api/admin/companies` the desktop screen already calls.
- **Step 2 — Attach owner**: search existing Ch'rps users by name/email
  (`GET /api/admin/users/search`, same `companyId: null` restriction),
  picking a result calls the same `PATCH
  /api/admin/companies/[companyId]/owner`. Below the search, a second,
  always-visible block — per
  [`console-account-setup-pending-owner.md`](console-account-setup-pending-owner.md)
  — lets a developer enter a raw email directly for an owner who hasn't
  signed up yet (`POST /api/admin/companies/[companyId]/owner/pending`),
  creating the same pending-owner placeholder that spec describes. This
  second option is what actually motivated this whole screen: the
  scenario that surfaced the gap was a test user who'd already logged
  in, but had no `Company`/owner attach done yet, because doing either
  attach path required sitting down at a desktop.

Both steps call the exact same routes the desktop console uses — no
route changes, no new gating logic beyond what those routes already
enforce server-side (each one independently re-checks `isDeveloper` and
404s otherwise, regardless of which UI called it).

## UI

`components/AccountSetupMobileView.tsx` — a full mobile page (`Header`,
a `ChevronLeft` back row to `/profile`, `font-heading` title), following
this app's ordinary mobile form conventions (labeled inputs over
`bg-card`/`border-border`, `bg-olive` full-width primary buttons) rather
than the desktop console's card-and-tab layout — **resolved during
implementation**, was an open question in the original spec draft
("whether this reuses any shared form components with the desktop
`AccountSetupTab.tsx`, or is a fully separate mobile-styled
implementation"): fully separate. The two components share no code
beyond both calling the same four API routes — the desktop tab leans on
`components/console/`'s own layout shell (card padding, tab structure)
this screen has no equivalent of, and trying to share a component
between the two would have meant threading desktop-vs-mobile styling
through props for no real reuse benefit.

Same two-step structure as the desktop screen: Step 1's form, then Step
2's search-and-attach-or-invite-by-email block appearing once a company
exists. A "Set up another company" reset, same as the desktop version,
resets every field back to Step 1 without leaving the screen.

**No "View This Company" button** — the desktop tab's own confirmation
screens both have one (`lib/client/view-as-company.ts`, which navigates
to `/console`). Skipped here on purpose: `/console` is blocked entirely
inside the native iOS shell (`app/(console)/console/layout.tsx`'s
`ConsoleShell` shows an "open this on a computer" message instead of
rendering), so that button would be a dead end for the exact context
this screen exists for — using it away from a desktop in the first
place.

## Open questions / deferred

- **No Accounts-tab-style company list here.** This screen only covers
  create+attach, matching the original desktop screen's own scope before
  it grew into a 3-tab admin panel (`console-admin-panel.md`) — resolved
  during implementation, confirming the spec draft's own guess. A
  developer who wants to browse/revisit existing companies (e.g. the
  Accounts tab's "missing owner" filter) still needs a desktop.
  Deferred, not ruled out — could get its own mobile screen later if the
  gap turns out to matter in the field the same way create+attach did.
- Same open questions as
  [`console-account-setup-pending-owner.md`](console-account-setup-pending-owner.md)
  apply here too, since Step 2's email-invite block is a thin UI wrapper
  around the exact same route: no cancel/reassign path for a mistyped
  invite email, no expiry, no persistent "awaiting signup" indicator.

## Depends on

[`console-account-setup.md`](console-account-setup.md) for the base
create-company/attach-owner routes and flow this mirrors on mobile.
[`console-account-setup-pending-owner.md`](console-account-setup-pending-owner.md)
for the raw-email attach path this also exposes.
`components/ProfileView.tsx` for the existing role-gated card convention
this adds to, and `app/(app)/nfc/provision/page.tsx` for the
developer-gated mobile page precedent this follows.
