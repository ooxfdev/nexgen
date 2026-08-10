# Backup / Recovery Runbook

## Database

- Enable/verify Supabase database backup policy appropriate to the paid plan/environment.
- Keep all schema changes in versioned migrations.
- Before high-risk migration: back up, test in Staging, document rollback/recovery, then deploy.
- Prefer expand → migrate/backfill → verify → contract.

## Storage

- Maintain a storage inventory and retention policy.
- Private buckets must remain private after recovery.
- Verify signed-access behavior after restore.

## Recreate-from-empty drill

In a non-production Supabase project:

1. Create a fresh project.
2. Apply migrations in order.
3. Verify roles/permissions seed data.
4. Run RLS checks.
5. Run Telegram-auth/member E2E.
6. Run application build and smoke test.

## Disaster recovery

1. Declare incident and freeze risky writes if necessary.
2. Identify last known-good database/storage point.
3. Restore into non-production first when time allows.
4. Validate schema/version and core access controls.
5. Promote recovery following controlled change process.
6. Record incident timeline and corrective actions.

R0 cannot be marked COMPLETE until at least one non-production recreate/restore workflow has been executed successfully.
