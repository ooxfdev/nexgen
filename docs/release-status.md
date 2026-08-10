# Nexgen Release Status

## Current Release

**R0 — FOUNDATION**  
State: **IN_PROGRESS**

## Current Part Status

| Part | Status | Notes |
|---|---|---|
| R0.1 Repository Audit | COMPLETE | New-repo assessment documented |
| R0.2 Architecture Foundation | IMPLEMENTED / verification pending | Boundaries, ADRs, dependency rules added |
| R0.3 Environment Isolation | DEVELOPMENT CONNECTED / Staging+Production pending | Dedicated Nexgen Development exists; Staging/Production still required |
| R0.4 Database Foundation | DEVELOPMENT VERIFIED | Four versioned migrations applied; RLS/security advisors verified in Development |
| R0.5 Telegram Identity | COMPLETE | Telegram OIDC login + real Member / Non-member / Join / Leave E2E verified against Development |
| R0.6 Permission Engine | COMPLETE | Central request permission guard + live Member 403 / unauthenticated 401 smoke + Development role/privilege validation |
| R0.7 Internationalization Foundation | COMPLETE | English-first locale architecture, normalized international preferences, Intl formatting, public-string guard, hosted TypeScript/build + Preview runtime smoke verified |
| R0.8 Design System | COMPLETE | Shared primitives, tokens, responsive shell, accessibility/state foundations, enforcement tests |
| R0.9 CI/CD | IMPLEMENTED / GITHUB ACTIVATION PENDING | Critical Gate, migration replay, gated Vercel Preview/Staging/Production workflow; GitHub account/repo connection still required |
| R0.10 Feature Flags | IMPLEMENTED (server evaluator) | DB-backed evaluator contract |
| R0.11 Observability | IMPLEMENTED (baseline) | Structured logger + health endpoint |
| R0.12 Security Baseline | DOCUMENTED / external verification pending | RLS/auth/security checklist |
| R0.13 Backup / Recovery | DOCUMENTED / restore drill pending | Recovery runbook |

## R0 Exit Criteria

R0 must **not** be marked COMPLETE yet.

Blocked external verification:

- Local dependency installation remains unavailable in the packaging runtime; hosted Vercel dependency installation, framework TypeScript checking, and `next build` are verified PASS. A dedicated hosted ESLint gate remains pending.
- Development Supabase is connected and verified; dedicated Staging and Production environments are still pending.
- Telegram OIDC credentials are configured in Vercel Preview and real member/non-member/join/leave E2E has passed.
- Vercel Preview runtime smoke has passed; a formal isolated Staging environment and staging smoke remain pending.
- Backup/restore drill still requires a suitable non-production recovery target.

The repository is ready for those validation steps without changing architecture.

## Local validation completed

- Foundation structural verification: **PASS**
- Dependency-free foundation/security/permission/i18n tests: **40/40 PASS**
- TypeScript/TSX syntax transpilation baseline: **46/46 files PASS**; hosted framework TypeScript check is also PASS
- Hosted framework typecheck/build: **PASS on Vercel**; hosted ESLint gate pending; local dependency-backed run remains unavailable
- A committed `package-lock.json` is now mandatory for Production. The included `Bootstrap package lock` GitHub workflow generates it once the repository is connected; the packaging runtime cannot reach the public npm registry.


## 2026-08-09 hardening continuation

- Removed unused Supabase SSR/browser session adapters from R0 to keep Telegram + Nexgen signed session as the single authentication boundary.
- Added `202608090002_r0_foundation_hardening.sql`.
- Feature flag control data is now server-only.
- Sensitive identity/control tables explicitly revoke browser roles.
- Added database-owned `updated_at` triggers.
- Existing connected Supabase projects were inspected but intentionally not reused because they belong to other applications; Nexgen environment isolation still requires dedicated infrastructure.

## 2026-08-09 connected Development environment

- `OXF Trader Workspace` was paused with owner authorization to free the Supabase Free-plan project slot; it can be restored later.
- Created dedicated Supabase project `Nexgen Development` in Singapore (`ap-southeast-1`), project ref `pyhuahwdjinzeigrjkeo`.
- Applied R0 migrations successfully, including new `202608090003_r0_advisor_hardening.sql`.
- Database verification: 12/12 public R0 tables have RLS enabled; 4 roles, 14 permissions, 43 role-permission grants, 6 disabled feature flags.
- Supabase Security Advisor: **0 findings** after hardening.
- Performance Advisor: no unindexed-FK findings; only unused-index INFO notices on the traffic-free new database.
- R0.3 remains partial because Staging and Production are not yet created.
- R0.4 Database Foundation is now **CONNECTED / DEVELOPMENT VERIFIED**. Fresh-environment recreation still needs a formal restore/recreate drill before R0 exit.
- R0.5 still requires Nexgen Telegram credentials and real member/non-member E2E.


## 2026-08-09 R0.5 continuation

