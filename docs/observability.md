# R0.11 Observability

## Goal

A failed important request must be investigable from hosted runtime telemetry without exposing credentials or authentication material.

## Monitoring surface

Nexgen emits one-line structured JSON to stdout/stderr. Vercel Runtime Logs are the hosted error-monitoring and request-investigation surface for R0. Console `error` events are searchable as error-level runtime logs; warnings carry slow-request signals.

No third-party monitoring credential is required for the R0 baseline. A later release may add an external APM/error product without changing the event contract.

## Structured logging

`src/core/observability/logger.ts` emits:

- ISO timestamp
- level
- stable event name
- structured metadata

The logger recursively sanitizes metadata. Keys containing credential concepts such as token, secret, authorization, cookie, service-role key, API key, password, session secret, code verifier and ID token are replaced with `[REDACTED]`. Bearer/Basic credentials and JWT-shaped strings are also redacted when embedded in text.

Do not place raw request bodies, query strings, cookies, access tokens, Telegram OAuth codes, PKCE verifiers, nonces or service credentials in log metadata.

## Request correlation

`src/core/observability/request.ts` assigns a request ID using this priority:

1. validated `x-nexgen-request-id`
2. validated `x-request-id`
3. validated Vercel request ID
4. generated UUID

Important routes return the correlation ID in `x-nexgen-request-id`. Operators can use that value to connect a caller report to the matching structured runtime events.

Only the pathname is logged. Query strings are intentionally excluded because OAuth query parameters can contain short-lived credentials or state.

## Request lifecycle

Observed requests emit:

- `<event>.started` — request accepted by the route
- `<event>.completed` — normal completion
- `<event>.slow` — completion exceeded the route threshold; warning level
- `<event>.failed` — important request failed; error level

Every terminal event includes request ID, method, pathname, status and duration in milliseconds. Route-specific safe metadata such as internal user UUID or membership state may be added.

## Instrumented R0 routes

- Telegram OIDC callback — important authentication request; 2-second slow threshold
- Telegram membership recheck — important access-control request; 1.5-second slow threshold

A failed OIDC callback logs an error event with a correlation ID and a non-secret reason code, then returns the existing safe redirect behavior. Membership failures preserve the existing public error responses while producing correlated server-side telemetry.

## Health check

`GET /api/health` remains a dynamic, non-cacheable health surface. It returns service status, release and timestamp and is used by CI/CD smoke verification after Staging and Production deploys.

## Investigation runbook

For a failed important request:

1. Capture `x-nexgen-request-id` from the response when available.
2. Open Vercel Runtime Logs for the correct project/environment and time window.
3. Search for the request ID or stable event name such as `telegram.oidc_callback.failed`.
4. Review status, duration, safe error reason and route-specific metadata.
5. If the terminal event is `.slow`, inspect upstream/network timing and adjacent events before retrying.
6. Never request or paste raw tokens, cookies, OAuth codes, PKCE verifier values or service credentials into an incident note.

## R0.11 exit proof

Automated tests verify recursive redaction, correlation propagation, failure events, slow-request events, important-route instrumentation and the health-check contract.

Hosted proof on 2026-08-10 used the protected Production deployment for commit `84fcddba6ff67468dd3612708d16960400493204` without disabling Vercel Deployment Protection:

1. `vercel curl` returned HTTP 200 from `/api/health`.
2. A safe Telegram OIDC callback with no OAuth credentials returned the existing HTTP 307 rejection behavior.
3. The response echoed `x-nexgen-request-id: r011-proof-84fcddba-20260810`.
4. Vercel Runtime Logs for the same Production deployment contained both `telegram.oidc_callback.started` and `telegram.oidc_callback.failed` with that exact request ID.
5. The failed event carried method, pathname, status, duration and a safe configuration error. It exposed only the missing variable name, not its value, and contained no token, cookie, OAuth code, PKCE verifier or other authentication material.

This proof satisfies the R0.11 exit condition: a failed important request can be investigated from hosted runtime telemetry using a correlation ID without leaking credentials.

The proof also surfaced a separate environment-readiness defect: `NEXGEN_SESSION_SECRET` is absent from the current Production runtime configuration. Track and remediate that under R0.3 Environment Isolation / Production readiness rather than weakening the observability contract.
