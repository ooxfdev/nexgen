# Environment Setup

## Target topology

Nexgen's roadmap target remains three isolated environments:

- Development
- Staging
- Production

At the fully isolated target, each environment uses separate database/storage resources, app URLs, configuration, and integration credentials where appropriate.

## Current zero-cost bootstrap topology

The current Supabase organization is constrained by its active-project quota while another required project must remain active. Until an additional dedicated cloud environment is available, use this bootstrap topology:

| Environment role | Current implementation |
|---|---|
| Development | Local Supabase plus fresh-database migration replay in CI |
| Staging / hosted QA | Existing `Nexgen Development` Supabase project with Vercel Preview/Staging candidates |
| Production | Vercel Production runtime is configured and runtime-smoke validated, but currently shares the Nexgen cloud Supabase data project used for hosted QA |

This is a budget-constrained bootstrap mode, **not** completion of R0.3 Environment Isolation. R0.3 remains IN_PROGRESS until Staging can be deployed and tested without touching a separate Production data environment.

## Bootstrap Production validation

The 2026-08-11 bootstrap Production proof established:

- 15/15 required Vercel Production environment-variable keys present without exposing values;
- exact `main` Production build and deployment succeeded;
- protected `/api/health` smoke returned HTTP 200;
- Telegram OIDC start parsed the Production server/OIDC environment and redirected to Telegram OAuth;
- unauthenticated admin access remained denied;
- membership and Telegram Mini App cross-origin mutation guards returned HTTP 403;
- deployment-scoped runtime review found no unexpected failure on the new Production deployment;
- Supabase Security Advisor returned zero findings.

See `docs/r0.3-bootstrap-production-proof.md` for the evidence boundary and exact proof record.

## Public launch controls while in bootstrap mode

Before accepting broader public traffic while hosted QA and Production still share one Nexgen cloud data project:

- stop using the shared cloud project for concurrent destructive Staging/QA work during Production operating windows;
- clean or explicitly retain only approved data;
- keep Production credentials scoped to the Production Vercel environment and never copy them back into Development;
- validate Telegram login and real Member / Non-member membership behavior after credential changes;
- run the migration, health, authentication and membership smoke suite before meaningful releases;
- repeat the backup/recovery drill before risky migrations;
- preserve the known R0.3 isolation gap until a dedicated Staging data environment can be funded.

When budget allows, restore the roadmap target by adding a dedicated cloud Staging environment separate from Production.

## Isolation verification guard

Once dedicated Staging and Production resources exist, verify their public identifiers before treating R0.3 as complete:

```bash
NEXGEN_STAGING_APP_URL=https://staging.example.com \
NEXGEN_PRODUCTION_APP_URL=https://example.com \
NEXGEN_STAGING_SUPABASE_URL=https://staging-ref.supabase.co \
NEXGEN_PRODUCTION_SUPABASE_URL=https://production-ref.supabase.co \
npm run check:env-isolation
```

The guard fails if Staging and Production share the same application origin or Supabase project ref. It consumes and prints only public URLs/project refs; it does not require secrets.

See `docs/r0.3-environment-isolation-verification.md` for the completion boundary and negative-path behavior.

## Required environment variables

See `.env.example`.

## Minimum configuration rules

- Server-only credentials must remain server-only.
- Session signing material must be high entropy.
- Never commit `.env.local`.
- Never copy Production credentials into Development.
- Production configuration must be reviewed independently rather than copied from Staging as a shortcut.

## Promotion flow

```text
feature branch
→ pull request
→ preview
→ automated checks
→ merge
→ staging
→ QA
→ production
```