- Applied `r0_telegram_identity_atomic` to `Nexgen Development`.
- Added atomic first-login bootstrap, explicit member/locked/unavailable destinations, protected Home access, stale membership recheck, and authenticated manual recheck.
- Synthetic Development DB integration test passed and test data was removed.
- Local dependency-free/contract validation is now 19/19 PASS; source syntax transpilation passes 36/36 files.
- Supabase Security Advisor remains 0 findings.
- Real Telegram E2E is the remaining R0.5 blocker because no Nexgen bot token / bot username / community chat ID has been supplied.

## 2026-08-09 Vercel build gate

- Created Vercel Next.js project `nexgen-r0-preview` (`prj_g58YkhFl5TvVtYWQSlKdEBeeeDia`).
- Hosted dependency installation: PASS.
- Production compile: PASS.
- Framework TypeScript check: PASS.
- Static generation: PASS.
- Latest app deployment: READY.
- Fixed `Card` to forward standard section DOM props after production TypeScript caught the `id` prop mismatch.
- Moved Next.js `typedRoutes` to the supported top-level configuration.
- Marked membership-protected Home as `force-dynamic` so server session secrets are request-time only.
- Dependency-free test suite after fixes: **20/20 PASS**.
- Project Environment Variables are not yet present in Vercel because the connected Vercel action surface does not expose environment-variable mutation. Secrets were not embedded into source as a workaround.
- Real Telegram login/member flow remains pending until Vercel runtime secrets are configured and the deployment is refreshed.


## 2026-08-09 R0.6 Permission Engine validation

- Added `src/identity/services/authorization.ts` as the centralized server request guard.
- API routes request typed permission keys and do not inspect privileged role names directly.
- Refactored admin-only feature-flag checks to use `admin.system` permission rather than `roles.includes("admin")`.
- Development DB permission matrix verified: Member has no admin permissions; Moderator has scoped moderation/review and no admin/prop-manage permission; Admin has `admin.system`.
- Development DB privilege verification: `anon` and `authenticated` have no SELECT/INSERT/UPDATE access to `user_roles`, and no SELECT/UPDATE access to `memberships`.
- Unauthenticated `/api/admin/ping` on Vercel returns `401 unauthorized` server-side.
- Dependency-free test suite: **32/32 PASS**.
- Module boundary/cycle check: PASS across 42 source files.
- TypeScript/TSX syntax transpilation: PASS across 42 source files.
- Final R0.6 live Member smoke verified: logged-in ordinary Member request to `/api/admin/ping` returned `403 forbidden`. R0.6 is complete.


## 2026-08-09 R0.7 Internationalization Foundation completion

- English remains the explicit public default locale with typed localization keys and safe fallback normalization.
- Server-side international profile resolution covers country, timezone, preferred language, account currency, date format, and number format.
- Date, number, and currency presentation use centralized `Intl` formatting helpers; business values remain canonical.
- Public auth/dashboard copy is routed through the English catalog and a dependency-free scanner blocks common hardcoded public JSX strings.
- Local validation: foundation verify PASS; module boundary/cycle check PASS; public-string scan PASS; **40/40 tests PASS**; TypeScript/TSX syntax transpilation **46/46 PASS**.
- Hosted Vercel deployment `dpl_BmUpHewW4i9NYvFgi6ey3vE6QdDY`: dependency install PASS, production compile PASS, framework TypeScript PASS, static generation PASS, deployment READY.
- Stable Preview runtime smoke: `/api/health` returned HTTP 200 and Telegram OIDC start returned HTTP 307 to Telegram with PKCE/state/nonce.
- Existing Development profiles were verified with safe defaults (`UTC`, `en`, `USD`, `YYYY-MM-DD`, `en-US`).
- Temporary checksum-verified build transport rows were deleted after deployment; remaining temporary rows: 0.
- R0.7 exit condition is satisfied. R0 Foundation overall remains IN_PROGRESS.


## 2026-08-10 R0.9 CI/CD implementation

- Replaced the baseline CI workflow with a gated `Nexgen CI/CD` pipeline.
- Critical automated checks now cover foundation contracts, module boundaries, i18n, design-system enforcement, migration static validation, tests, ESLint, TypeScript, production build, and Docker-backed Supabase migration replay.
- Added a stable `Critical Gate` job. Preview, Staging-candidate, and Production jobs depend on this gate.
- Added `vercel.json` with `git.deploymentEnabled=false` so automatic Vercel Git deployments cannot bypass CI once a repository is connected.
- Production additionally requires a committed `package-lock.json`.
- Added a one-time `Bootstrap package lock` GitHub workflow because the packaging runtime cannot access the public npm registry.
- Local dependency-free R0.9 validation: CI contract PASS, migration static validation PASS, full dependency-free suite **50/50 PASS**.
- Hosted activation is not yet proven: the connected GitHub tool currently reports no installed GitHub account/repository. R0.9 must remain incomplete until a real PR/push pipeline demonstrates that failed critical checks prevent Production deployment.
