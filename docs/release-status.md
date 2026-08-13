# Nexgen Release Status

## Current Release

**R0 — FOUNDATION**  
State: **COMPLETE**

R0 is the formal current Production release and is complete. R0.3 now has isolated hosted Staging and Production data/storage projects, isolated runtime credentials, an exact R0-only `main` Production deployment, and completed post-cutover runtime/security verification.

## Controlled Parallel Release

**R1 — KNOWLEDGE**  
State: **STABILIZING**

R1 implementation and exit validation remain complete on `develop`. Controlled Production promotion was explicitly authorized on 2026-08-13. The reconciled R1 candidate is **STABILIZING** and is not Production COMPLETE until the exact Production database/application cutover and post-promotion verification pass. R2 has not started.

## Current Part Status

| Part | Status | Notes |
|---|---|---|
| R0.1 Repository Audit | COMPLETE | New-repo assessment documented |
| R0.2 Architecture Foundation | COMPLETE | Modular Monolith docs/ADRs present; module-boundary guard and promoted production build verified |
| R0.3 Environment Isolation | COMPLETE | Dedicated Staging/Production Supabase projects and Vercel credential scopes are isolated; exact R0-only `main` Production cutover, independent runtime/security smoke, protected Staging fingerprint and zero Production Security Advisor findings passed |
| R0.4 Database Foundation | COMPLETE | Fresh migration replay is continuously verified; server-role runtime privileges, RLS and browser privilege boundaries are reproducible from migrations |
| R0.5 Telegram Identity | COMPLETE | Telegram OIDC login + real Member / Non-member / Join / Leave E2E verified against Development |
| R0.6 Permission Engine | COMPLETE | Central request permission guard + live Member 403 / unauthenticated 401 smoke + Development role/privilege validation |
| R0.7 Internationalization Foundation | COMPLETE | English-first locale architecture, normalized international preferences, Intl formatting, public-string guard, hosted TypeScript/build + Preview runtime smoke verified |
| R0.8 Design System | COMPLETE | Shared primitives, tokens, responsive shell, accessibility/state foundations, enforcement tests |
| R0.9 CI/CD | COMPLETE | Hosted PR Preview, develop Staging candidate, failed-gate Production block, passing gated Production deploy and health smoke all verified |
| R0.10 Feature Flags | COMPLETE | Typed definitions, server-only DB adapter, admin/internal beta and deterministic user/percentage rollout verified by hosted CI and Staging |
| R0.11 Observability | COMPLETE | Correlated structured request telemetry, recursive secret redaction, slow/failure events, health check and protected Production runtime proof verified |
| R0.12 Security Baseline | COMPLETE | Executable crypto/tamper tests, OIDC/login-CSRF hardening, cross-site mutation rejection, hosted Staging proof, live RLS and zero Security Advisor findings |
| R0.13 Backup / Recovery | COMPLETE | Repeatable isolated recreate-from-empty workflow, DB/RLS/privilege verification, tests, production build and recovered health smoke passed |

## Controlled Parallel R1 Status

| Part | Status | Notes |
|---|---|---|
| R1.1 Resource Model | COMPLETE | Generic Resource model, taxonomy, rights/status/visibility contracts and permission-safe persistence |
| R1.2 Library UI | COMPLETE | Responsive Library, Resource details, filters/sort and required loading/empty/error/no-result states |
| R1.3 Private PDF Reader | COMPLETE | Private bucket, entitlement boundary, short-lived access contract, Reader shell and direct-access denial proof |
| R1.4 Reading Progress | COMPLETE | User-scoped current page/total/progress/last-read state and Continue Reading |
| R1.5 Read Later | COMPLETE | User-scoped unread/reading/completed/archived workflow with privacy proof |
| R1.6 Favorites | COMPLETE | User-scoped Favorites with RLS/browser-privilege proof |
| R1.7 Collections | COMPLETE | Private/unlisted/public Collections, Resource grouping and ownership/privacy proof |
| R1.8 Resource Submission | COMPLETE | Member submit/revise plus reviewer approve/reject/needs-changes state machine and proof |
| R1.9 Universal Search V1 | COMPLETE | Permission-safe search, filters/pagination and no private-data leakage proof |
| R1.10 Rights / Attribution | COMPLETE | Publication requires rights/source verification metadata with dedicated proof |
| R1.11 Knowledge Analytics | COMPLETE | Privacy-preserving search/open/save/completion/category/broken-link analytics and reviewer workflow |
| R1 Exit Criteria / MVP Stabilization | COMPLETE ON `develop` | Fresh-DB production-build HTTP core loop, management, negative authorization, regression proofs and develop Staging candidate all passed |

