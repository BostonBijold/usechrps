**BUILT.** Keep this file updated after any code change in this area — do not let it drift from actual implementation.

# NFC Invite Redemption

Lets a claimed Ch'rp double as a physical "tap to join" object for a company, on top of the existing invite-token system in [`team-invites.md`](team-invites.md) and the tag registry in [`nfc.md`](nfc.md). A manager tapes a Ch'rp to the wall by the front door; a new hire with the app already installed taps it (or types a short human-readable code shown alongside it) and is attached to the company, exactly as if they'd opened an invite link.

This spec assumes **the user already has the app installed and is signed in**. Cold-start (no app yet, tap → App Store → install → resume) is Universal Links work and is explicitly out of scope here — see "Depends on / not yet built" below.

This spec is also explicitly scoped clear of **timeclock**, which does not exist yet. A tag used for company invitation must not be assumed to also gate clock-in/out just because both are described as "tap this Ch'rp on the wall" use cases. When timeclock is designed, it should reuse the multi-target binding pattern this doc sets up (see "Future: coexisting with timeclock" below) — but nothing here should be built against timeclock's shape in advance, since that shape isn't decided yet.

## Why this is safe (and why the old tap-to-trigger system wasn't)

`nfc.md`'s "History: Tap-to-trigger (removed)" section removed an earlier system specifically because any unprovisioned tag could be tapped and walked through a client-side picker to bind to something, with no server-side check it was ever a real Ch'rps tag. An invite-tag naively built the same way ("tap any tag → attach to a company") would reintroduce that exact flaw, aimed at company membership instead of task completion — a higher-value target, not a lower one.

This design avoids it by never trusting the tag as the credential. The tag is only ever a **pointer** to a real `Invite` document — the same one `team-invites.md` already validates on every redemption (`expiresAt`, `revokedAt`, `maxUses`/`useCount`). Revoke or expire the `Invite` and the tag goes dead immediately, with no separate tag-side state to keep in sync. A tag also still has to pass the existing registry gate (`claimNfcTag`) before it can be wired to anything at all — no change to that gate.

## Branch logic — why this isn't "multi-target ambiguity"

`nfc.md`'s existing multi-target binding (one UID bound to a `TaskDefinition` *and* an `InventoryItemType`) is resolved by **fanning out and disambiguating on the target side** (`GET /api/tasks/by-nfc-uid`) — the tag is ambiguous, the UI helps sort it out.

Invite redemption is different: the two possible outcomes are decided by **the scanning user's own session state**, not by anything about the tag. A user is always in exactly one of two states — has a `companyId` or doesn't — so the branches are mutually exclusive by construction:

```
scan UID (or submit human-readable code) →
  resolve UID in the NfcTag registry
    → not found / not claimed → existing "not recognized" handling, unchanged
  tag found, claimed, and has an active Invite pointer:
    if scanningUser.companyId is already set:
        → do nothing invite-related (this tag is not a company-membership
          action for this user — see "Copy" below for what the scanner
          actually sees). Explicitly NOT "connect them to the tag's
          company."
    else if scanningUser.companyId is null:
        → resolve the tag's linked Invite, run it through the EXACT SAME
          redemption path team-invites.md already built
          (lib/invites.ts's redeemInvite()) — not a reimplementation.
        → same three outcomes redeemInvite() already returns:
            "already redeemed by this exact company" (idempotent no-op,
             shouldn't normally happen here since a fresh user has no
             companyId, but keep the check for safety/race conditions)
            "different-company" (blocks, generic message)
            "invalid" (expired/revoked/maxUses hit → generic message)
            success → attach companyId/role/locationId/companyJoinedAt,
             same as any other invite redemption
```

No new validation logic is being invented for the redemption itself — this only adds a new *entry point* (tag scan, or typed code) into the existing `redeemInvite()` helper.

**Copy for the "already on a team" case**: resolved — see "Decisions" below. This shows an explicit message, not a silent no-op.

## Data model changes

`models/NfcTag.ts` gains one optional field:

```ts
NfcTag {
  // ...existing fields, unchanged...
  linkedInviteId: ObjectId | null,   // references models/Invite.ts's _id.
                                       // Null for every existing tag (task/
                                       // inventory bindings untouched).
}
```

