# Nexgen Release Status

## Current Release

**R0 — FOUNDATION**  
State: **IN_PROGRESS**

## Current Part Status

| Part | Status | Notes |
|---|---|---|
| R0.1 Repository Audit | COMPLETE | New-repo assessment documented |
| R0.2 Architecture Foundation | IMPLEMENTED / verification pending | Boundaries, ADRs, dependency rules added |
| R0.3 Environment Isolation | BOOTSTRAP MODE / dedicated Production pending | Local/CI Development + cloud hosted QA; dedicated Staging/Production data isolation remains pending |
| R0.4 Database Foundation | DEVELOPMENT VERIFIED | Four versioned migrations applied; RLS/security advisors verified in Development |
| R0.5 Telegram Identity | COMPLETE | Telegram OIDC login + real Member / Non-member / Join / Leave E2E verified against Development |
| R0.6 Permission Engine | COMPLETE | Central request permission guard + live Member 403 / unauthenticated 401 smoke + Development role/privilege validation |
| R0.7 Internationalization Foundation | COMPLETE | English-first locale architecture, normalized international preferences, Intl formatting, public-string guard, hosted TypeScript/build + Preview runtime smoke verified |
| R0.8 Design System | COMPLETE | Shared primitives, tokens, responsive shell, accessibility/state foundations, enforcement tests |
| R0.9 CI/CD | COMPLETE | Hosted PR Preview, develop Staging candidate, failed-gate Production block, passing gated Production deploy and health smoke all verified |
| R0.10 Feature Flags | COMPLETE | Typed definitions, server-only DB adapter, admin/internal beta and deterministic user/percentage rollout verified by hosted CI and Staging |
| R0.11 Observability | COMPLETE | Correlated structured request telemetry, recursive secret redaction, slow/failure events, health check and protected Production runtime proof verified |
| R0.12 Security Baseline | COMPLETE | Executable crypto/tamper tests, OIDC/login-CSRF hardening, cross-site mutation rejection, hosted Staging proof, live RLS and zero Security Advisor findings |
| R0.13 Backup / Recovery | COMPLETE | Zero-cost non-production recreate drill, migration-history verification, and recovery runbook proven in hosted CI |

## R0 Exit Criteria

R0 must **not** be marked COMPLETE yet.

Blocked external verification:

- The zero-cost bootstrap topology uses local/CI Development and the existing Nexgen cloud data project for hosted QA; a separate Production data environment is still pending.
- Telegram OIDC credentials are configured in Vercel Preview and real member/non-member/join/leave E2E has passed.
- CI/CD Staging candidate deployment and health/security smoke pass, but R0.3 still requires Staging to be testable without touching a separate Production data environment.

## R0.9 hosted validation — 2026-08-10

- GitHub repository `ooxfdev/nexgen` is active with the full R0 source tree and committed dependency lock.
- Application Quality passed foundation verification, module boundaries, i18n guard, design-system guard, CI/CD contract guard, migration static guard, tests, ESLint, TypeScript and Next.js production build.
- Supabase Migration Replay passed from an empty local database on GitHub Actions.
- A failing production-build run proved the negative path: `Critical Gate` failed and Production Deployment was skipped.
- A passing `main` run proved the positive path: `Critical Gate` passed, Vercel linked/pulled configuration, built the exact Production artifact and deployed it successfully; Vercel reported Production `READY` and `/api/health` returned HTTP 200.
- Real PR #1 from `ci/r09-hosted-proof` to `develop` passed `Critical Gate` and Pull Request Preview; Vercel created a READY Preview deployment.
- The PR was merged to `develop`; the resulting push passed Application Quality, Migration Replay, Critical Gate and Staging Deployment. The Vercel Staging candidate was READY and `/api/health` returned HTTP 200.
- Vercel automatic Git deployments remain disabled, so the workflow gate remains the deployment authority.

R0.9 is **COMPLETE** because the roadmap exit condition is proven: failed critical checks block Production. Repository branch rules requiring `Critical Gate` remain recommended defense-in-depth hardening, not an R0.9 exit blocker.

## R0.10 hosted validation — 2026-08-10

- Feature-flag keys are typed centrally and aligned with the six rows seeded by the R0 foundation migration.
- `public.feature_flags` remains server-only; the Supabase adapter reads it with the server service-role client and delegates decisions to the shared evaluator.
- Evaluation supports the global kill switch, `admin_only`, explicit user allow-list beta and deterministic percentage rollout without replacing permissions, membership checks or RLS.
- The roadmap exit test executes the actual TypeScript evaluator: an enabled admin-only flag returns `true` for a context with `admin.system` and `false` for a normal member context.
- Additional tests cover allow-list beta, 0%/100% rollout boundaries, disabled override, DB-adapter wiring and seeded-definition alignment.
- Hosted PR validation passed 56/56 tests, ESLint, TypeScript, Next.js production build, Supabase migration replay, `Critical Gate` and Pull Request Preview.
- The R0.10 PR was merged to `develop`; the resulting Staging pipeline passed Application Quality, Migration Replay, `Critical Gate` and Staging Deployment.
- Vercel reported the R0.10 `develop` deployment `READY`, and its `/api/health` endpoint returned HTTP 200.