## R0 Exit Criteria

R0 is **COMPLETE**.

Foundation exit evidence:

- The zero-cost topology has local/CI Development, hosted Staging on `pyhuahwdjinzeigrjkeo`, and dedicated hosted Production on `jryvaktzkforuxwmbfbg`.
- Vercel Production and Preview each have all 15 required environment-variable records with zero shared required records; Telegram bot and Supabase server credentials are separately scoped.
- Exact R0-only `main` commit `b85b7816de67bf5ae4eeeffb8cb31ef41ffe59d9` passed Application Quality, fresh Migration Replay, Production release governance and Critical Gate, then deployed successfully to Production.
- Independent post-cutover smoke verified Production health/environment fingerprint, Telegram OIDC callback origin and PKCE, unauthenticated admin/membership denial, and cross-origin membership/Mini App rejection.
- Protected Staging remained isolated after cutover and Production Supabase Security Advisor returned zero findings.

## R1 Production promotion preflight — 2026-08-13

- The owner explicitly authorized controlled R1 Production promotion after R0/R0.3 closed.
- Production source `main` was verified at R0 COMPLETE commit `85ffe583598d8c84fb3f6f60d560cc623e41e298`; R1 remained isolated on `develop` at `ec0fd6c231f6df50a0fa90193465add9eab67843`.
- Exact `develop` passed Nexgen CI/CD run `31619134914`, R1 Exit Stabilization Proof run `31619134907` and R1 MVP Stabilization Proof run `31619134899`.
- Hosted Staging carries the complete 16-migration R0+R1 history while Production still carries exactly the four R0 migrations before schema promotion.
- All 12 R1 migrations were reviewed for the promotion path: they are additive/rolling-compatible with the R0 application, preserve RLS/browser denial boundaries, and restrict privileged RPC execution to `service_role`.
- Repository issue search found no open P0/P1/security/access-control/privacy issue at promotion preflight.
- Reconciliation commit `26134edefd950a18e822a37394fe237ea2693d74` has both `develop` and current `main` as parents, preserving the R0 closure while carrying the validated R1 tree.
- Production governance is moved deliberately to R1 `promotion-approved`, with an exact 16-migration allow-list and R2 Community paths blocked.
- Promotion sequencing is schema-first only after the candidate passes main-target CI/R1 proofs: apply exact R1 migrations to isolated Production, verify database/security boundaries, then merge/deploy the exact application candidate and run post-promotion stabilization.

R1 remains **STABILIZING** until the Production database/application cutover and independent post-promotion verification are complete. R2 has not started.

## R1 Exit Criteria / MVP validation — 2026-08-12

- R1.1–R1.11 are integrated on `develop`.
- PR #43 completed the missing authorized Knowledge-management surface for published/archived Resource metadata and Resource categories using centralized `knowledge.review`, server-derived actor identity, same-origin enforcement, rate limiting, service-role-only RPCs and audit-log before/after evidence.
- PR #45 added a fresh-database, production-build runtime proof for the integrated R1 core loop. The proof uses isolated normal Member/Admin/Moderator records, the real Nexgen HMAC session contract and real HTTP/page boundaries; it does not add a production-reachable test-auth or Telegram-membership bypass.
- The runtime proof covers anonymous auth gating without protected Resource leakage, Library Search, Universal Search, Resource open, private-PDF Reader shell, Favorite, Read Later, Reading Progress / Continue Reading, Collection creation and Resource grouping, Resource submission, Member review denial, Admin review/approval, Member management denial, published Resource metadata management, and category create/update.
- The runtime proof also confirms cross-site browser mutation is rejected before exercising same-origin mutations.
- Private-PDF signed-URL issuance is deliberately not faked because that route forces a live Telegram entitlement recheck. R1.3 private-PDF security evidence plus the R0.5 real Telegram Member / Non-member / Join / Leave E2E remain authoritative for that boundary.
- Runtime validation exposed a migration reproducibility gap: a fresh database could apply successfully while PostgreSQL `service_role` lacked ordinary table privileges. Migration `202608120002_server_role_table_privileges.sql` now makes server schema/table/sequence privileges and future default privileges explicit without granting protected browser roles or blanket function execution.
- Standard Nexgen Migration Replay now verifies the positive server-role database privilege boundary on every PR; recovery verification checks the same invariant independently.
- PR #45 exact head `d8f5b5fc3417950efe9e6d1928b14b065b4ea237` passed Nexgen CI/CD, Application Quality, Migration Replay, server-role privilege verification, Critical Gate, Pull Request Preview, R1.8, R1.9, R1.10, R1.11, R1 Exit Stabilization and R1 MVP Stabilization Proof before merge.
- Squash merge commit `c3ebdb1696d870a108dee5a7067c3f1d3c394537` then passed the post-merge R1.8, R1.9, R1.10, R1.11, R1 Exit Stabilization and R1 MVP Stabilization proofs again.
- Post-merge Nexgen CI/CD run `31552643610` passed Application Quality, fresh Migration Replay, server-role and R1 privacy boundaries, Critical Gate and Staging Deployment. Production Deployment was skipped as required for `develop`.
- Post-merge R1 MVP Stabilization run `31552643639` passed fresh migration replay, server-role verification, Knowledge-management adversarial proof, isolated runtime fixtures, production build/application startup and the complete runtime HTTP core loop.
- Repository issue search found no open issue matching P0, P1, access-control or security at this exit review; dedicated access-control/privacy proofs are green.

