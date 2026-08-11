# R1 Exit Stabilization

Status: **IMPLEMENTATION CANDIDATE — not R1 COMPLETE**

This controlled-parallel scope closes the remaining implementation gap identified against the R1 exit criteria: reviewers/admins with `knowledge.review` must be able to manage published Resource metadata and Resource categories.

## Management surface

`/library/review/manage` is gated by the same active-session, Telegram-membership and centralized `knowledge.review` permission boundary as the submission review queue.

The surface supports:

- listing published and archived Resources;
- editing Resource type, title, description, source, original creator, cover, category, language, rights status, visibility, published/archive state, verification timestamp and tags;
- creating Resource categories;
- updating Resource category slug, name and description.

The existing review queue links to the management surface. This does not create a new role or permission; it reuses `knowledge.review`.

## Security and audit boundary

Management mutation APIs:

- require a trusted same-origin request;
- derive actor identity from the signed Nexgen session;
- require `knowledge.review`;
- require active Telegram membership;
- apply rate limiting;
- reject unexpected input fields, including client-supplied actor/reviewer identity.

Database mutations are exposed only through `SECURITY DEFINER` RPCs granted to `service_role`. `PUBLIC`, `anon`, and `authenticated` cannot execute them directly. Resource updates are restricted to existing non-deleted Resources in `published` or `archived` state so this management path cannot bypass the submission/review workflow to publish pending content.

Every Resource metadata update and category create/update writes an `audit_logs` record. Resource and category updates capture before/after state.

## Proof

`R1 Exit Stabilization Proof` starts a fresh local Supabase environment, replays all migrations from empty state, and verifies:

- management RPC existence;
- browser-role execute denial and service-role execute permission;
- category create/update behavior and audit records;
- Resource metadata update and tag replacement;
- Resource before/after audit integrity;
- invalid actor rejection;
- rejection of `pending_review` through the management path;
- invalid category rejection;
- invalid category-slug rejection.

Application contract tests additionally verify strict input normalization, unexpected identity-field rejection, same-origin/membership/permission guards, and reviewer-gated page wiring.

## R1 exit status

This work does **not** by itself declare R1 complete. The roadmap still requires interactive exit evidence that a real member can complete the end-to-end Knowledge loop: login, search, open a Resource, read an entitled private PDF, save, continue reading, create a Collection, submit a Resource, and that an authorized reviewer/admin can complete review and management actions. R1 also requires no unresolved P0/P1 access-control issue.

R0 remains `IN_PROGRESS` because R0.3 dedicated hosted Staging data/storage isolation is still pending. This scope does not create paid infrastructure, does not promote to `main`/Production, and does not begin R2.
