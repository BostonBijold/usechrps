> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Owner Onboarding

A first-run mobile setup wizard (`/onboarding`, `components/OnboardingWizardView.tsx`) that closes the gap between "a developer manually creates a Company + Location + attaches an owner in the Admin Console" (see `docs/features/console-account-setup.md`) and that owner actually understanding/configuring their new company — previously a phone call, not an in-app flow.

## Why this exists

Before this, an owner's very first mobile session dropped them straight onto a populated Tasks page (the four default shift lists auto-seed silently — see `lib/seed.ts`) with no explanation, and no mobile-reachable way to even rename their own company or location — `companyName`/`industry` had no edit route at all, and `Location` name/address editing lived only in the desktop Admin Console, which is blocked entirely inside the native iOS shell (`app/(console)/console/layout.tsx`). This wizard doesn't add any new capability beyond what a manager/owner could already do from Manage Tasks/Team/Company Settings/the Console — it's a guided front door to those, plus the two owner-facing edits (`companyName`/`industry`, and this location's `name`/`address`) that had no mobile surface at all.

## Trigger

`app/(app)/tasks/page.tsx` redirects to `/onboarding` when, on that request:
- `sessionUser.role === "owner"` (not `manager`/`employee`, and not `developer` — a developer viewing another company via View As never gets auto-redirected, though the page itself is still reachable), **and**
- the visited location has zero `TaskList` documents yet — i.e. this is that location's very first-ever page load, **and**
- `Company.onboardingCompletedAt` is still `null`.

This scopes the auto-redirect to a genuinely brand-new location. An established company (whose locations already have seeded `TaskList`s) never gets bounced into the wizard even if `onboardingCompletedAt` happens to be `null` (true for every company created before this field existed) — the `taskListCount === 0` check is what actually gates it, not the timestamp alone.

`app/(app)/onboarding/page.tsx` no longer seeds anything itself — see
"Checklist setup moved out of the wizard" below. A brand-new owner
finishing (or skipping) this wizard lands back on `app/(app)/tasks/page.tsx`
with `taskListCount` still `0`, which is exactly the empty-state case that
page's own manager-or-above branch now handles.

## Data model

`models/Company.ts` gained one field:

```ts
onboardingCompletedAt: Date | null   // set when the wizard is finished OR explicitly skipped
```

Write-once in practice — nothing ever resets it back to `null`. It only gates the *auto*-redirect above; the wizard stays manually reachable afterward from a "Reopen Setup Wizard"/"Company Setup" link on the Company Settings page (`components/CompanySettingsView.tsx`, itself reached from an owner-only Profile card — see `components/ProfileView.tsx`'s merged Company Settings row — unconditioned on this field), since every step reads live data and is safe to revisit at any time, not just right after signup.

No other new collections or fields — every step is a thin UI wrapper around routes that already existed:

| Step | What it edits | Route |
|---|---|---|
| 1. Company | `companyName`, `industry`, `timezone` | `PATCH /api/company/settings` (companyName/industry newly added — see below) |
| 2. Location | this location's `name`, `address` | `PATCH /api/locations/[id]` (pre-existing, owner-only, previously console-only) |
| 3. Alerts | `notificationsEnabled`, `missedAlertGraceMinutes`, `missedAlertIncludeOwner` | `PATCH /api/company/settings` (pre-existing) |
| 4. Done | mark the wizard finished | `PATCH /api/company/settings { onboardingCompleted: true }` |

An "Invite" step (generating a team invite link/short code via `POST
/api/invites`) used to sit between Alerts and Done — removed. Inviting
staff is a repeat action a manager also does from Team, not a one-shot
setup decision, and cutting it shortens the wizard by one screen; the Done
step's "Team" card now nudges toward Team the same way it already does for
Par Sheet/Manage Ch'rps.

`PATCH /api/company/settings` gained `companyName`/`industry`/`onboardingCompleted` — the only genuinely new writable surface this feature adds. These three are gated `isOwner(role)` specifically (403 for a plain manager), independent of the route's existing `isManagerOrAbove` gate on every other field, same field-level-gate precedent as `TaskList.requiresReview`.

## Checklist setup moved out of the wizard

**Superseded by [`owner-onboarding-checklist-relocation.md`](owner-onboarding-checklist-relocation.md)**:
this wizard used to have a sixth step, "Checklists," between Location and
Alerts — reviewing/toggling the four default shift lists it silently
seeded ahead of that step. Both are gone: the step itself, and the seed
call that ran before it. A brand-new owner finishing (or skipping) this
wizard now lands on a genuinely empty Tasks page instead, which offers an
explicit choice — start from scratch, or opt into the same seeded
defaults via the relocated review/toggle screen
(`components/ChecklistSetupReviewView.tsx`, at `/tasks/setup-checklists`)
— rather than seeing fabricated data before they understand what the
product even does. See that doc for the full flow, including why the
Tasks page's own empty-state branch only applies to manager-or-above (an
employee keeps the old silent-seed behavior, since there's no list-CRUD
UI they're allowed to use anyway).

## Scope cuts (deliberate)

- **No Par Sheet or NFC setup in the wizard** — both need physical items/tags in hand; the Done step just nudges toward Team / Manage Par Sheet / Manage Ch'rps instead of building any of them in.
- **No multi-location creation** — stays Admin Console/desktop-only; Step 2 only edits the one location already created for this owner, and says so.
- **No Timesheet toggle** — stays developer-only (Admin Console Accounts tab), unrelated to owner-facing setup.
- **No checklist review/setup in the wizard at all anymore** — see "Checklist setup moved out of the wizard" above.
- **No invite-generation step anymore** — see the step table above.

## Skip/Finish Router Cache bug (fixed)

Both `handleSkip` and `handleFinish` PATCH `onboardingCompleted: true` then
navigate with `router.replace("/tasks")`. That alone could bounce the owner
right back into `/onboarding`: the Next.js client Router Cache can still
serve a stale RSC payload for `/tasks` from *before* the PATCH landed
(e.g. from this same request cycle redirecting `/tasks` → `/onboarding`
originally), so the just-finished `onboardingCompletedAt` write never gets
seen and the page's own redirect (see "Trigger" above) fires again.
`goToTasks()` in `components/OnboardingWizardView.tsx` now also calls
`router.refresh()` right after `router.replace("/tasks")` to invalidate
that cache — the same pattern `components/TaskListEditView.tsx` already
uses after its own server-side mutations.
