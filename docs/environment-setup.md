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
| Production | Vercel Production deployment target exists, but its runtime/data environment is not considered ready for real user traffic |

This is a budget-constrained bootstrap mode, **not** completion of R0.3 Environment Isolation. R0.3 remains IN_PROGRESS until Staging can be deployed and tested without touching a separate Production data environment.

## Production promotion prerequisites

Before the hosted QA data environment is promoted for public Production traffic:

- stop using it as a shared Staging target during the promotion window;
- clean or explicitly retain only approved data;
- configure the Production runtime mode and final app URL;
- configure a Production-ready data target and matching application configuration;
- rotate pre-production credentials before public use;
- validate Telegram authentication configuration and final redirect/trusted origins;
- run security, migration, health, authentication and membership smoke tests;
- complete the backup/recovery proof before accepting real user traffic.

When budget allows, restore the roadmap target by adding a dedicated cloud Staging environment separate from Production.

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
