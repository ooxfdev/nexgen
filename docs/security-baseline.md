# R0 Security Baseline

## Implemented boundaries

- Server-side Telegram login verification.
- Server-side Telegram Mini App `initData` verification.
- Freshness checks on Telegram authorization data.
- Signed HttpOnly session cookie.
- Constant-time signature comparison.
- Server-only service-role and bot secrets.
- RLS-enabled core tables.
- Users cannot self-assign roles.
- Users cannot self-change membership tier.
- User-owned settings/profile rows are scoped by owner.
- Audit-log tables are not directly mutable by normal clients.
- Admin/service operations are separated from client-safe Supabase usage.
- Health endpoint exposes no secrets.
- Structured logger is designed for redacted metadata.
- Sensitive auth/recheck endpoints include an in-process baseline rate limiter.

## Threat checklist for staging

- Telegram spoofing
- replay/stale auth payload
- session cookie tampering
- IDOR
- RLS bypass
- privilege escalation
- service-role leakage
- private storage exposure
- XSS/CSRF where applicable
- brute-force/rate abuse
- bot abuse
- admin boundary abuse

## Remaining before R0 COMPLETE

Run authenticated E2E and security tests in Staging using real Supabase/Telegram configuration.

## Known production hardening item

The current rate limiter is process-local, which is useful as a baseline but is not globally consistent across multiple serverless instances. Before public scale, move rate-limit state to a durable/shared store or gateway without changing the endpoint contracts.

## R0 hardening — 2026-08-09

- Telegram + Nexgen signed session is the only application authentication/session boundary in R0.
- Supabase Auth/SSR session helpers are intentionally not introduced in R0 to avoid parallel auth sources of truth.
- `feature_flags` is server-only; browser roles cannot read rollout allow-lists or control-plane state.
- Sensitive identity/control tables explicitly revoke `anon` and `authenticated` privileges in migration `202608090002_r0_foundation_hardening.sql`.
- Database triggers maintain `updated_at` for mutable R0 tables.
