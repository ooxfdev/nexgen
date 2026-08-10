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
| R0.9 CI/CD | HOSTED VALIDATION IN PROGRESS | GitHub repo active; Application Quality, migration replay and Critical Gate have passed; package-lock.json committed; final Production deployment recheck in progress |
| R0.10 Feature Flags | IMPLEMENTED (server evaluator) | DB-backed evaluator contract |
| R0.11 Observability | IMPLEMENTED (baseline) | Structured logger + health endpoint |
| R0.12 Security Baseline | DOCUMENTED / external verification pending | RLS/auth/security checklist |
| R0.13 Backup / Recovery | DOCUMENTED / restore drill pending | Recovery runbook |

## R0 Exit Criteria

R0 must **not** be marked COMPLETE yet.

Blocked external verification:

- Development Supabase is connected and verified; dedicated Staging and Production environments are still pending.
- Telegram OIDC credentials are configured in Vercel Preview and real member/non-member/join/leave E2E has passed.
- Vercel Preview runtime smoke has passed; a formal isolated Staging environment and staging smoke remain pending.
- Backup/restore drill still requires a suitable non-production recovery target.

## R0.9 hosted validation — 2026-08-10

- GitHub repository `ooxfdev/nexgen` is active with the full R0 source tree.
- GitHub Actions Application Quality passed: foundation verification, module boundaries, i18n guard, design-system guard, CI/CD contract guard, migration static guard, **50/50 tests**, ESLint, TypeScript and Next.js production build.
- Supabase Migration Replay passed from a fresh local database.
- Critical Gate passed when all critical checks passed.
- A previous failing production-build run proved the gate behavior: Critical Gate failed and Production Deployment was skipped.
- `package-lock.json` is now committed with lockfileVersion 3 after generation on a GitHub-hosted Node 22 runner.
- The lockfile bootstrap workflow was hardened to rebase before pushing so concurrent `main` updates do not lose the generated lockfile.
- Final R0.9 Production deployment recheck is now running from this status commit.

R0.9 remains **IN_PROGRESS** until the final Production deployment path is verified. R0 Foundation overall remains **IN_PROGRESS**.
