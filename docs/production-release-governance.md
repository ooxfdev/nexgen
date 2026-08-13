# Production Release Governance

## Purpose

Nexgen uses `main` as the only Production source branch while `develop` remains the integration branch. The Production release manifest is a fail-closed repository contract that prevents a later release from reaching Production accidentally.

## Current controlled promotion

R0 Foundation is COMPLETE in Production. R1 Knowledge completed its implementation and MVP exit validation on `develop` and is now in the controlled Production promotion path.

`config/production-release.json` declares the R1 promotion candidate:

- Production release candidate: `R1`
- Production source branch: `main`
- Promotion state: `promotion-approved`
- exact migration allow-list: 16 files (4 R0 + 12 R1/privilege migrations)
- R2 Community source prefixes blocked from the R1 Production tree
- release status must keep R0 COMPLETE, R1 STABILIZING, and R2 not started

`promotion-approved` means the repository candidate is authorized to pass the promotion gates. It does **not** mean R1 is already Production COMPLETE. After the exact `main` deployment and post-promotion runtime/security stabilization pass, a separate closure change must move R1 to COMPLETE and set the manifest back to `locked`.

## Enforcement

`npm run check:production-release` runs inside Application Quality for pushes to `main` and pull requests targeting `main`. It validates:

1. the supported release and promotion state,
2. the exact migration set,
3. blocked future-release paths,
4. required release-status fragments.

Critical Gate depends on Application Quality and Migration Replay. Production Deployment depends on Critical Gate. A governance failure therefore blocks Production deployment.

## R1 schema/app sequencing

The R1 migrations were reviewed as additive and rolling-compatible with the R0 application. The controlled promotion therefore uses this order:

1. promotion candidate passes repository CI and R1 proof workflows,
2. apply the exact 12 R1 migrations to the isolated Production Supabase project,
3. verify migration history, privileges/RLS/storage boundaries and Security Advisor,
4. merge the exact R1 candidate to `main`,
5. deploy the exact `main` artifact through CI,
6. run R0 regression + R1 Production smoke/stabilization,
7. lock R1 and mark it COMPLETE only after the evidence passes.

No paid Supabase branch, direct browser credential, bypass route or second authentication path is part of this promotion.

## Secret boundary

The manifest contains no credentials. Server-only Supabase, Telegram and OIDC credentials remain environment-scoped and are never committed or printed by the governance guard.