Deliberately **not** duplicating `token`, `expiresAt`, `maxUses`, etc. onto the tag — those live exactly once, on the `Invite` document, and the tag only ever holds a reference. This is what makes "the card is only valid when the invite is valid" true by construction rather than by keeping two documents in sync by hand.

This spec assumes `linkedInviteId` points at a manager-provisioned **long-lived reusable** invite (`maxUses: 50`, the existing "Reusable link" toggle's cap) as the expected shape for a wall-mounted tag — a single-use invite taped to a wall would go dead after one new hire and nobody would notice until the next candidate's tap silently fails. As built (see "As built" below), `linkedInviteId` is NOT hard-restricted to reusable invites — a single-use invite is still pickable in the linking UI, and simply goes dead after one redemption, same as a paper link would.

## Human-readable code (secondary entry path)

Requested alongside the tag: a short, typeable/speakable code as a fallback to tapping — useful when demoing on video, reading a code aloud, or on a device without NFC.

- New field on `Invite` (`team-invites.md`'s model): `shortCode: string | null` — something in the shape of `CHRPS-7X2Q` (excludes ambiguous characters — no `0/O`, `1/I/L` — for reliability when read aloud or handwritten). Generated at `POST /api/invites` creation time, alongside the existing `token`. Uniqueness enforced the same way `token` is (unique index).
- A new screen/field in-app: "Enter invite code" — takes the typed `shortCode`, resolves to the matching `Invite`, and — like the tag path above — runs through the exact same `redeemInvite()` helper. This is a sibling entry point to the existing paste-a-link box in `NoCompanyMessage.tsx` (`team-invites.md`'s "Joining without leaving the app"), not a replacement for it — a full pasted link/token should keep working exactly as it does today.
- As built, `shortCode` is generated for every `Invite` regardless of intended use (reusable or single-use, tag-linked or not) — see "As built" below.

### Rate limiting (new — resolved, see "Decisions")

Unlike `token` (`crypto.randomBytes(24)`, unguessable), `shortCode` trades unguessability for readability: at 4 characters from a ~30-character alphabet (ambiguous characters excluded), the keyspace is roughly 800K combinations — small enough, combined with the fact that a *correct* guess has the same power as the real token (attaches the guesser to a real company), that `POST /api/invites/redeem-code` needs its own throttling, not just "requires a signed-in user."

No rate-limiting infrastructure exists in this codebase today (checked: no `@upstash/ratelimit`/`@upstash/redis`, no existing throttle pattern anywhere in `lib/` or `app/api/`). Rather than add a new external dependency for this alone, this spec proposes a small Mongo-backed counter, consistent with "no localStorage, all state lives in MongoDB":

```js
// InviteCodeAttempt — one row per (userId, day-bucket), TTL-expired
{
  _id,
  userId,          // the signed-in-but-no-company user attempting redemption
  failedCount,     // incremented on each wrong-code POST
  windowStartedAt, // Date — reset point for the lockout window
  lockedUntil,     // Date | null — set once failedCount crosses the threshold
}
```

`POST /api/invites/redeem-code` checks `lockedUntil` before doing any `shortCode` lookup (short-circuits with a 429, no DB read of `Invite` at all while locked). Provisional numbers: 5 failed attempts locks for 15 minutes — both tunable, not load-bearing to the design. Scoped by `userId` (the endpoint already requires a signed-in user) rather than IP, since IP-based limiting would need edge/middleware infra this app doesn't have. This does not apply to the NFC tag-scan redemption path — a physical tap isn't a guessable-secret submission the same way a typed code is, so no equivalent throttling is needed there.

## API changes

### `POST /api/nfc-tags/[uid]/link-invite` (new) — manager-or-above

Body: `{ inviteId }`.

Validates, in order:
1. The `Invite` belongs to this manager's company.
2. **Location match** (resolved — see "Decisions"): the `NfcTag`'s own claimed `locationId` must equal the `Invite`'s `locationId`. A mismatch is a 400 with a specific, manager-facing message identifying the two locations — this is a legitimate action taken by a trusted manager, not a public-facing redemption, so no need for the generic non-disclosure wording `redeemInvite()` uses elsewhere. Rationale: without this check, a multi-location owner could link a Location B invite to a tag physically sitting at Location A's front door, silently misrouting every new hire who taps it.
3. **Claim, if needed** (resolved — see "Decisions"): if the UID is not yet claimed by any company, this endpoint claims it for the calling manager's company+location as part of the same request — the same auto-claim-on-first-use semantics `bindNfcTag`/`bindInventoryNfcTag` already have for task/inventory binding, just triggered from this action instead. The UID must still be `provisioned` in the registry first (developer-only, unchanged) — this only removes the requirement that a manager bind the tag to a task or inventory item *first* just to claim it before they can link it to an invite. If already claimed by a *different* company, this 404/409s with the same non-disclosure wording the bind flow uses today.
4. **Mutual exclusivity** (resolved — see "Decisions"): 409 if this UID currently backs any active `TaskDefinition.nfcTagUid` or `InventoryItemType.nfcTagUid` — an invite-linked tag is exclusively an invite object, never also a task/inventory-completion object. Symmetrically, `bindNfcTag`/`bindInventoryNfcTag` (the ordinary "Scan to Link" flow used everywhere else) must be updated to 409 if the scanned UID already has a non-null `linkedInviteId` — a manager scanning the wall's invite tag while trying to bind a task gets a clear "this tag is already linked to a company invite" error, not a silently-successful dual binding.
5. The `NfcTag` isn't already linked to a *different* invite (unchanged from the original draft — no relink/unlink action exists yet; see "Open Questions").

Sets `linkedInviteId`. This remains a deliberate, separate, explicit action from ordinary task/inventory binding, now enforced by (4) above rather than only by convention.

### `POST /api/nfc-tags/[uid]/redeem-invite` (new) — any signed-in user

Body: `{ uid }` (or resolved server-side from the scanned UID directly, no body needed if the route itself is `[uid]`-scoped). Runs the branch logic above, including the mutual-exclusivity read: since an invite-linked tag can never also be task/inventory-bound (enforced at link time), this route and the ordinary `GET /api/tasks/by-nfc-uid` resolver never need to race or merge results for the same UID — a given claimed tag is unambiguously either an invite object or a task/inventory object. Returns the same shape `POST /api/invites/redeem` already returns (`{ ok: true }` on success; `400` with the existing generic messages on failure). If `scanningUser.companyId` is already set, this returns a clear, explicit "not applicable to you" response (see "Decisions") rather than pretending to redeem or silently no-op-ing.

### `POST /api/invites/redeem-code` (new) — any signed-in user

Body: `{ code: string }` — the typed short code. `400` if missing. Checks the `InviteCodeAttempt` lockout (see "Rate limiting" above) before any lookup. Resolves `Invite` by `shortCode`, then delegates to the exact same `redeemInvite()` helper `POST /api/invites/redeem` and the tag route above both use. On a wrong/unresolvable code, increments the caller's `InviteCodeAttempt` counter. Response shape identical to `POST /api/invites/redeem`.

All three of the above share one underlying call into `lib/invites.ts`'s existing `redeemInvite()` — no new redemption logic, only new ways to arrive at a token.

## UI changes

- **Tag scan**: since an invite-linked tag can never also be task/inventory-bound (mutual exclusivity, resolved above), the FAB's existing "scan to open" resolver (`GET /api/tasks/by-nfc-uid`) checks `NfcTag.linkedInviteId` as a first branch and short-circuits into a `{ mode: "invite-not-applicable" }` response when set, instead of ever needing to merge invite and task/inventory outcomes on one results screen. As built, this surfaces as the same toast-style scan-failure message every other FAB scan error uses, not a dedicated full-screen shell — see "As built" below.
- **Manager side**: as built, lives in `ManageChrpDetailSheet.tsx` (the tag detail sheet), plus a scan entry point on `ManageNfcTagsView.tsx` for a tag that isn't claimed yet — see "As built" below.
- **Code entry**: a visible "Enter invite code" affordance, likely alongside or inside `NoCompanyMessage.tsx`'s existing paste-a-link box, for the signed-in-but-no-company state.

## Decisions

Resolved during spec review (2026-09-15):

- **Short-code brute force**: add rate limiting/lockout on `POST /api/invites/redeem-code` (a new Mongo-backed `InviteCodeAttempt` counter, not a new external dependency) rather than lengthening the code or relying on the signed-in-user requirement alone. See "Rate limiting" above.
- **Tag/invite location mismatch**: `link-invite` hard-blocks (400) when the tag's claimed `locationId` doesn't match the invite's `locationId`, rather than allowing it or only warning.
- **Dual-purpose tags**: an invite-linked tag is mutually exclusive with task/inventory binding, enforced server-side in both directions (`link-invite` 409s against an existing task/inventory binding; `bindNfcTag`/`bindInventoryNfcTag` 409 against an existing `linkedInviteId`) — not merely a UI convention, and not allowed to coexist.
- **Fresh invite-only tag claim**: `link-invite` auto-claims an unclaimed-but-provisioned UID itself, mirroring `bindNfcTag`/`bindInventoryNfcTag`'s existing auto-claim-on-first-use behavior, rather than requiring a manager to bind the tag to a throwaway task first just to claim it.
- **"Already on a team" copy**: an explicit message when a company-affiliated user taps an invite tag, not a silent no-op, since a manager watching someone tap the wall tag and get no visible reaction will read that as broken. Exact wording in "As built" below.

## As built

Resolved during implementation (2026-09-15), on top of the review-stage "Decisions" above:

- **Manager-facing link UI, moved to Team (2026-09-16)**: the primary entry point for linking a brand-new, never-claimed tag is now `InviteSheet.tsx`'s own post-generation screen (the one showing the invite's link/short code) — a new `components/ScanChrpForInviteButton.tsx` scans a Ch'rp and links it straight to the invite that was JUST created (`invite._id`, already known client-side, so no invite picker is needed here), so a manager can generate an invite, get the 8-character code, and tap the physical tag to it in one continuous flow — the new hire can then tap it or read the code right after. `POST /api/nfc-tags/[uid]/link-invite` auto-claims the tag in the same request, per the "Decisions" section below, unchanged. `ManageNfcTagsView.tsx`'s old "Link New Ch'rp to an Invite" scan button (which opened `LinkInviteToTagSheet.tsx`'s invite picker) was removed — a brand-new tag can now only be claimed+linked from the Team invite screen, not from Manage Ch'rps. The tag-first flow still exists, unchanged, for an ALREADY-CLAIMED tag: `components/ManageChrpDetailSheet.tsx`'s "Company Invite" section (link/relink/unlink), still backed by `LinkInviteToTagSheet.tsx`'s picker, since that direction genuinely needs to choose among several invites.
- **Picker component**: `components/LinkInviteToTagSheet.tsx` — fetches the company's invites (`GET /api/invites`, which now also returns `shortCode`/`locationId`), sorts reusable (`maxUses > 1`) ones first. Not hard-restricted to reusable-only — a single-use invite is still pickable and simply goes dead after its one redemption, same as a paper link would. Location mismatch isn't pre-filtered client-side (would need duplicating `pickActiveLocationId`'s resolution logic); it's caught server-side with the specific message from the "Decisions" section.
- **Relink/unlink**: built. `POST /api/nfc-tags/[uid]/link-invite` accepts `{ inviteId: null }` to clear the link (any claimed tag belonging to this company, regardless of current link state); the detail sheet's "Unlink" button uses it. Only relinking to a *different* invite while already linked is blocked (unlink first) — switching invites isn't a one-step action.
- **"Already on a team" copy**: "This Ch'rp is a join tag for a different team — you're already on one, so nothing happened." Shown as a `flashScanMessage`-style toast, matching how every other FAB scan failure is surfaced in `components/BottomNav.tsx` — not a dedicated screen.
- **`shortCode` generation scope**: every `Invite`, not just ones created for tag-linking — `POST /api/invites` always generates one alongside `token`. Shown in `InviteSheet.tsx` under "Or share this code" whenever an invite is generated, whether or not it's ever linked to a tag.
- **Code-entry screen**: folded directly into `components/NoCompanyMessage.tsx` (an "Enter invite code" field alongside the existing paste-a-link box), not a new top-level route.
- **FAB scan-results treatment for an invite-tag hit**: `GET /api/tasks/by-nfc-uid` returns a distinct `{ mode: "invite-not-applicable", message }` (checked first, before the ordinary task/inventory lookup — a `NfcTag.findOne({ uid, linkedInviteId: { $ne: null } })` short-circuit) instead of the usual `{ mode: "results", options }`; `BottomNav.tsx` shows it via the same `flashScanMessage` toast every other scan failure uses, not the full-screen "receipt" results shell — this only ever fires for a company-affiliated user (the route 403s a no-company caller before reaching this check), so there's no real "results" to show.
- **Auto-refill on tag-scan redemption (2026-09-16)**: a single-use invite (`maxUses: 1`, the default) linked to a physical Ch'rp — e.g. an onboarding clipboard by the front door meant to be tapped by every new hire — previously went permanently dead after its one redemption, since nothing repointed the tag at a fresh invite. `lib/invites.ts`'s new `refillTagInviteIfExhausted(tagUid, redeemedInviteId)` is called from `POST /api/nfc-tags/[uid]/redeem-invite` right after a successful, non-idempotent redemption: if the just-redeemed `Invite` is now exhausted (`useCount` reached `maxUses`), it clones a fresh `Invite` with the same `companyId`/`role`/`locationId`/`createdByUserId`/`maxUses` (new `token`/`shortCode`, a new `expiresAt` 7 days out — same default `POST /api/invites` uses) and atomically repoints `NfcTag.linkedInviteId` at it, scoped to `{ uid, linkedInviteId: <the exhausted invite's id> }` so a manager who manually relinked/unlinked the tag in the same moment isn't clobbered. This preserves "one invite per redemption" tracking (each hire still has their own distinct `Invite` document/audit row) while the physical tag itself never goes cold — the next tap just works, no manual relink. Best-effort and awaited (not fire-and-forget, since a Vercel function can freeze once the response is sent): a refill failure only means the *next* tap needs a manual relink, never that the hire who just redeemed failed to join. Scoped to the tag-scan path only — token-link and typed-shortCode redemption aren't refilled, since neither has a physical object whose "always works" continuity this is protecting; a manager redeeming those manually can just generate a new invite. A *reusable* invite (`maxUses > 1`) linked to a tag also benefits once it finally runs out its full cap, though that's an edge case this wasn't primarily built for.

## Deferred (not built)

- Universal Links cold-start (no app installed yet) — see "Depends on" below, unchanged from the original scope cut.
- Timeclock coexistence — see "Future" below, unchanged.
- IP-based rate limiting for `POST /api/invites/redeem-code` — the shipped limiter is per-`userId` only (see "Rate limiting"), since this app has no edge/middleware layer to read a real client IP from.

## Future: coexisting with timeclock (not built, do not implement yet)

When timeclock is designed, the same physical tag may need to serve double duty: a signed-in company member taps it to clock in/out, while an unaffiliated user taps the identical physical tag to join. The branch logic in this doc (decide on the *scanning user's* company membership, not on tag ambiguity) is written so that addition should slot in cleanly later — the `scanningUser.companyId is already set` branch above is exactly where a future clock-in/out call would go — but no clock-in/out logic, model, or route should be added as part of this spec. That is a separate, not-yet-designed feature.

Note: the mutual-exclusivity rule adopted above (an invite-linked tag can't also be task/inventory-bound) is scoped to *this* spec's targets specifically — it should not be read as a precedent that timeclock binding must also be exclusive with invite-linking. Timeclock's own design should make that call independently, since "tap to clock in" and "tap to join" are plausibly meant to share one tag by design (that's the whole premise of the "coexisting" scenario above), unlike task-completion/invite which this spec found were not meant to share one.

## Depends on

[`team-invites.md`](team-invites.md) for the `Invite` model and `redeemInvite()` — this spec adds entry points into that flow, not a new one. [`nfc.md`](nfc.md) for the tag registry/claim model this reuses unchanged. Universal Links (cold-start: no app installed yet) is a related but separate, not-yet-scoped piece of work — this spec assumes the app is already installed and the user is signed in.
