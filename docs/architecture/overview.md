# Architecture Overview — R0

## Style

Nexgen begins as a **Modular Monolith**. Feature domains share infrastructure but preserve clear source-of-truth ownership.

```text
App / UI
  ↓
Application services
  ↓
Domain contracts & rules
  ↓
Repositories / adapters
  ↓
Supabase / Telegram / external services
```

## R0 modules

```text
src/
  app/                    Next.js routing / composition
  core/
    config/               environment parsing
    feature-flags/        centralized feature evaluation
    i18n/                 public copy keys
    observability/        structured logging
    permissions/          centralized Permission Engine
    ui/                   shared design primitives
  identity/
    domain/               identity/session types
    repository/           persistence boundary
    services/             Telegram verification, membership, session
  infrastructure/
    supabase/             vendor adapter
```

## Ownership

- `core/permissions` owns authorization decisions.
- `identity` owns Telegram identity/session concepts.
- Supabase is infrastructure, not a business-logic owner.
- `app` composes services and UI; it must not become the system of record.


## Permission authority

`role_permissions` in PostgreSQL is the authoritative role-to-permission grant source. The Core Permission Engine receives typed resolved permission keys and makes the allow/deny decision; it does not maintain a second role-permission matrix.

## Authentication boundary clarification

R0 uses Telegram identity verification plus a Nexgen HMAC-signed, HttpOnly application session. Supabase is the persistence layer and is accessed for protected identity/control-plane operations through the server-only adapter. Supabase Auth/SSR browser sessions are not a second identity system in R0.
