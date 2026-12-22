> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Observability — Errors, Events, Usage

**STATUS: Phase 1 + push logging BUILT. Phases 2-5 (API wrapper, cron
`CronRun`, usage metrics/Health tab, developer alerts) are planned — see the
plan in this PR's description.**

Three layers, each answering one question:

| Layer | Question | Tool |
|---|---|---|
| Errors | What broke, for whom? | GlitchTip (free tier) |
| Events | What happened / did the job run? | `lib/log.ts` `logEvent` (Vercel Runtime Logs) |
| Usage | Who's using it? | *(planned)* Mongo aggregations in the Admin Console |

## Error monitoring (GlitchTip)
Backend is **GlitchTip's free tier**, chosen because Sentry's free plan wasn't offered after signup (only a 14-day paid trial) and a monitoring bill was a risk.

**About the "sentry" names that remain.** GlitchTip has no SDK of its own; it is built to be used with Sentry's, so the npm package `@sentry/nextjs` stays. That name is confined to three places and nowhere else in the app:
- `lib/error-reporting.ts` — the only module that imports the SDK. The rest of the app calls `captureError` / `setErrorContext` / `initErrorReporting` / `captureRequestError`.
- `next.config.mjs` — the SDK's build wrapper (`withSentryConfig`).
- `sentry.{server,edge,client}.config.ts` — filenames the SDK's v8 build wrapper requires (they only call `initErrorReporting`).

Switching SDK or backend later means editing those, not the call sites.

- Init: the three config files above; `instrumentation.ts` registers server/edge and exports `onRequestError`. SDK is **v8**: the client file is injected by the build wrapper; `instrumentation-client.ts` is a v9+ convention and is NOT loaded on v8.
- **Disabled when no DSN is set** (local dev / `SKIP_AUTH`).
- No source-map upload and no SDK build telemetry (`sourcemaps.disable`, `telemetry: false`): a monitoring account can never fail or slow a build. Trade-off: browser stack traces are minified.
- No performance tracing (`tracesSampleRate: 0`) — free-tier event quota is spent only on errors. Offline-induced fetch failures are ignored client-side (`ignoreErrors`).
- Every event is tagged `companyId` / `locationId` / `role` and `user.id` only, set via `setErrorContext` in `lib/session.ts`'s `resolveSessionUser()`. No name/email.
- `lib/error-scrub.ts` (`beforeSend`) strips request bodies (formData, photo URLs), cookies, auth headers.
- `app/error.tsx` and `app/global-error.tsx` capture render errors and show a `ref:` digest.
- Covers JS errors inside the Capacitor WebView (server-URL mode). Native Swift crashes: deferred (needs Xcode to verify).

## logEvent
`logEvent(event, level, { companyId, userId, locationId, requestId, err, ...})` — pass `err` on an error-level event to serialize the stack into the log line **and** forward it to GlitchTip (via `captureError`) with the event name and tenant tags.

## Event catalog (push)
- `push.sent {companyId, title, tokens, failed}` — one per send batch (warn if any failed)
- `push.no_tokens` (warn) — alert targeted users but none has a registered device
- `push.apns_error` (error) — APNs rejected a send; includes `reason`, `environment`
- `push.token_pruned` — dead token deleted (`BadDeviceToken`/`Unregistered`)

## Triage
- Push not arriving → search `push.no_tokens` / `push.apns_error` for the company; check PushToken `environment`.
- User reports an error → the `ref:` digest on the error screen; search GlitchTip/Vercel logs.

## Environment
`GLITCHTIP_DSN` and `NEXT_PUBLIC_GLITCHTIP_DSN` — both set to the GlitchTip project DSN (the `NEXT_PUBLIC_` one is baked into the browser bundle at build, so redeploy after setting). Nothing else.
