# R0 Local Validation Report

Date: 2026-08-09
Release: R0 — Foundation

## Passed in the current environment

1. `node scripts/verify-foundation.mjs` — PASS
2. `npm run check:boundaries` — no Core boundary violations or local circular imports
3. `npm test` — 12 tests passed, 0 failed
4. TypeScript/TSX syntax transpilation across `src/` — 31 files passed

The dependency-free tests cover:

- database RLS enablement for R0 core tables
- Telegram verification timing-safe comparison and auth freshness checks
- HMAC session signing and expiry checks
- centralized permission decision usage
- DB-owned role-to-permission grants (no duplicate TypeScript grant matrix)
- admin permission boundary
- baseline rate limiting on sensitive auth/membership routes

## Blocked in the current environment

`npm install` cannot reach the public package registry from this execution environment. Therefore these gates were attempted but cannot be truthfully marked passing here:

- ESLint (`eslint` package unavailable)
- full TypeScript typecheck (framework/library declarations unavailable)
- Next.js production build (`next` binary unavailable)

This is an environment/dependency-availability blocker, not a substitute for those gates. CI must rerun them after dependency installation.

## External validation still required before R0 COMPLETE

- apply migration to non-production Supabase
- Telegram Web Login real E2E
- Telegram Mini App real E2E
- member/non-member/join/leave membership flows
- Development/Staging/Production isolation verification
- Staging deployment and smoke test
- backup/restore drill in non-production
- production-grade distributed rate limiting decision for horizontally scaled deployment

R0 remains **IN_PROGRESS** until all applicable roadmap exit criteria pass.


## Continuation validation — 2026-08-09

- `node scripts/verify-foundation.mjs` — PASS
- `node scripts/check-boundaries.mjs` — PASS (29 source files after dead-code removal)
- `node --test tests/*.test.mjs` — 12 passed, 0 failed
- `npm install` retried — BLOCKED by the execution environment's internal npm registry (404 for public packages), so lint/typecheck/Next build remain unverified locally.
- No connected Supabase project was mutated because none is a dedicated Nexgen Development/Staging/Production environment.

## Connected Supabase validation — 2026-08-09

Development project: `Nexgen Development` (`pyhuahwdjinzeigrjkeo`, Singapore).

- Applied `r0_foundation`: PASS
- Applied `r0_foundation_hardening`: PASS
- Applied `r0_advisor_hardening`: PASS
- RLS enabled on all 12 R0 public tables: PASS
- Seed integrity: 4 roles / 14 permissions / 43 grants / 6 feature flags: PASS
- Feature flags all disabled at 0% rollout: PASS
- Supabase Security Advisor after hardening: 0 findings
- Performance Advisor: no unindexed foreign-key findings; only unused-index INFO notices expected before traffic
- Type generation against the live schema: PASS via Supabase generator

Remaining blockers are Telegram credentials/E2E, Staging/Production isolation, dependency-backed lint/typecheck/build, staging deployment, and backup/restore drill.


## R0.5 Telegram Identity hardening — 2026-08-09

- Added atomic service-role-only `bootstrap_telegram_identity(...)` database RPC and applied it to `Nexgen Development`.
- Added shared Web Login / Mini App authentication orchestration.
- Added protected Home membership gate, locked-member gate, recoverable Telegram-unavailable gate, membership status/recheck APIs, and stale-membership refresh behavior.
- Corrected Telegram `restricted` mapping to require `is_member=true` for active access.
- Telegram Web Login and Mini App data remain HMAC/freshness validated server-side before use.
- Development DB synthetic identity integration: PASS (user/profile/settings/member role/activity event created atomically).
- Development DB `unknown` recheck behavior: PASS (`community_access=unknown` while prior `last_verified_at` is preserved).
- Synthetic user and events were removed after the integration test; remaining test users: 0.
- Supabase Security Advisor after migration: 0 findings.
- Dependency-free foundation/security/flow contract tests: **19/19 PASS**.
- Module boundary/cycle check: PASS across 36 source files.
- TypeScript/TSX syntax transpilation using the available global TypeScript compiler: PASS across 36 files.
- `npm install --package-lock-only` retried and remains BLOCKED because the execution environment registry returns 404 for public packages; ESLint/full framework typecheck/Next build remain unverified.