R0.10 is **COMPLETE** because the roadmap exit test and the server-side rollout architecture are both proven in hosted CI/Staging.

## R0.11 hosted validation — 2026-08-10

- Request observability uses stable structured events with correlation IDs, recursive secret redaction and explicit started/completed/slow/failed lifecycle signals for important routes.
- The final config-failure regression fix was promoted through PR #11. The resulting `main` run passed Application Quality, Supabase Migration Replay, `Critical Gate` and exact Production Deployment.
- Vercel deployment `dpl_4TaVfi3vkASeWDpMo4XH1ExzTr7d` is Production `READY` for commit `84fcddba6ff67468dd3612708d16960400493204`.
- An authenticated `vercel curl` smoke against the protected deployment returned HTTP 200 from `/api/health` without disabling Deployment Protection.
- A safe Telegram OIDC callback without credentials returned the existing HTTP 307 failure redirect and echoed `x-nexgen-request-id: r011-proof-84fcddba-20260810`.
- Vercel Runtime Logs contained `telegram.oidc_callback.started` and `telegram.oidc_callback.failed` with the same request ID, route, status and duration. The failure identified the missing runtime configuration by variable name only; no secret value, token, cookie, OAuth code or PKCE material was emitted.
- The proof exposed a separate Production configuration gap. That is an environment-readiness issue under R0.3 and does not weaken the R0.11 telemetry proof.

R0.11 is **COMPLETE** because a failed important Production request is now directly investigable from hosted runtime telemetry by correlation ID without exposing credential material.

## R0.12 hosted validation — 2026-08-10

- Security review covered Telegram authentication, signed sessions, membership access, admin authorization, rate limiting, server-side Supabase access, RLS migrations, storage state, observability and user-controlled rendering surfaces.
- The legacy Telegram Login Widget callback is retired as a session-creation path and now bridges to OIDC so browser login always uses state + PKCE + nonce.
- Mini App login, membership recheck and logout reject explicit cross-site browser mutation metadata.
- Executable tests exercise valid and tampered Telegram HMAC payloads, stale/future authorization timestamps, signed-session tampering/expiry and mutation-origin decisions.
- PR #15 passed Application Quality, Migration Replay, `Critical Gate` and Pull Request Preview before merge.
- The resulting `develop` commit `cb7a754c832788369af6ce126abe65ff9e7626da` passed Application Quality, Migration Replay, `Critical Gate` and Staging Deployment.
- Vercel deployment `dpl_HsogtBka9nzHxzkePy9FBGcss2ES` is `READY` for that exact Staging commit.
- Protected runtime proof returned: health 200, legacy Telegram bridge 307 to OIDC without a Nexgen session cookie, Mini App cross-site POST 403, membership recheck cross-site POST 403, logout cross-site POST 403, and unauthenticated admin ping 401.
- The proof used GitHub Actions secret masking and emitted no credential values.
- Supabase Security Advisor was re-run after hosted proof and returned zero findings.

R0.12 is **COMPLETE** because the reviewed R0 surface has no unresolved P0 security issue and its critical browser/auth/data boundaries are backed by executable plus hosted evidence.

## R0.13 hosted validation — 2026-08-10

- The backup/recovery runbook now separates migration/schema recreation, logical database data backups, and Storage object recovery rather than treating a database backup as a complete system backup.
- The current Free-plan operating strategy uses logical database exports kept outside the live project for important user data, while committed migrations remain the authoritative schema recreation path.
- CI's destructive recovery drill is explicitly local-only: it starts a fresh local Supabase stack, runs `supabase db reset --local --no-seed`, verifies the recreated migration history with `supabase migration list --local`, and shuts the stack down without retaining the CI database volume.
- Recovery contract tests prohibit a linked remote reset in CI and document that Production must never be a destructive drill target.
- PR #20 run #85 (`31402610749`) on commit `099f200c1fcd3fd9d911fe1112ca34beaa2386fc` passed Application Quality, Migration Replay, post-recreate migration-history verification, `Critical Gate`, and Pull Request Preview.
- The drill used the GitHub Actions local Supabase stack only; no hosted Production database was used for destructive recovery testing.

R0.13 is **COMPLETE** because a non-production recreate workflow has been executed successfully on hosted CI and the database, Storage, migration, and disaster-recovery strategies are documented.

R0 Foundation overall remains **IN_PROGRESS** until all Foundation exit criteria pass.
