# R1 MVP Stabilization

Status: **EXIT-PROOF CANDIDATE — not promoted to main/Production**

This controlled-parallel scope validates the Release 1 exit criteria against the integrated `develop` implementation. It does not begin R2 and it does not change the unresolved R0.3 hosted Staging/Production data-isolation status.

## Runtime proof

`R1 MVP Stabilization Proof` runs on a fresh local Supabase stack and a production Next.js build. It does not use Production data, hosted secrets, paid infrastructure, a test-auth endpoint, or a Telegram-membership bypass.

The proof seeds isolated Member, Admin, and Moderator actors using the normal Nexgen role and membership tables, creates signed Nexgen session cookies with the same HMAC session contract as the application, starts the built application locally, and then exercises real HTTP/page boundaries.

Covered member loop:

1. anonymous Library access is forced toward Telegram authentication and must not render the protected Member Resource; the assertion accepts either a normal 3xx or Next.js streamed Server Component redirect;
2. active Member opens Library;
3. Library search and Universal Search return the seeded Resource;
4. Member opens Resource detail;
5. Member opens the private-PDF Reader shell;
6. Member saves Favorite;
7. Member saves Read Later and reading progress;
8. Continue Reading view renders the saved Resource;
9. Member creates a Collection and adds the Resource;
10. Member submits an external Resource;
11. Member is denied the reviewer mutation.

Covered authorized review/management loop:

1. Admin opens the review queue;
2. Admin approves the submitted Resource with verified rights metadata;
3. Admin opens Knowledge management;
4. a normal Member is denied Resource-management mutation;
5. Admin updates published Resource metadata;
6. the updated Resource is visible to the Member;
7. Admin creates a Resource category;
8. the category appears in the Member submission taxonomy;
9. Admin updates the category;
10. the updated category appears in both Member submission taxonomy and Knowledge management.

## Database and security proof

Before runtime execution, the workflow replays every migration from an empty database, verifies the server-role database privilege invariant, and reruns `scripts/knowledge-management-verify.sql`. The management proof verifies the RPC grant boundary, actor validation, published/archive state restriction, Resource/category mutation integrity, tag replacement, and audit-log before/after evidence.

The first runtime attempt exposed a Foundation-level reproducibility gap: an empty local replay could create every table and pass the existing browser-privacy checks while the PostgreSQL `service_role` still lacked ordinary table privileges required by Nexgen server repositories. RLS bypass is not a substitute for PostgreSQL table privileges.

`202608120002_server_role_table_privileges.sql` makes the backend invariant explicit instead of relying on provider/bootstrap defaults. It grants `service_role` schema usage plus CRUD on existing public tables and the required sequence privileges, and establishes matching default privileges for future tables/sequences created by migrations. It does **not** add `anon`/`authenticated` grants and deliberately does not grant execute on every function; privileged RPCs continue to own their explicit execute contracts.

`scripts/server-role-privileges-verify.sql` now runs in the standard Nexgen Migration Replay as well as the R1 MVP runtime workflow. `scripts/recovery-verify.sql` independently checks the same positive server boundary during recovery drills. This closes the blind spot where a database could be migration-complete but unusable by the server application.

The runtime workflow prefers Supabase's current server-only secret API key when the local CLI emits one and falls back to the legacy `service_role` key only when necessary. No elevated key is exported through a `NEXT_PUBLIC_*` variable.

Application-level contract tests guard these proof contracts so they cannot silently drift into a test-only auth or Telegram bypass or weaken server/browser key separation.

## Private PDF boundary

The runtime proof intentionally does **not** fake the private-PDF signed-URL issuance route. That route performs a live Telegram entitlement recheck by design. The runtime proof covers the real Reader shell and reading-progress path; the existing R1.3 private-PDF security proof and R0.5 real Telegram Member/Non-member/Join/Leave proof remain authoritative for live entitlement and direct private-file denial.

This limitation must not be removed by adding a production-reachable test bypass.

## Release status

Passing this workflow provides automated runtime evidence for the R1 core loop, but `R1 COMPLETE / MVP` should only be recorded after:

- the exact PR head passes Nexgen CI/CD and all R1.8–R1.11 regression proofs;
- the exact merge commit on `develop` passes the same proofs plus the R1 MVP Stabilization Proof;
- the develop Staging candidate is READY;
- there is no unresolved P0/P1 access-control issue.

R0 remains `IN_PROGRESS` until R0.3 has a dedicated hosted Staging data/storage environment isolated from Production. No R1 work from this stabilization scope is promoted to `main` while that Foundation blocker remains unresolved.