Real Telegram E2E remains blocked until a Nexgen bot token, bot username, and community chat ID are configured. The bot must be an administrator in the community chat for reliable `getChatMember` checks on other users.

## R0.5 Private credential configuration — 2026-08-09

- Development `.env.local` populated with the supplied Telegram bot token, bot username, Telegram channel username, and Supabase service-role key.
- `.env.local` is covered by `.gitignore`; the local file was chmod `600` in the packaged workspace.
- Secret values are not copied into `.env.example`, documentation, tests, or source files.
- Added `npm run verify:external`, a dependency-free live probe for Telegram `getMe`, `getChat`, bot administrator status, and Supabase service-role REST access.
- Direct live probe from the packaging environment is **BLOCKED by outbound DNS/network policy** (`api.telegram.org` could not resolve). This is an execution-environment limitation, not a passing Telegram E2E result.
- Public web indexing did not provide an authoritative match for the supplied bot/channel usernames, so no public-search result is being treated as verification.
- Real Telegram Member / Non-member / Join / Leave E2E remains required from a network-enabled runtime before R0.5 can be marked complete.

## Vercel production-build validation — 2026-08-09

Project: `nexgen-r0-preview` (`prj_g58YkhFl5TvVtYWQSlKdEBeeeDia`).

- Vercel dependency installation: PASS (370 packages installed on hosted builder).
- Next.js 16.2.9 production compile: PASS.
- Framework TypeScript check executed by `next build`: PASS.
- Static generation / page data collection: PASS.
- Deployment state: READY.
- Protected Home route is explicitly `force-dynamic`; Vercel route manifest reports `/` as dynamic server rendering (`ƒ`), so session secrets are not required during static build.
- The build exposed and led to fixes for a `Card` DOM-prop typing defect and an obsolete `experimental.typedRoutes` configuration location.
- Local dependency-free contract/security tests after the fixes: **20/20 PASS**.
- Runtime smoke requests are currently intercepted by Vercel Deployment Protection before the application runtime. No application runtime errors are reported by Vercel.
- Vercel project-level secrets are still not configured. The connected Vercel tool can deploy/read logs but does not expose Project Environment Variable writes; attempts to pass `env`/`buildEnv` through deployment payloads were intentionally verified not to reach the runtime/build environment.

R0 remains IN_PROGRESS. Hosted compile/typecheck/build are now verified; real Telegram E2E still requires Vercel project environment variables followed by a fresh deployment.

### Hosted ESLint gate note

A dedicated Vercel quality-gate deployment was attempted with `eslint . && tsc --noEmit && next build`, but its compressed source transport was corrupted before ESLint started (`Z_DATA_ERROR` during reconstruction). This does **not** represent an ESLint failure. ESLint remains pending until it can run against an intact hosted checkout/bundle.


## R0.6 Permission Engine — 2026-08-09

- Central server authorization guard added: `requireRequestPermission(request, permission)`.
- Permission grants remain database-authoritative through `roles` / `permissions` / `role_permissions`; no TypeScript role-to-permission matrix was introduced.
- Admin API migrated to the centralized guard and distinguishes `401 unauthorized`, `403 forbidden`, and unexpected authorization failures.
- Feature-flag `admin_only` evaluation now consumes `admin.system` permission instead of a hardcoded admin role name.
- Source scan: no hardcoded privileged `admin` / `moderator` access checks remain.
- Supabase Development live matrix: Member lacks `admin.users` and `admin.system`; Moderator has `community.moderate` + `knowledge.review` and lacks `admin.*` / `prop.manage`; Admin includes `admin.system`.
- Supabase Development table privileges: `anon` and `authenticated` cannot read/write `user_roles` and cannot read/update `memberships`; protected self-promotion/tier mutation is therefore denied at the database boundary.
- Vercel unauthenticated server smoke: `/api/admin/ping` returns HTTP 401 with `{error:"unauthorized"}`.
- `node scripts/verify-foundation.mjs`: PASS.
- `node scripts/check-boundaries.mjs`: PASS (42 source files).
- `node --test tests/*.test.mjs`: **32/32 PASS**.
- TypeScript/TSX syntax transpilation: **42/42 PASS**.
- Remaining R0.6 smoke: call `/api/admin/ping` from a logged-in ordinary Member session and confirm HTTP 403.

