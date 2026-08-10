# Backup / Recovery Runbook

## Recovery objectives

Nexgen treats versioned migrations as the source of truth for database structure. Provider backups or logical data exports protect mutable production data; they do not replace migrations, access-control verification, or application smoke tests.

R0 uses a zero-cost bootstrap topology, so this runbook does not assume paid point-in-time recovery. Before public Production traffic, verify the backup capabilities of the actual Supabase plan in use and record the operational RPO/RTO that those capabilities can support.

## Database backup strategy

- Keep every schema/control-plane change in ordered, versioned migrations committed to Git.
- Never rely on an unrecorded Dashboard-only schema change as recovery state.
- Before a high-risk migration, create the best available data backup/export for the active environment, test the migration outside Production, and document rollback or forward-recovery steps.
- Prefer expand → migrate/backfill → verify → contract so recovery does not depend on destructive rollback.
- When platform-managed backups are unavailable or insufficient, take an operator-controlled logical database export before high-risk Production changes. Store backup artifacts outside the repository and protect them as sensitive data.
- A restored database is not considered healthy until migration version, seed/control data, RLS, browser privileges, and application behavior have been revalidated.

## Storage recovery strategy

R0 currently has no Supabase Storage buckets, so there is no R0 object payload to restore. The recovery verification intentionally asserts that the bucket inventory remains empty.

Before any future storage-backed feature launches:

- maintain an inventory of bucket name, owner, privacy class, retention rule, and recovery source;
- keep private buckets private after recovery and revalidate policies before serving traffic;
- keep recoverable object copies outside the same failure domain when the data cannot be regenerated;
- verify signed/private access behavior after restore;
- never treat database metadata alone as a backup of object bytes.

## Migration recovery

1. Identify the last known-good application commit and migration set.
2. Recreate a clean non-production database from the versioned migrations.
3. Run the recovery SQL verification for seed state, RLS, browser privileges, and storage inventory.
4. Run the application unit/integration/security contracts.
5. Build the exact application revision and smoke its health surface.
6. For a real incident, restore/reconcile mutable data only after the recovered schema and access controls are known-good.
7. Promote recovery through the normal controlled release process rather than bypassing CI/CD.

## Repeatable recreate-from-empty drill

The repository includes `.github/workflows/recovery-drill.yml`, exposed as a manual `workflow_dispatch` workflow. It is intentionally isolated and requires no Nexgen cloud/runtime credential.

The drill performs this sequence:

1. Start a fresh local Supabase stack in an ephemeral GitHub Actions runner.
2. Recreate the database with `supabase db reset --local --no-seed`.
3. Apply all versioned migrations in order.
4. Run `scripts/recovery-verify.sql`, which verifies the expected R0 roles, permissions, role-permission grants, feature flags, RLS on all 12 core tables, browser privilege boundaries, and the R0 storage inventory.
5. Run the full unit/integration/security contract suite.
6. Build the Next.js production application.
7. Start the recovered build and require `/api/health` to return the healthy payload.
8. Destroy the local Supabase stack without retaining runner state.

This automated drill proves deterministic database/application recreation without touching the hosted QA database or requiring an additional paid Supabase project.

### Telegram post-recovery validation

A fully interactive Telegram OIDC login and a live channel membership transition require a real Telegram user/session and are not embedded in the credential-free local recovery workflow. The automated drill still executes the Telegram cryptographic/session contracts. After a real environment recovery, the operator must repeat the existing hosted Member / Non-member / Join / Leave smoke before reopening user traffic. R0.5 already established that hosted E2E path; R0.13 establishes that the application/database foundation can be recreated independently.

## Disaster recovery procedure

1. Declare the incident, identify scope, and freeze risky writes when necessary.
2. Preserve logs and identify the last known-good application commit, migration version, database point, and storage inventory.
3. Recreate/restore into non-production first when incident timing allows.
4. Validate migration version, seed/control data, RLS, browser privileges, storage privacy, unit/security contracts, build, and health.
5. Run external integration smoke tests relevant to the incident, including Telegram identity/membership before reopening protected access.
6. Rotate credentials if compromise is possible; never restore a credential known to have been exposed.
7. Promote the recovered state through the controlled CI/CD path.
8. Record the incident timeline, recovery point, validation evidence, data-loss window if any, and corrective actions.

## R0.13 hosted proof — 2026-08-10

GitHub Actions recovery run `31400855983` on commit `c62991015b98cd0dcb6638246c484e2cc33ad798` successfully executed the non-production recreate workflow:

- isolated local Supabase startup: PASS;
- four versioned R0 migrations recreated from empty: PASS;
- `R0.13 recovery database verification: PASS`;
- full automated suite: **69/69 tests passed**;
- Next.js production build: PASS;
- recovered application `/api/health`: PASS;
- local recovery environment teardown: PASS.

No Production or hosted QA database was modified by the drill.

R0.13 is **COMPLETE** once this repeatable workflow, verification script, and runbook are promoted through the normal repository release path.