R1 therefore satisfies its roadmap exit criteria on `develop` and the **MVP development gate is PASSED**. Controlled Production promotion is now authorized and the reconciled candidate is **STABILIZING**. This is still not a claim of R1 Production completion: final status waits for the exact Production schema/application cutover, independent runtime/security smoke and stabilization. R2 remains blocked until those gates close.

## R0.2 architecture validation — 2026-08-10

- `docs/architecture/overview.md` documents the Modular Monolith structure, R0 module boundaries and source-of-truth ownership.
- `docs/architecture/dependencies.md` documents allowed dependency direction and the rule that Core cannot depend on feature modules.
- ADR `0001-modular-monolith.md` and ADR `0002-shared-engine-ownership.md` satisfy the roadmap architecture decisions.
- Promoted `main` commit `3a1cd8487b7342ef759d641634f0ca231559a40d` passed Application Quality in run `31403994015`, including Foundation verification, Module boundaries, unit/contract tests, ESLint, TypeScript and Next.js production build.
- The architecture verification record is maintained in `docs/architecture/verification.md`.

R0.2 is **COMPLETE** because the required architecture deliverables exist and the current promoted codebase passes executable module-boundary and production-build validation.

## R0.3 bootstrap Production validation — 2026-08-11

- Vercel Production contains all **15/15 required environment-variable keys**; the verification printed key presence only and did not expose values.
- Temporary verification run `31445069422` checked out exact `main` commit `3a79273e636dd5af23f9006b91490bd6036bdc55`, built the exact Production artifact and deployed it successfully.
- Vercel deployment `dpl_3fAokYkg3rSnmWGPcvY5VzGgiN6p` is Production `READY` and tied to that exact `main` commit.
- Protected Production runtime smoke passed: health 200, Telegram OIDC start 307 to Telegram OAuth, unauthenticated admin boundary denied, membership cross-origin mutation 403, and Telegram Mini App cross-origin mutation 403.
- Successful OIDC start proves the application can parse the required Production server environment and Telegram OIDC configuration at runtime.
- Deployment-scoped runtime logs showed no unexpected runtime failure on the new deployment. The only error-level entry was the deliberately triggered `MUTATION_ORIGIN_REJECTED` 403 from the security smoke. Older `NEXGEN_SESSION_SECRET` configuration errors belonged to pre-fix deployments.
- Supabase Security Advisor was re-run after the bootstrap Production work and returned zero findings.
- Sensitive credential values were not exported into logs or documentation. This proof establishes key presence and runtime configuration parsing; it does not claim independent provider-API validity of sensitive credentials beyond normal application/runtime behavior.
- Supabase Branching was evaluated as a possible isolation workaround but was quoted at `$0.01344/hour`, so no paid branch was created.

This remains historical bootstrap evidence. The shared-data provisioning gap described by that proof was superseded on 2026-08-12 by the isolated hosted topology below; the remaining Production runtime cutover and independent smoke were completed on 2026-08-13. See `docs/r0.3-bootstrap-production-proof.md`.

