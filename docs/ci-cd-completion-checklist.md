# R0.9 CI/CD Completion Checklist

## Implemented in repository

- [x] Automated lint check
- [x] Automated TypeScript check
- [x] Automated unit/contract tests
- [x] Automated production build
- [x] Automated static migration guard
- [x] Automated fresh Supabase migration replay
- [x] Stable `Critical Gate` job
- [x] PR Preview job
- [x] `develop` Staging-candidate job
- [x] `main` Production job
- [x] Production requires `Critical Gate`
- [x] Vercel automatic Git deployments disabled
- [x] Production requires committed `package-lock.json`
- [x] Lockfile bootstrap workflow included
- [x] CI/CD runbook documented

## Activation / hosted proof still required

- [ ] Create or connect a GitHub repository containing this source
- [ ] Run `Bootstrap package lock` once and commit `package-lock.json`
- [ ] Configure `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` as GitHub secrets
- [ ] Configure GitHub `preview`, `staging`, and `production` environments
- [ ] Require `Critical Gate` on `main` / `develop` repository rules
- [ ] Connect the existing Vercel project to the repository if Git metadata/PR integration is desired
- [ ] Run a real Pull Request and verify Preview + Critical Gate
- [ ] Run a `develop` push and verify isolated Staging candidate
- [ ] Intentionally fail a critical check and prove Production does not deploy
- [ ] Run a passing `main` pipeline and verify Production deployment

**Status:** IMPLEMENTED / HOSTED ACTIVATION PENDING. Do not mark R0.9 COMPLETE until the real repository pipeline proves the blocking behavior.
