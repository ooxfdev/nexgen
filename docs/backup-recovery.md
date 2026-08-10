# Backup / Recovery Runbook

## Scope

R0.13 requires a documented database backup strategy, storage recovery strategy, migration recovery process, disaster recovery steps, and at least one successful restore/recreate workflow in non-production.

This runbook is designed for Nexgen's current zero-cost bootstrap topology. It must be hardened further before public Production traffic if the hosting plan or data footprint changes.

## Recovery principles

- Production data is never used as a test target for destructive recovery drills.
- Versioned migrations in Git are the authoritative schema-recreation path.
- Backup data and schema migrations are separate recovery assets: migrations recreate structure; backups recover user data.
- Credentials, tokens, session material, and private user data must not be committed to Git or printed in CI logs.
- A recovery is not complete until access controls, RLS, application build, and critical auth/member behavior are re-verified.

## Database backup strategy

### Current Free-plan bootstrap

Supabase Free projects do not provide the same retained daily backup history as paid projects. Before Nexgen accepts important user data, maintain logical database exports outside the live project using the Supabase CLI `db dump` workflow.

Minimum operating policy once real user data exists:

1. Create a logical database dump before every high-risk migration or recovery-sensitive infrastructure change.
2. Keep a recent off-site copy outside the live Supabase project.
3. Encrypt backup archives at rest when they contain user data.
4. Record the source environment, schema migration head, creation timestamp, and checksum with each archive.
5. Never commit a user-data dump into the Git repository.
6. Periodically test that a retained dump can be restored into a disposable non-production target when a suitable target is available.

When a paid Supabase plan is adopted, verify the platform backup/PITR policy and retention in the Supabase dashboard; do not assume plan defaults.

## Migration recovery

The repository keeps the complete schema history under `supabase/migrations/`.

For schema recreation in a disposable non-production environment:

```text
fresh local Supabase database
→ apply every committed migration
→ reset from empty state
→ verify migration history
→ run application/security tests
```

GitHub Actions performs this against the local Supabase stack, so the destructive operation cannot touch hosted Staging or future Production.

For a remote Development/Staging project, `db reset --linked` is destructive and must only be used after independently confirming the linked project is disposable. Never run a remote reset against Production.

## Storage recovery strategy

Supabase database backups contain Storage metadata but do not restore the underlying Storage objects. Database and object recovery must therefore be planned independently.

Current R0 state: there are no active Nexgen Storage buckets, so there is no R0 object payload to restore.

Before the first feature stores user files:

1. Define each bucket's owner, privacy level, retention policy, and maximum acceptable data loss.
2. Maintain an inventory of bucket names and access policy expectations.
3. Establish an object export/copy process to an independent recovery location using supported Storage/S3-compatible tooling.
4. Keep object backup credentials outside Git and application logs.
5. Restore objects and metadata into non-production first when practical.
6. Re-verify private-bucket policies and signed-access behavior before reopening traffic.

A database restore alone must never be treated as a complete Storage restore.

## Non-production recreate drill

R0.13 uses the GitHub Actions local Supabase stack as the zero-cost non-production recovery target.

The drill is successful only when all of the following pass on the same commit:

1. Start a fresh local Supabase database.
2. Apply all committed migrations.
3. Reset/recreate the database from an empty state.
4. Verify the local migration history is readable after recreation.
5. Run the existing application, permission, RLS, auth/security, typecheck, lint, and production-build gates.
6. Stop the local stack with no retained CI database volume.

The CI workflow deliberately uses local Supabase commands and contains no remote project reference for this drill.

## Disaster recovery procedure

1. Declare the incident and identify the affected environment and time window.
2. Freeze risky writes or deployments when continuing writes could increase loss.
3. Preserve available logs, migration history, and the latest known-good backup/object copies.
4. Identify the last known-good application commit and database migration head.
5. Recreate/restore into a non-production target first when time and incident severity allow.
6. Validate schema, migrations, RLS, roles/permissions, Telegram authentication, membership gating, health checks, and critical application routes.
7. For Storage incidents, restore object bytes separately from database metadata and validate privacy controls.
8. Promote the recovered state through the controlled deployment path; do not bypass the Critical Gate to speed up recovery.
9. Rotate credentials if compromise is suspected.
10. Record timeline, impact, data-loss window, recovery point, validation evidence, and follow-up actions.

## Recovery evidence record

For each drill or real recovery record:

- date/time;
- commit SHA;
- environment/target;
- migration head;
- backup or recreate method;
- tests/checks executed;
- result and duration;
- known limitations;
- operator/automation source.

R0.13 is complete only after a hosted CI run proves the non-production recreate drill on the R0.13 change itself. R0 overall remains IN_PROGRESS while R0.3 Environment Isolation is still in bootstrap mode.