## R0.3 isolated hosted topology provisioning — 2026-08-12

- An unrelated, unused Free-plan Supabase project was paused with owner authorization to free an active-project slot; no project was deleted and no paid branch was created.
- Dedicated `Nexgen Production` was created in Singapore with project ref `jryvaktzkforuxwmbfbg` while hosted Staging remains isolated on `Nexgen Development` project ref `pyhuahwdjinzeigrjkeo`.
- Production was initialized only from the four R0 migrations currently promoted on `main`; R1 migrations were deliberately not applied to Production.
- Production Supabase Security Advisor returned zero findings after the R0 migration set.
- Hosted Staging was reconciled to `develop` and now carries the complete 16-migration R0+R1 schema history, including `202608120002_server_role_table_privileges.sql`.
- The real public topology passed `npm run check:env-isolation`: Staging and Production application origins differ and their Supabase project refs differ.
- The latest `develop` Staging runtime fingerprint reports environment `staging` and project ref `pyhuahwdjinzeigrjkeo`.
- The existing Production deployment predates the public runtime fingerprint and has not yet been cut over to the new Production Supabase credential set.
- The new Production `SUPABASE_SERVICE_ROLE_KEY` is intentionally treated as an operator-controlled server secret and must not be committed, logged, passed through public workflow inputs or copied from Staging.

The hosted provisioning blocker was removed on 2026-08-12. The remaining Production Vercel credential cutover, exact post-cutover deployment, runtime fingerprint verification and independent health/auth/membership/authorization/origin-security smoke were completed on 2026-08-13. R0.3 is **COMPLETE**. See `docs/r0.3-isolated-hosted-topology-proof.md` and `docs/r0.3-environment-isolation-verification.md`.

## R0.3 Production cutover closure — 2026-08-13

- Vercel environment metadata audit run `31667617175` passed with Production **15/15**, Preview **15/15**, zero shared required records, `telegram_bot_token_shared=no` and `supabase_server_key_shared=no`. Sensitive values were not printed.
- Production public topology was pinned to `APP_ENV=production`, canonical app origin `https://nexgen-r0-preview.vercel.app`, Supabase project `jryvaktzkforuxwmbfbg` and its active publishable key without modifying server-only Telegram/Supabase/OIDC secrets.
- PR #55 was merged only after the R0.3 isolation/Staging gates passed. Merge commit `b85b7816de67bf5ae4eeeffb8cb31ef41ffe59d9` is R0-only; R1 source paths and migrations remain blocked by `config/production-release.json`.
- Nexgen CI/CD run `31667684072` passed Application Quality, Production release governance, fresh Migration Replay, Critical Gate and exact Production Deployment. Staging Deployment and Pull Request Preview were skipped for the `main` push as required.
- Vercel Production deployment `dpl_Hz35NNak2EnS75CpPkpRaU5xNZJG` is `READY`, target `production`, and tied to exact `main` commit `b85b7816de67bf5ae4eeeffb8cb31ef41ffe59d9`.
- Independent Production smoke using the R0.3 harness passed health 200 with `environment=production` / Supabase ref `jryvaktzkforuxwmbfbg`, Telegram OIDC start/callback-origin and PKCE validation, unauthenticated admin 401, unauthenticated membership 401, cross-origin membership 403 and cross-origin Telegram Mini App 403.
- Post-cutover smoke run `31668058263` also verified the current protected Staging deployment through Vercel-authenticated access with `environment=staging` / Supabase ref `pyhuahwdjinzeigrjkeo`.
- Production Supabase Security Advisor was re-run after cutover and returned zero security findings.
- No diagnostic bypass or public server-role probe was added. The Production service-role secret remains non-readable/operator-controlled by design; normal authenticated server flows are the boundary for provider-backed data access.

R0.3 is **COMPLETE** and therefore the R0 Foundation release is **COMPLETE**. Production remains locked to the R0 tree until a separate controlled R1 promotion is explicitly executed and stabilized.

## R0.4 database validation — 2026-08-12

- Fresh Supabase migration replay is part of the standard Nexgen CI Critical Gate and recreates the database from migrations without seed dependence.
- Migration `202608120002_server_role_table_privileges.sql` makes the custom-session server runtime privilege boundary reproducible: `service_role` has schema usage, table CRUD and required sequence privileges, while `anon`/`authenticated` remain denied protected tables.
- `scripts/server-role-privileges-verify.sql` is executed in standard Migration Replay and R1 MVP stabilization; `scripts/recovery-verify.sql` independently checks the same positive server boundary.
- Post-merge run `31552643610` recreated the integrated database from empty state and passed server-role plus private PDF, Reading Progress, Read Later, Favorites and Collections database boundary proofs.

