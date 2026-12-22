**Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Console — Account Setup: Pending Owner by Email

**STATUS: BUILT.**

## Purpose & scope

Extends Step 2 of [`console-account-setup.md`](console-account-setup.md)
so Boston no longer has to wait for the owner to sign up in the app
before attaching them. Before this, Step 2's search (`GET
/api/admin/users/search`) only matched an already-existing `User`
document with `companyId: null` — if the owner hadn't created a Ch'rps
account yet, there was nothing to find, and the flow stalled on "needs to
sign up first, then search again."

This adds a second path: Boston types in the owner's raw email address
instead of finding them by search. If no matching `User` exists yet, the
system creates a placeholder record — a small `User` entry with just the
email and a pending-owner marker — bound to that company. When the real
person eventually creates their account (or logs in) with that same
email, the two records are reconciled automatically and they land in
their already-configured company on first login, with no manual
attach step required.

If a `User` with that email *does* already exist (they'd already signed
up), this path behaves exactly like today's Step 2 attach — no
placeholder needed, straight attach against the real record (same
`companyId: null` compare-and-set `PATCH .../owner` already uses).

## Data model changes

No new collection. One new field on `User` (`models/User.ts`):

```ts
pendingOwnerEmail: string | null   // set only on a placeholder record awaiting real signup
```

A placeholder `User` is a normal `User` document with `companyId`,
`role: "owner"`, `locationId`, and `companyJoinedAt` already set exactly
as `PATCH .../owner` sets them today — the only difference is
`pendingOwnerEmail` is populated and there's no real auth identity
(no password hash / linked OAuth `Account`) behind it yet.

## Flow

### Step 2 — Attach owner by email

`components/console/AccountSetupTab.tsx`'s existing search card gains a
second block below the search results: an email input + "Invite Owner"
button, always visible once a company exists (not conditioned on the
search coming back empty — a developer who already knows the owner
hasn't signed up can skip search entirely).

Submit → `POST /api/admin/companies/[companyId]/owner/pending`
(`app/api/admin/companies/[companyId]/owner/pending/route.ts`), body
`{ email }`:

1. Case-insensitive lookup for an existing `User` with that email.
2. **If found and `companyId: null`** — identical to today's attach:
   the same atomic `findOneAndUpdate({ _id, companyId: null }, ...)`
   compare-and-set `PATCH .../owner` already uses. No placeholder
   involved.
3. **If found and already attached elsewhere** — the same `409`
   (`{ error: "User is no longer available" }`) `PATCH .../owner`
   already returns.
4. **If not found** — create a new `User`:
   `{ email, companyId, role: "owner", locationId: <company's first
   Location's _id>, companyJoinedAt: new Date(), pendingOwnerEmail:
   email }`. Returns success (`{ _id, name, email, pending: true }`), so
   the UI's "View This Company" button works immediately — Boston can
   keep configuring the company before the real owner ever logs in.

Response shape is the existing `{ _id, name, email }` plus one new field,
`pending: boolean` — **resolved during implementation**, was an open
question in the original spec draft (whether the UI should show any
in-between state at all). `pending: true` only for the just-created
placeholder case; `pending: false` for the ordinary-attach case. The tab
uses it purely to pick which confirmation sentence to show ("is now the
owner of X" vs. "has been invited as the owner of X — they'll land here
automatically the first time they sign up or log in") — no separate
persisted "awaiting signup" badge anywhere else (e.g. the Accounts tab's
company list still shows this company as having an owner attached,
indistinguishable from a real one, since a placeholder's `role`/
`companyId` are already set).

### Reconciliation on real signup/login

Two separate code paths create a real auth identity in this codebase —
both gained a placeholder-reconciliation check. **Resolved during
implementation**, was an open question in the original spec draft
("depends on how this codebase currently creates a `User` on first
auth — need to confirm whether that's a single code path or several").
It's two:

**1. Credentials (email/password) signup — `app/signup/page.tsx`**

This route already looks up `User.findOne({ email })` itself and writes
the new document directly via Mongoose (no adapter involved). The
existing `if (existing) redirect("/signup?error=exists")` guard now reads
`if (existing && !existing.pendingOwnerEmail) redirect(...)` instead — a
placeholder row no longer reads as "email taken." When `existing` is a
placeholder, the route `$set`s `name`/`passwordHash`/`emailVerified:
null` onto that same document and clears `pendingOwnerEmail` to `null`,
rather than calling `User.create()` — `companyId`/`role`/`locationId`/
`companyJoinedAt` are never touched, they're already correct.

**2. OAuth (Google/Apple) sign-in — `lib/auth.ts`**

This one is less obvious than it looks, and is the reason this couldn't
just be "check for a placeholder in the `createUser` event" the way the
original spec draft assumed. Auth.js's own account-linking logic
(`@auth/core`'s `handleLoginOrRegister`) looks up the incoming OAuth
profile's email via `adapter.getUserByEmail` *before* ever calling
`createUser`, and — without `allowDangerousEmailAccountLinking` set on
the provider (not set here) — **throws `OAuthAccountNotLinked` and
aborts sign-in** the moment that lookup finds an existing `User`
document with that email, whether or not it's a real account. Since a
placeholder is a real `User` document with the real owner's email, the
real owner would be permanently blocked from ever completing Google/
Apple sign-in without a fix here — the `events.createUser` hook the
original spec draft pointed at would simply never fire for this case.

The fix is a wrapped `Adapter` (`pendingOwnerAwareAdapter` in
`lib/auth.ts`, registered in place of the bare `MongoDBAdapter(...)`)
that overrides two methods, both doing their own case-insensitive
Mongoose lookup against `models/User.ts` rather than delegating to the
base adapter's exact-match query (a casing mismatch between what Boston
typed and what the OAuth provider returns would otherwise silently skip
reconciliation and create a genuine duplicate account):

- `getUserByEmail` returns `null` for a placeholder row — tricking
  `@auth/core` into treating this as "no account with that email yet"
  instead of throwing, so it falls through to `createUser` instead.
- `createUser` looks for a placeholder with that email first; if found,
  it `$set`s `pendingOwnerEmail: null` plus whatever `name`/`image`/
  `emailVerified` the OAuth profile carried onto that SAME document
  (returning its existing `_id`) instead of inserting a new one. `@auth/
  core` then calls `linkAccount({ ...account, userId: user.id })` against
  that returned id, so the real OAuth `Account` row ends up pointed at
  the placeholder's `_id` — no separate migration of `Account` rows
  needed. Falls through to the base adapter's own `createUser` when no
  placeholder matches (the ordinary brand-new-signup case).

One more wrinkle: `@auth/core` still fires the `events.createUser` event
for the reconciled case (it calls `adapter.createUser` either way, so it
can't tell "brand new" from "reconciled placeholder" apart). `lib/auth.ts`'s
existing `createUser` event handler unconditionally stamped `role: null`
("not yet provisioned") on every new user — which would have wiped the
placeholder's `role: "owner"` back out immediately after reconciling it.
That handler now checks `User.findById(user.id, "role")` first and
returns early if a role is already set, instead of overwriting it.

This means the owner's very first real session already has
`companyId`/`role: "owner"` set — they land straight in their store, same
as [`owner-onboarding.md`](owner-onboarding.md)'s trigger expects (a
brand-new location with zero `TaskList`s and `role === "owner"`), with no
separate "attach" step in between.

## Open questions / deferred

- **No cancel/reassign path.** If Boston mistyped the email, there's no
  UI to revoke a pending invite and free the row up for a different
  email — same gap the original spec draft flagged, still open. A
  developer can still fix this by hand in MongoDB (edit `email` on the
  placeholder row, or delete it outright since nothing else references
  it yet).
- **No expiry.** A placeholder with no real signup ever completing it
  stays exactly as-is indefinitely — same "no revocation" gap above,
  just the time-based flavor of it.
- **No "Owner invited, awaiting signup" indicator anywhere persistent.**
  The Setup tab shows the pending confirmation once, right after
  inviting — see "resolved during implementation" above — but nothing on
  the Accounts tab (`console-admin-panel.md`) distinguishes a
  placeholder owner from a real one in an ownerless-company list, a
  company-with-owner list, or anywhere else. A placeholder already reads
  as "has an owner" everywhere that only checks `role`/`companyId`.

## Depends on

[`console-account-setup.md`](console-account-setup.md) for the base
Step 1/Step 2 flow, `POST /api/admin/companies`, and the `PATCH
/api/admin/companies/[companyId]/owner` route this reuses the same
attach semantics from. [`owner-onboarding.md`](owner-onboarding.md) for
what fires on that owner's first real login once reconciled.
[`mobile-account-setup.md`](mobile-account-setup.md) exposes this same
`POST /api/admin/companies/[companyId]/owner/pending` route from a
mobile screen — no route changes needed there, it's a second UI calling
the same endpoint this document describes.
