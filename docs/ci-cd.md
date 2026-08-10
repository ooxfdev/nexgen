# Nexgen CI/CD

## Scope

R0.9 makes critical checks authoritative for deployment. Production is deployed only by the GitHub Actions pipeline after the application and migration gates pass.

Vercel automatic Git deployments are disabled in `vercel.json`. This prevents a merge/push from creating a Production deployment outside the gated workflow.

## Pipeline

```text
Feature branch
→ Pull request
→ Critical checks
   ├─ foundation / boundaries / i18n / design-system contracts
   ├─ unit + contract tests
   ├─ ESLint
   ├─ TypeScript
   ├─ Next.js production build
   └─ fresh Supabase migration replay
→ Preview deployment
→ Merge to develop
→ Staging candidate (Vercel Preview environment)
→ QA
→ Merge to main
→ Critical checks again
→ Production deployment
```

The roadmap names the intended promotion model as Feature Branch → Pull Request → Preview → Checks → Merge → Staging → QA → Production. Deployment jobs are deliberately downstream of critical checks so a broken commit cannot consume protected deployment credentials.

## Required GitHub repository secret

Configure:

- `VERCEL_TOKEN`

The Vercel team ID and project ID are non-secret identifiers and are bound explicitly in `.github/workflows/ci.yml`. Runtime credentials such as Telegram, Supabase service-role and session secrets must not be stored in GitHub source. Application runtime secrets remain in Vercel Environment Variables.

The Vercel project used by the pipeline is `nexgen-r0-preview`. The workflow links that project before `vercel pull`, build and deploy so a fresh GitHub runner has deterministic project context.

## Environments

GitHub workflow environments:

- `preview`
- `staging`
- `production`

On the current Vercel Hobby setup, Staging is implemented as the `develop` branch deployed to the Vercel Preview environment. R0.9 verifies this promotion mechanism. R0.3 still requires a dedicated Staging data environment and branch-scoped variables so QA cannot touch Production data.

If the GitHub plan supports deployment protection rules for the repository visibility, add required approval to the `production` environment as defense in depth.

## Branch protection / ruleset

Recommended repository rules for `main` and `develop`:

- require pull request before merge
- require the status check named `Critical Gate`
- require branch to be up to date before merge
- block force-push and branch deletion on `main`
- restrict direct pushes to `main`

These rules strengthen governance but are not the R0.9 roadmap exit condition. The deployment workflow itself has already proven that failed critical checks prevent Production deployment.

## Dependency lock bootstrap

The packaging runtime could not reach the public npm registry, so `package-lock.json` was generated once on a GitHub-hosted runner using `.github/workflows/bootstrap-lockfile.yml` and committed to the repository.

Normal CI now uses `npm ci`, and Production deliberately fails if `package-lock.json` is missing.

## Migration gate

The CI migration job uses the official Supabase CLI GitHub Action and Docker-backed local Supabase. It starts a fresh database, applies the repository migrations, then runs a local reset to prove the migration history can replay from an empty environment.

This is separate from the non-production restore drill tracked under R0.13.

## Hosted proof

R0.9 hosted validation exercised both failure and success paths:

- failed critical application check → `Critical Gate` failed → Production skipped
- passing `main` checks → gated Production deployment → Vercel Production READY → `/api/health` HTTP 200
- real feature-branch PR → `Critical Gate` passed → Pull Request Preview deployed successfully
- PR merge to `develop` → checks passed → Staging candidate deployed successfully → `/api/health` HTTP 200

## Failure behavior

- Any application quality failure → `Critical Gate` fails → no Preview/Staging/Production job.
- Any migration replay failure → `Critical Gate` fails → no Preview/Staging/Production job.
- Missing dependency lock → Production is blocked.
- Missing/invalid Vercel deployment credential → deployment fails without exposing application runtime secrets.
- Automatic Vercel Git deployment is disabled, preventing Git pushes from bypassing the pipeline.
