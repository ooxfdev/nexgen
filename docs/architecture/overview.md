# Architecture Overview — R0 Foundation + R1 Knowledge

## Style

Nexgen is a **Modular Monolith**. Feature domains share infrastructure but preserve clear source-of-truth ownership.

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

## Active modules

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
  knowledge/
    domain/               canonical Resource contracts and validation
    application/          Resource visibility / permission policy
  infrastructure/
    supabase/             vendor adapter
```

R0 Foundation is COMPLETE in Production. R1 Knowledge was implemented and validated on `develop` under the controlled-parallel authorization and is now in controlled Production promotion/stabilization. R1 is not Production COMPLETE until the exact `main` deployment and post-promotion verification close.

## Ownership

- `core/permissions` owns authorization decisions.
- `identity` owns Telegram identity/session concepts.
- `knowledge` owns the canonical Resource model and Knowledge-specific visibility/publication rules.
- Supabase is infrastructure, not a business-logic owner.
- `app` composes services and UI; it must not become the system of record.

## Permission authority

`role_permissions` in PostgreSQL is the authoritative role-to-permission grant source. The Core Permission Engine receives typed resolved permission keys and makes the allow/deny decision; it does not maintain a second role-permission matrix.

Knowledge consumes the existing `knowledge.read`, `knowledge.submit`, and `knowledge.review` permissions rather than creating a parallel role matrix.

## Authentication boundary

Nexgen uses Telegram identity verification plus a Nexgen HMAC-signed, HttpOnly application session. Supabase is the persistence layer and is accessed for protected identity/control-plane operations through the server-only adapter. Supabase Auth/SSR browser sessions are not a second identity system.

R1 follows the same boundary: Resource tables have RLS enabled and no direct browser grants. Knowledge routes authorize through the application layer before repository access.
