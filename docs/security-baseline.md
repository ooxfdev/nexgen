# R0 Security Baseline

## Goal

R0.12 closes the Foundation security baseline with executable and hosted evidence. The exit condition is **no unresolved P0 security issue**. This does not imply that every post-launch hardening item is complete.

## Implemented boundaries

- Public browser Telegram login uses OIDC with state, PKCE and nonce.
- The legacy Telegram Login Widget callback can no longer create a Nexgen session; it redirects to the OIDC start route.
- Telegram Mini App `initData` is verified server-side with signature and freshness checks.
- Browser POST routes that create, clear or refresh access state reject explicit cross-site `Origin` / `Sec-Fetch-Site` requests.
- Signed HttpOnly session cookies use HMAC integrity, expiry validation, `SameSite=Lax`, and `Secure` outside Development.
- Constant-time signature comparison is used in Telegram and session verification code.
- Server-only service-role, bot and session secrets are not exposed to browser code.
- All R0 public tables have RLS enabled.
- Browser roles cannot mutate identity, membership, role-assignment or feature-control tables.
- Users cannot self-assign roles or self-change membership state.
- Administrative API access goes through the centralized permission boundary (`admin.system`).
- Health and structured observability surfaces are designed not to expose credential material.
- Sensitive auth/recheck endpoints include an in-process baseline rate limiter.

## Executable security proof

`tests/security-runtime.test.mjs` executes the cryptographic and request-boundary behavior rather than only checking source strings:

- valid Telegram Web Login HMAC data verifies;
- tampered Telegram Web Login data is rejected;
- stale and excessively future Telegram authorization timestamps are rejected;
- valid Telegram Mini App `initData` verifies and tampered user data is rejected;
- valid Nexgen session tokens round-trip while payload tampering, signature tampering and expiry are rejected;
- same-origin mutation metadata is accepted and explicit cross-site mutation metadata is rejected.

Contract tests additionally require the legacy Web Login route to remain unable to create a session and require the Mini App, membership recheck and logout mutation paths to use the origin guard.

## Live Development data-boundary evidence — 2026-08-10

- All 12 R0 `public` tables report RLS enabled.
- `anon` / `authenticated` direct table privileges are limited to `SELECT` on the non-sensitive role/permission catalog (`roles`, `permissions`, `role_permissions`).
- `storage.buckets` is empty; R0 currently has no active Supabase Storage exposure surface.
- Supabase Security Advisor reports zero security findings.
- The atomic Telegram identity bootstrap function is defined with a fixed `search_path`, validates Telegram identity input, and is executable only by `service_role` in the versioned migration.

## Threat review status

- **Telegram spoofing / replay:** signature, issuer/audience/nonce (OIDC), and freshness checks; legacy browser session callback retired.
- **Sessions:** HMAC integrity + expiry + HttpOnly/SameSite/Secure cookie controls; executable tamper tests.
- **IDOR:** current member-facing APIs derive the acting user from the verified session rather than accepting an arbitrary user ID.
- **RLS / privilege escalation:** live RLS and browser-grant evidence plus deny policies and centralized role checks.
- **Secret handling:** server-only env boundary and redacted observability; exposed pre-production secrets must still be rotated before public Production.
- **Storage access:** no R0 buckets exist. Future storage features must define private bucket/policy boundaries before launch.
- **Rate limiting:** sensitive routes have a process-local baseline limiter. Shared/global limiting remains a scale hardening item.
- **Admin boundaries:** admin API route requires `admin.system`; role assignment remains server-controlled.
- **XSS:** reviewed R0 identity/UI surfaces render user-controlled identity values as React text and do not require raw HTML rendering.
- **CSRF / login CSRF:** OIDC state protects browser login; state-changing browser POST routes reject explicit cross-site mutation metadata and session cookies remain `SameSite=Lax`.

## Hosted verification still required before marking R0.12 COMPLETE

Promote this hardening through the normal PR → Preview → `develop` Staging candidate flow, then verify protected hosted behavior for the legacy login bridge, cross-origin POST rejection, unauthenticated admin denial and health surface. Re-run Supabase Security Advisor after the hosted proof.

## Known production hardening items

The current rate limiter is process-local, which is useful as a baseline but is not globally consistent across multiple serverless instances. Before public scale, move rate-limit state to a durable/shared store or gateway without changing endpoint contracts.

Before public Production traffic, rotate every pre-production credential that has been exposed outside its intended secret store, configure fresh Production-only values, and verify that runtime logs contain no credential values.

## R0 hardening — 2026-08-09

- Telegram + Nexgen signed session is the only application authentication/session boundary in R0.
- Supabase Auth/SSR session helpers are intentionally not introduced in R0 to avoid parallel auth sources of truth.
- `feature_flags` is server-only; browser roles cannot read rollout allow-lists or control-plane state.
- Sensitive identity/control tables explicitly revoke `anon` and `authenticated` privileges in migration `202608090002_r0_foundation_hardening.sql`.
- Database triggers maintain `updated_at` for mutable R0 tables.
