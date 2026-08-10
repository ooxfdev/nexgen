# R0.10 Feature Flags

## Purpose

Nexgen uses server-side feature flags to release future modules gradually without using deployment as the only on/off control. Feature flags are rollout controls, not authorization controls.

## Definitions

R0 feature keys are centralized in `src/core/feature-flags/definitions.ts` and correspond to the rows seeded in the `public.feature_flags` table.

Each database flag provides:

- `enabled` — global kill switch
- `admin_only` — internal/admin beta gate
- `allow_user_ids` — explicit internal/user beta allow-list
- `rollout_percent` — deterministic percentage rollout from 0 to 100

## Server-side evaluation

Browser roles have no direct access to `public.feature_flags`. The hardening migration removes the browser read policy and revokes table access from `anon` and `authenticated`.

`src/infrastructure/supabase/feature-flags.ts` loads flag state through the server-only service-role client and passes the normalized definition to the shared evaluator in `src/core/feature-flags/engine.ts`.

Callers should use `isFeatureEnabled(key, context)` at a server boundary when the flag value comes from the database.

## Evaluation order

The evaluator applies these controls in order:

1. `enabled = false` always disables the feature.
2. `admin_only = true` requires the existing `admin.system` permission.
3. An allowed `userId` can enter an internal beta when the feature is otherwise enabled.
4. `rollout_percent = 100` enables the remaining eligible users.
5. `rollout_percent = 0`, or a missing user identity for partial rollout, disables access.
6. Values between 1 and 99 use a stable bucket derived from `flag key + user ID`, so the same user does not randomly move in and out of a rollout between requests.

## Authorization boundary

A feature flag must never replace permission checks, membership checks, RLS, or server authorization. If a route or operation requires a permission, that permission must still be enforced even when its feature flag is enabled.

For example, `admin_only` is useful for beta targeting, while `requireRequestPermission` remains the security boundary for admin operations.

## R0.10 exit proof

Automated tests execute the real TypeScript evaluator and prove the roadmap requirement: an enabled admin-only feature evaluates `true` for a context with `admin.system` and `false` for a normal member context.

Additional tests cover explicit user allow-list beta, 0%/100% rollout boundaries, the global disabled override, DB adapter wiring, and alignment between typed definitions and seeded database flags.
