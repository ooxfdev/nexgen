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

The roadmap names the intended promotion model as Feature Branch → Pull Request → Preview → Checks → Merge → Staging → QA → Production. In implementation, deployment jobs are deliberately downstream of critical checks so a broken commit cannot consume protected deployment credentials.

## Required GitHub repository secrets

Configure these after the repository is created/connected:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

The existing Vercel project is `nexgen-r0-preview`; its Project ID is already documented in the release records. Do not store Telegram, Supabase service-role, or session secrets in Git. Application runtime secrets remain in Vercel Environment Variables.

## Environments

GitHub workflow environments:

- `preview`
- `staging`
- `production`

On the current Vercel Hobby setup, Staging is implemented as the `develop` branch deployed to the Vercel Preview environment. Before R0 can exit, it must be connected to a dedicated Supabase Staging project and branch-scoped Preview variables so QA does not touch Development or Production data.

If the GitHub plan supports deployment protection rules for the repository visibility, add required approval to the `production` environment. This is defense in depth; the workflow already requires the `Critical Gate` before Production.

## Branch protection / ruleset

Once the GitHub repository exists, protect `main` and `develop` and require the status check named:

`Critical Gate`

Recommended repository rules:

- require pull request before merge
- require `Critical Gate`
- require branch to be up to date before merge
- block force-push and branch deletion on `main`
- restrict direct pushes to `main`

## Dependency lock bootstrap

The packaging runtime cannot reach the public npm registry, so it cannot truthfully generate `package-lock.json` here. The repository includes a manually triggered workflow:

`.github/workflows/bootstrap-lockfile.yml`

Run it once on `main` after the GitHub repository is connected. It generates and commits the lockfile using GitHub's network-enabled runner. Production deliberately fails if `package-lock.json` is missing.

After the lockfile exists, normal CI uses `npm ci` rather than `npm install`.

## Migration gate

The CI migration job uses the official Supabase CLI GitHub Action and Docker-backed local Supabase. It starts a fresh database, applies the repository migrations, then runs a local reset to prove the migration history can replay from an empty environment.

This is separate from the eventual non-production restore drill in R0.13.

## Failure behavior

- Any application quality failure → `Critical Gate` fails → no Preview/Staging/Production job.
- Any migration replay failure → `Critical Gate` fails → no Preview/Staging/Production job.
- Missing dependency lock → Production is blocked.
- Missing Vercel deployment credentials → deployment fails without exposing application secrets.
- Automatic Vercel Git deployment is disabled, preventing Git pushes from bypassing the pipeline.