## R0.6 completion smoke — 2026-08-09

- Logged-in ordinary Member request to `/api/admin/ping`: HTTP 403 with `{error:"forbidden"}` — PASS.
- R0.6 Permission Engine exit condition is satisfied; no major access control depends on scattered hardcoded role checks.

## R0.7 Internationalization Foundation — 2026-08-09

- English remains the explicit default public locale.
- Added locale normalization/fallback and locale-scoped translator API.
- Added server-side international preference resolution from `profiles` (`country`, `timezone`, `preferred_language`, `account_currency`, `date_format`, `number_format`).
- Added safe fallback policy for invalid/unsupported profile values.
- Added `Intl`-based date/number/currency format helpers.
- Auth/dashboard shell now consume localization keys; raw API machine errors are no longer rendered by membership recheck UI.
- Added dependency-free public-string scan (`npm run check:i18n`) and R0.7 contract tests.
- No schema migration required: all R0.7 international profile columns already exist in the versioned R0 foundation migration.
- Hosted lint/typecheck/production-build verification was the final R0.7 gate at this checkpoint; the completion results are recorded below.


## R0.7 completion — 2026-08-09

- `node scripts/verify-foundation.mjs`: PASS.
- `node scripts/check-boundaries.mjs`: PASS across 46 source files.
- `node scripts/check-i18n-strings.mjs`: PASS; current public TSX surfaces contain no detected hardcoded public copy outside the localization catalog.
- `node --test tests/*.test.mjs`: **40/40 PASS**.
- TypeScript/TSX syntax transpilation: **46/46 PASS**.
- Hosted Vercel deployment: `dpl_BmUpHewW4i9NYvFgi6ey3vE6QdDY` — READY.
- Vercel production compile: PASS.
- Vercel framework TypeScript check: PASS.
- Vercel static generation/page collection: PASS.
- Stable Preview `/api/health`: HTTP 200.
- Stable Preview `/api/auth/telegram/oidc/start`: HTTP 307 to Telegram authorization endpoint, preserving PKCE/state/nonce flow.
- Development profile defaults verified for existing test/member accounts: timezone `UTC`, preferred language `en`, currency `USD`, date format `YYYY-MM-DD`, number format `en-US`.
- No R0.7 schema migration was needed because the versioned foundation schema already contains international profile columns.
- Temporary server-only build transport used to avoid connector payload corruption was checksum-verified and removed immediately after the READY deployment; 0 temporary rows remain.

**R0.7 Internationalization Foundation: COMPLETE.** R0 overall remains IN_PROGRESS.


## R0.9 CI/CD implementation — 2026-08-10

- Added gated GitHub Actions workflow `.github/workflows/ci.yml`.
- Required application checks: foundation verifier, module boundaries, i18n guard, design-system guard, CI/CD contract guard, migration static guard, Node test suite, ESLint, TypeScript, Next.js production build.
- Required database check: official `supabase/setup-cli@v2`, fresh local Supabase start, then `supabase db reset --local --no-seed` replay.
- `Critical Gate` depends on both application quality and migration replay.
- Pull Request Preview, `develop` Staging candidate, and `main` Production deployment all depend on `Critical Gate`.
- Vercel automatic Git deployments are disabled in `vercel.json`; this is required so a Git push cannot bypass the gated deployment workflow.
- Production requires `package-lock.json`; a one-time network-enabled GitHub workflow can bootstrap and commit it.
- CI workflow YAML parses successfully.
- R0.9 dependency-free local gates: foundation PASS; boundary PASS across 59 source files; i18n PASS; design-system PASS; migration static validation PASS; CI/CD contract PASS; tests **50/50 PASS**.
- Full hosted ESLint/TypeScript/build/migration replay through GitHub remains unverified because the GitHub connector currently has no installed account or accessible repository.
- R0.9 status: **IMPLEMENTED / HOSTED ACTIVATION PENDING**, not COMPLETE.
