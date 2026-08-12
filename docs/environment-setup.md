# Environment Setup

## Target topology

Nexgen's roadmap target remains three isolated environments:

- Development
- Staging
- Production

Each environment must have an independent execution boundary. Staging and Production must use separate hosted database/storage resources, application configuration and integration credentials where appropriate. Development may use local Supabase plus fresh-database migration replay in CI so it remains isolated without consuming an additional hosted Free-plan project.

## Current zero-cost isolated topology

The project now uses the following zero-cost topology:

| Environment role | Current implementation |
|---|---|
| Development | Local Supabase plus fresh-database migration replay in CI |
| Staging / hosted QA | `Nexgen Development` Supabase project (`pyhuahwdjinzeigrjkeo`) with Vercel Preview/Staging candidates sourced from `develop` |
| Production | Dedicated `Nexgen Production` Supabase project (`jryvaktzkforuxwmbfbg`) with Vercel Production sourced from `main` |

The hosted data/storage resources are now distinct. This removes the earlier shared-database provisioning blocker without requiring a paid Supabase branch or Pro plan.

R0.3 is nevertheless still **IN_PROGRESS** because the Production Vercel runtime has not yet been cut over to the new Production project's full credential set and independently smoke-tested after that cutover.

See `docs/r0.3-isolated-hosted-topology-proof.md` for the provisioning evidence and remaining completion boundary.

## Bootstrap Production validation

The 2026-08-11 bootstrap Production proof established, before dedicated Production data/storage was provisioned:

- 15/15 required Vercel Production environment-variable keys present without exposing values;
- exact `main` Production build and deployment succeeded;
- protected `/api/health` smoke returned HTTP 200;
- Telegram OIDC start parsed the Production server/OIDC environment and redirected to Telegram OAuth;
- unauthenticated admin access remained denied;
- membership and Telegram Mini App cross-origin mutation guards returned HTTP 403;
- deployment-scoped runtime review found no unexpected failure on the new Production deployment;
- Supabase Security Advisor returned zero findings.

See `docs/r0.3-bootstrap-production-proof.md` for that historical bootstrap evidence. It does not substitute for the post-cutover isolated Production smoke required now.

## Current cutover controls

Until the new Production runtime configuration is complete:

- keep Staging pointed only at `pyhuahwdjinzeigrjkeo`;
- keep Production schema changes limited to what is promoted on `main`;
- do not copy Staging service-role, Telegram, session or OIDC secrets into Production;
- configure the new Production Supabase URL, publishable key and matching Production service-role key as one coherent credential set;
- validate Telegram login and real Member / Non-member membership behavior after Production credential changes;
- run health, authentication, authorization, origin-security and runtime-isolation smoke before treating the cutover as complete;
- preserve the R0.3 `IN_PROGRESS` status until both hosted environments pass independently.

The Production `SUPABASE_SERVICE_ROLE_KEY` is server-only. Never commit it, print it to CI logs or store it in documentation.

## Isolation verification guard

Verify the real public identifiers with:

```bash
NEXGEN_STAGING_APP_URL=https://staging.example.com \
NEXGEN_PRODUCTION_APP_URL=https://example.com \
NEXGEN_STAGING_SUPABASE_URL=https://staging-ref.supabase.co \
NEXGEN_PRODUCTION_SUPABASE_URL=https://production-ref.supabase.co \
npm run check:env-isolation
```

The guard fails if Staging and Production share the same application origin or Supabase project ref. It consumes and prints only public URLs/project refs; it does not require secrets.

After the deployments are wired, capture `/api/health` from both environments and run `npm run check:runtime-isolation` as documented in `docs/r0.3-environment-isolation-verification.md`.

## Required environment variables

See `.env.example`.

## Minimum configuration rules

- Server-only credentials must remain server-only.
- Session signing material must be high entropy.
- Never commit `.env.local`.
- Never copy Production credentials into Development or Staging.
- Production configuration must be reviewed independently rather than copied from Staging as a shortcut.
- Public Supabase URL and publishable-key values must correspond to the same project as the server-only service-role key.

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
