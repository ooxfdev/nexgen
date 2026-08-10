# R0.6 Permission Engine

## Authority model

Nexgen uses permission keys as the server-side authorization contract.

- `roles`, `permissions`, and `role_permissions` in PostgreSQL define grants.
- `user_roles` assigns roles to users.
- `src/core/permissions/engine.ts` is the single pure permission decision engine.
- `src/identity/services/authorization.ts` is the server request guard that resolves database permissions for the signed Nexgen session.
- API routes request a permission key; they do not inspect privileged role names directly.

## Protected assignments

`user_roles` and `memberships` are server-controlled tables. Browser roles (`anon`, `authenticated`) have direct privileges revoked and explicit deny-all RLS policies. A member therefore cannot promote their own role or change their protected membership tier directly from the browser.

## HTTP behavior

- Missing/invalid Nexgen session: `401 unauthorized`.
- Valid session without the requested permission: `403 forbidden`.
- Unexpected authorization infrastructure failure: `500 authorization_failed`.

## R0.6 validation

Required validation:

1. Member has no `admin.users` or `admin.system` grant.
2. Moderator has `community.moderate` and `knowledge.review` but no admin or prop-management grant.
3. Browser roles cannot write `user_roles` or `memberships`.
4. Admin APIs use `requireRequestPermission` server-side.
5. No source authorization path checks `admin` or `moderator` role names directly.
