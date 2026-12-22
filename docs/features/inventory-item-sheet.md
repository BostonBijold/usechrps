> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Par Sheet Item Sheet — Draggable Peek/Full Bottom Sheet

**Status: BUILT.**

Replaces navigating to `/inventory/<itemTypeId>` (the Par Sheet list, the
NFC FAB's "scan to open" shortcut, and the mobile Reports → Inventory tab)
with a **draggable bottom sheet** that layers over whatever page is
already current. Full-page navigation felt heavy for what's usually a
quick "log a new count" action, and it was actively wrong for the FAB
case: scanning a tag from `/tasks` (or anywhere else) used to yank the
user away to `/inventory`, losing whatever screen they were on. The
sheet solves both — it opens on top of the current page, and the URL
still stays in sync (real, back-button-closeable, shareable state, not a
silent client-only overlay).

No gesture library is installed or added — drag mechanics are hand-rolled
Pointer Events, following the one existing drag implementation in this
codebase, `lib/useRingDrag.ts` (the timer ring drag), for idiom.

## Peek and full states

- **Peek** (default on every open): header row (grip, item name, close
  `X`, manager-only edit pencil) + the merged `[-] value/par [+]`
  `CountStepper` card + "Logged X ago by Y"/"Not yet logged" + below-par
  line + Save/Save-via-NFC row + any save error. This is
  `components/InventoryItemDetailContent.tsx` — the exact same
  presentational component the full-page route renders, not a parallel
  copy.
- **Full** (dragged/tapped open): everything in peek, plus the Recent
  History list (`components/InventoryItemHistoryList.tsx`, also shared
  verbatim with the full page), scrollable within the panel's own bounded
  height once it hits its 90vh cap.

`InventoryItemDetailContent`/`InventoryItemHistoryList` are two separate
components (not one gated by a boolean prop) specifically so
`components/InventoryItemSheet.tsx` can measure each one's real rendered
height independently via `ref`s + `ResizeObserver` — see "Drag mechanics"
below.

## URL sync

Two query params drive the sheet, read by the layout-mounted host
(`components/InventoryItemSheetHost.tsx`, `useSearchParams()`):

- `openParItemId` — the item to show. Present = sheet open.
- `verifiedNfcUid` — carried over unchanged from the NFC FAB flow,
  pre-satisfies `alreadyVerified` exactly like the full page's own
  `preVerifiedNfcUid` prop does.

**Opening** is always `router.push` (never `replace`), done by each
caller (`components/InventoryView.tsx`'s row taps,
`components/reports/InventoryTab.tsx`'s row taps and below-par callout,
`components/BottomNav.tsx`'s FAB resolution) onto its OWN current
pathname — e.g. `${pathname}?openParItemId=${id}`. Pushing (not
replacing) is what lets the browser/hardware back button close the sheet
without losing whatever page it was opened over.

**Closing** (backdrop tap, drag-to-dismiss, the explicit `X`, or archiving
from the nested edit sheet) also does `router.push`, built from
`new URLSearchParams(searchParams.toString())` with `openParItemId`/
`verifiedNfcUid` deleted — `URLSearchParams`-based removal (not string
slicing) is what correctly preserves any OTHER query params already on
whatever page the sheet was opened over. It strips the params and stays
on the current page; it does not rely on `router.back()`.

`components/BottomNav.tsx`'s FAB branch reads `window.location.search`
directly (not `useSearchParams()`) when building the open URL —
deliberately, since `BottomNav` is mounted globally and adding
`useSearchParams()` there would force a Suspense boundary around every
page in the app, a much bigger blast radius than the sheet host's own
already-scoped usage. Reading `window.location` inside an event handler
(not during render) is safe, the same exemption `handleScanToOpen`
already relies on elsewhere in that file for `Capacitor.isNativePlatform()`/
`new Date()`.

## Drag mechanics

`lib/client/useSheetDrag.ts` is a single vertical degree of freedom: it
tracks one `offsetPx` added to whichever committed snap point
(`"peek"`/`"full"`) is current, following `lib/useRingDrag.ts`'s idioms
(`setPointerCapture`, `preventDefault()` to block competing native
scroll/selection, a ref-mirrored `isDragging`/`offsetPx` pair so a
memoized `onPointerUp` handler never reads a stale value mid-gesture).

**Fixed v1 thresholds — simplest reasonable design, not a confirmed final
one** (same "ship the simplest workable interaction first" precedent as
`CountStepper`'s flat ±1 step with no hold-to-accelerate, see
`par-sheet-linking-refinements.md`'s own step-size caveat):

- Release position alone decides the outcome — **no velocity tracking**.
- Dragging down from peek past a fixed 80px threshold and releasing
  dismisses the sheet entirely; otherwise release snaps to whichever of
  `{peek, full}` the final position is nearer to (simple midpoint).
- Dragging can continue smoothly from peek straight through to dismiss in
  one gesture (no hard clamp at the peek position), so a single swipe can
  peek→dismiss without an intermediate release.
- A plain tap (not drag) on the grip handle also toggles peek⇄full,
  independent of the pointer-drag threshold logic.
- The drag handlers attach ONLY to the sheet's header row (grip + name +
  close + pencil) — never to the Recent History scroll container below
  it, so list scrolling isn't hijacked by the sheet's own drag gesture.

Peek and full are **fixed fractions of the viewport height — 50% and
80%** — tracked via `window.innerHeight` + a `resize` listener, NOT
measured from content. An earlier version measured the peek-content and
Recent History wrappers via `ResizeObserver` and derived heights from
that, but this made the peek/full split depend on how much history a
given item happened to have (a short list left "full" barely taller than
"peek"; a long one pushed "peek" itself around as content reflowed) —
now both are pinned regardless of log count, and the History list simply
scrolls within whatever of "full" it doesn't fill (or overflows). Full
was originally 100% but that left no backdrop visible above the sheet
once expanded — nothing to tap to dismiss, and dragging down read as
"stuck at the top" since there was no gap to drag into before hitting
the header's own drag zone. 80% keeps a visible strip of backdrop above
the sheet at every snap point, so it always reads as a sheet over a page
rather than a second full page.

## Shared logic with the full-page route

`lib/client/use-inventory-item-detail.ts` holds all the state/data-
fetching/save logic (item, logs, the count-input stepper draft, save/NFC
handlers) — extracted verbatim from what used to live inline in
`components/InventoryItemDetailView.tsx`, now called by both that
component (unchanged behavior) and `components/InventoryItemSheet.tsx`.

`submitLog`'s success path deliberately does NOT reset `countInput` to
`""` after a save. It originally did (matching the pre-extraction code),
but `""` reads as `0` (see `pendingCount`), and the stepper's one-shot
`stepperInitialized` init never re-syncs `countInput` from a later
`fetchLogs()` — so a reset here didn't just flash, it stuck permanently,
showing the merged widget as "0/par" (false below-par) after every save
until the component remounted. The value the user just typed and saved
is already correct; there's no live re-check to perform, so the field
simply keeps showing it.

**`app/(app)/inventory/[itemTypeId]/page.tsx` is UNCHANGED** and remains
the real full-page fallback for:

- Direct/bookmarked links.
- The desktop Admin Console's own Reports → Inventory tab
  (`components/console/reports/ConsoleInventoryTab.tsx`) — a swipe-up
  mobile card doesn't fit that wide, mouse-driven, no-bottom-nav surface,
  so it deliberately stays a plain `<Link>` to the full page, untouched
  by this feature.

`app/api/inventory-item-types/[id]/route.ts`'s GET was extended (it
previously had zero client callers) to also return `isManager`/
`notificationSound` alongside the item fields — the sheet host has no
page of its own to receive them as server props from, the way every
other gated screen in this app does. This is a scoped, single-purpose
addition to a route already resolving the session for auth, not a new
generic session-polling endpoint (see `app/api/session/role/route.ts`'s
own comment on why this codebase deliberately doesn't grow that habit).
The full-page route does NOT call this route — it still resolves its own
data directly via Mongoose.

## Nested edit sheet

Tapping the sheet's manager-only pencil opens
`components/ManageInventoryDetailSheet.tsx` (the same editor the full
page and the Manage Inventory hub use), unmodified. It **must render as
a DOM sibling of the outer sheet's transformed panel, never nested
inside it** — a `transform` on an ancestor becomes the containing block
for any `position: fixed` descendant (CSS spec), and
`ManageInventoryDetailSheet` hardcodes `fixed inset-0`/
`fixed bottom-0 left-0 right-0` rules of its own. Nested inside the
outer sheet's `translateY`'d panel, those would resolve against the
wrong box and visually break, with the exact severity depending on the
outer sheet's current drag offset at the moment it's opened. Both
render at equal `z-40`/`z-50`; DOM order (the edit sheet mounts after
the outer backdrop+panel in the same returned fragment) is what makes it
paint on top — no explicit z-index bump needed, but this is subtle
enough that it's worth re-checking by hand after any future edit to
`InventoryItemSheet.tsx`'s structure.

## Which entry points use the sheet vs. the full page

| Entry point | Sheet | Full page |
| --- | --- | --- |
| Par Sheet list row (`InventoryView.tsx`) | ✓ | |
| NFC FAB "scan to open" (`BottomNav.tsx`, any page) | ✓ | |
| Mobile Reports → Inventory tab, main rows + below-par callout (`InventoryTab.tsx`) | ✓ | |
| Console Reports → Inventory tab (`ConsoleInventoryTab.tsx`) | | ✓ |
| Direct/bookmarked `/inventory/<id>` link | | ✓ |

## Open questions / deferred

- **Drag distance threshold and no-velocity-tracking** — simplest v1, not
  confirmed final (see "Drag mechanics" above).
- **Peek at a fixed 50% of viewport** — not content-aware; a very long
  item name plus every warning line showing at once (below-par, "no tag
  bound," save error) could in principle overflow a short/narrow device's
  50vh peek before the Save button is reachable without scrolling. Not yet
  hit in practice; the peek body still scrolls within its own bounds if
  it does (same `overflow-y-auto` region full's history sits in), it just
  wouldn't look intentional.
- **Desktop Admin Console equivalent** — explicitly out of scope; the
  console's own Reports Inventory tab keeps its full-page link.

## Depends on

[`inventory.md`](inventory.md) — the base Inventory/Par Sheet feature
this sheet is a UI layer on top of; the full-page route and its data
model are unchanged.
[`par-sheet-linking-refinements.md`](par-sheet-linking-refinements.md) —
`CountStepper.tsx` (reused as-is inside the sheet) and the "simplest v1,
not confirmed final" framing this doc's own drag-threshold caveats
follow.