R0.4 is **COMPLETE** because a fresh environment can recreate the database entirely from migrations and the resulting database is usable by the authorized Nexgen server boundary while preserving browser isolation.

## R0.9 hosted validation — 2026-08-10

- GitHub repository `ooxfdev/nexgen` is active with the full R0 source tree and committed dependency lock.
- Application Quality passed foundation verification, module boundaries, i18n guard, design-system guard, CI/CD contract guard, migration static guard, tests, ESLint, TypeScript and Next.js production build.
- Supabase Migration Replay passed from an empty local database on GitHub Actions.
- A failing production-build run proved the negative path: `Critical Gate` failed and Production Deployment was skipped.
- A passing `main` run proved the positive path: `Critical Gate` passed, Vercel linked/pulled configuration, built the exact Production artifact and deployed it successfully; Vercel reported Production `READY` and `/api/health` returned HTTP 200.
- Real PR #1 from `ci/r09-hosted-proof` to `develop` passed `Critical Gate` and Pull Request Preview; Vercel created a READY Preview deployment.
- The PR was merged to `develop`; the resulting push passed Application Quality, Migration Replay, `Critical Gate` and Staging Deployment. The Vercel Staging candidate was READY and `/api/health` returned HTTP 200.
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
- A safe Telegram OIDC callback without credentials returned the existing HTTP 307 failure redirect and echoed a correlation request ID.
- Vercel Runtime Logs contained `telegram.oidc_callback.started` and `telegram.oidc_callback.failed` with the same request ID, route, status and duration. The failure identified the missing runtime configuration by variable name only; no secret value, token, cookie, OAuth code or PKCE material was emitted.
- The proof exposed a separate Production configuration gap. That gap has since been addressed at the bootstrap runtime level under R0.3; dedicated environment isolation remains separate.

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
- Supabase Security Advisor was re-run after hosted proof and returned zero findings.
- PR #17 then passed Application Quality, Migration Replay, `Critical Gate` and Pull Request Preview before promotion to `main`.
- Main commit `81007866d406213277641467d2d1b5b386245fd3` passed Application Quality, Migration Replay, `Critical Gate` and Production Deployment in run `31400091235`.
- Vercel Production deployment `dpl_56PS4K1k6SF54LQMrmsf5NLo5bCF` is `READY` and tied to that exact main commit.

R0.12 is **COMPLETE** because the reviewed R0 surface has no unresolved P0 security issue and its critical browser/auth/data boundaries are backed by executable plus hosted evidence.

## R0.13 recovery validation — 2026-08-10

- A dedicated repeatable recovery workflow and SQL verification script were added without cloud application credentials.
- GitHub Actions recovery run `31400855983` on commit `c62991015b98cd0dcb6638246c484e2cc33ad798` started a fresh isolated local Supabase environment and recreated the database from all four R0 migrations.
- Recovery SQL verified the expected 4 roles, 14 permissions, 43 role-permission grants, 6 feature flags, RLS on all 12 core tables, browser privilege boundaries, and zero R0 storage buckets.
- The recovered codebase passed **69/69 automated tests** and a Next.js production build.
- The built application was started from the recovered workspace and `/api/health` passed.
- The local Supabase environment was destroyed after the proof; no Production or hosted QA database was modified.
- The workflow remains available through `workflow_dispatch` so the recreate drill can be repeated before risky migrations or during recovery exercises.
- Interactive live Telegram login/membership remains an operator post-recovery smoke because it requires a real Telegram user; the cryptographic/session contracts run in the automated recovery drill and the hosted Member / Non-member / Join / Leave path was already established in R0.5.
- Recovery verification has since been expanded to assert the positive server-role table/sequence privilege invariant in addition to browser-denial checks.

R0.13 is **COMPLETE** because the roadmap-required non-production recreate workflow has been executed successfully and the database, storage, migration and disaster-recovery strategies are documented.

R0 Foundation overall remains **IN_PROGRESS** until all Foundation exit criteria pass. R1 Knowledge is complete on `develop` under controlled parallel authorization but remains unpromoted until the Foundation isolation blocker is resolved.