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

## Hosted activation proof

- [x] GitHub repository `ooxfdev/nexgen` contains the full R0 source tree
- [x] `package-lock.json` generated on GitHub runner and committed
- [x] `VERCEL_TOKEN` configured as a GitHub Actions secret
- [x] Vercel team/project identifiers bound in workflow as non-secret deployment configuration
- [x] GitHub `preview`, `staging`, and `production` environments exercised by real jobs
- [x] Real Pull Request verified `Critical Gate` + Pull Request Preview
- [x] `develop` push verified Staging candidate deployment
- [x] Staging candidate `/api/health` returned HTTP 200
- [x] Intentional critical-check failure proved Production was skipped
- [x] Passing `main` pipeline verified Production deployment and HTTP 200 health smoke

## Recommended hardening outside the R0.9 roadmap exit condition

- [ ] Configure repository rules for `main` and `develop` to require `Critical Gate` and pull requests before merge
- [ ] Connect native Vercel Git integration only if its PR/deployment metadata is desired; automatic Vercel Git deployments must remain disabled

Data isolation for a dedicated Staging Supabase project remains tracked under R0.3 and the overall R0 exit criteria; the R0.9 Staging job itself is verified.

**Status: COMPLETE.** The R0.9 roadmap exit condition is satisfied: failed critical checks block Production, and the hosted Feature Branch → Pull Request → Preview → Merge → Staging → QA → Production mechanics have been exercised successfully.
