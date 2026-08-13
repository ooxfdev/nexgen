# Environment Setup

## Target topology

Nexgen uses three isolated environment roles:

- Development
- Staging
- Production

Each environment has an independent execution boundary. Staging and Production use separate hosted database/storage resources and separately scoped integration credentials. Development uses local Supabase plus fresh-database migration replay in CI so the project stays within the zero-cost topology.

## Current zero-cost isolated topology

| Environment role | Current implementation |
|---|---|
| Development | Local Supabase plus fresh-database migration replay in CI |
| Staging / hosted QA | `Nexgen Development` Supabase project (`pyhuahwdjinzeigrjkeo`) with Vercel Preview/Staging candidates sourced from `develop` |
| Production | Dedicated `Nexgen Production` Supabase project (`jryvaktzkforuxwmbfbg`) with Vercel Production sourced only from `main` |

R0.3 Environment Isolation and the R0 Foundation release are **COMPLETE**. Production and Staging have distinct hosted Supabase projects, separately scoped Vercel required environment-variable records, separate Telegram bot credentials, and independent runtime fingerprints. The completed Production cutover and post-cutover smoke evidence is recorded in `docs/release-status.md`.

No paid Supabase branch or Pro-plan resource is required for this topology.

## R1 controlled Production promotion

R1 Knowledge completed implementation and MVP exit validation on `develop`. The current controlled promotion keeps the same environment boundaries and follows a schema/app sequence designed for the additive R1 migrations:

1. reconcile the validated `develop` R1 tree with the current R0-complete `main` tree;
2. run main-target Application Quality, fresh Migration Replay, Pull Request Preview and the dedicated R1 proof workflows;
3. only after those gates pass, apply the exact R1 migration set to the isolated Production Supabase project;
4. verify Production migration history, RLS/browser-denial boundaries, service-role privileges, private storage and Security Advisor;
5. merge the exact promotion candidate to `main`;
6. let the gated `main` pipeline build and deploy the exact Production artifact;
7. run R0 regression plus R1 runtime/security stabilization;
8. mark R1 Production COMPLETE and lock its release manifest only after that evidence passes.

R2 Community remains blocked until R1 Production promotion and stabilization are complete.

## Historical bootstrap evidence

The 2026-08-11 bootstrap Production proof predates the dedicated Production Supabase cutover. It established key presence and baseline runtime/security behavior, but it is historical evidence only. See `docs/r0.3-bootstrap-production-proof.md`.

The 2026-08-12 isolated-topology proof established separate hosted Staging/Production projects. The remaining R0.3 credential cutover and independent smoke were completed on 2026-08-13. See `docs/r0.3-isolated-hosted-topology-proof.md`, `docs/r0.3-environment-isolation-verification.md`, and `docs/release-status.md`.

## Isolation controls

- Staging must remain pointed only at Supabase project `pyhuahwdjinzeigrjkeo`.
- Production must remain pointed only at Supabase project `jryvaktzkforuxwmbfbg`.
- Never copy Staging service-role, Telegram, session or OIDC secrets into Production.
- Never copy Production credentials into Development or Staging.
- Public Supabase URL/publishable-key values and the server-only backend key must belong to the same project.
- Production configuration is reviewed independently rather than copied from Staging as a shortcut.
- Production schema changes must be represented by repository migrations and promoted through the controlled release path.

The Production `SUPABASE_SERVICE_ROLE_KEY` is server-only. Never commit it, print it to CI logs or store it in documentation.

## Isolation verification guard

Verify public environment identities with:

```bash
NEXGEN_STAGING_APP_URL=https://nexgen-r0-staging.vercel.app \
NEXGEN_PRODUCTION_APP_URL=https://nexgen-r0-preview.vercel.app \
NEXGEN_STAGING_SUPABASE_URL=https://pyhuahwdjinzeigrjkeo.supabase.co \
NEXGEN_PRODUCTION_SUPABASE_URL=https://jryvaktzkforuxwmbfbg.supabase.co \
npm run check:env-isolation
```

The guard fails if Staging and Production share an application origin or Supabase project ref. It consumes only public URLs/project refs; it does not require secrets.

Runtime fingerprints are exposed through the non-secret `/api/health` deployment identity and can be checked with `npm run check:runtime-isolation` as documented in `docs/r0.3-environment-isolation-verification.md`.

## Required environment variables

See `.env.example`.

## Minimum configuration rules

- Server-only credentials remain server-only.
- Session signing material must be high entropy.
- Never commit `.env.local`.
- Environment-specific secrets must use environment-specific Vercel records.
- Production and Staging must remain independently verifiable after every release promotion.

## Release flow

```text
feature branch
→ PR to develop
→ Preview + automated checks
→ merge to develop
→ Staging + QA / release proofs
→ controlled promotion PR to main
→ main-target checks + Preview + release proofs
→ Production schema gate when required
→ merge to main
→ gated Production deploy
→ post-promotion smoke + stabilization
```
