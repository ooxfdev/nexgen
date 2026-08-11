# R1 MVP Stabilization

## Status

**R1 — KNOWLEDGE is STABILIZING on the owner-authorized controlled-parallel `develop` line.**

R0 remains `IN_PROGRESS` because R0.3 still lacks a dedicated hosted Staging data environment isolated from Production data/storage. This document does not promote R1 to `main`, does not mark the ordered release sequence complete, and does not authorize R2.

## Why this stabilization exists

R1.1 through R1.11 are implemented on `develop` and their dedicated security/privacy/database proofs are green. Exit-criteria reconciliation found two user-facing Admin capabilities that were not yet represented after publication:

1. manage published Resource metadata; and
2. manage Resource categories.

It also found that R1 evidence was distributed across feature-specific workflows rather than one runtime proof walking the member/Admin Knowledge core loop.

This stabilization closes those gaps without adding paid infrastructure or weakening an existing authorization boundary.

## Catalog administration boundary

Catalog administration requires `admin.system`; `knowledge.review` by itself is insufficient.

Published Resource metadata can be edited through a server-only application boundary. The mutation:

- derives the actor from the signed Nexgen session;
- requires active membership, same-origin browser mutation metadata, rate limiting, and `admin.system`;
- accepts only Resource metadata fields and never accepts owner, status, publication timestamp, reviewer identity, or actor identity from the browser;
- requires rights verification on every published metadata edit;
- keeps published status, creator ownership, and publication timestamp unchanged;
- refreshes the rights verification timestamp;
- preserves private-PDF consistency and refuses incompatible type/rights changes;
- replaces tags atomically; and
- writes an audit-log record.

Category administration is also server-only and audit logged. Categories are archived rather than deleted. Existing Resources may retain an archived category for historical context, but archived categories cannot be newly assigned and are removed from the member submission taxonomy until restored.

Browser roles have no direct execute grant on the catalog-management RPCs.

## R1 exit-criteria proof matrix

| Exit capability | Runtime / proof evidence in this stabilization |
|---|---|
| Login gate | Anonymous Library request redirects to Telegram authentication; runtime sessions use the same HMAC session format as `src/identity/services/session.ts` |
| Search | Authenticated member exercises Library search and Universal Search against the seeded published Resource |
| Open Resource | Authenticated member opens the real Resource detail route |
| Read PDF if authorized | Runtime proof opens the real Reader shell and saves valid PDF reading progress; private signed-URL issuance remains covered by the stricter R1.3/R0.5 entitlement proof described below |
| Save | Runtime proof favorites the Resource and verifies the Favorites Library view |
| Continue Reading | Runtime proof saves Read Later, records page progress, then verifies the saved/reading Library view |
| Create Collection | Runtime proof creates a private Collection, adds the Resource, and opens Collection detail |
| Submit Resource | Member submits a Resource through the real submission API |
| Admin review | Member is denied review; Admin opens the review queue and approves with rights verification |
| Manage Resource metadata | Moderator/member are denied catalog write; Admin edits the newly published Resource and the member-facing detail reflects the change |
| Manage categories | Admin creates, edits, archives, and restores a category; member submission taxonomy removes/restores it accordingly |
| Access-control P0/P1 guard | Dedicated database proof checks browser RPC grants, immutable publication fields, rights verification, archived taxonomy assignment, private-PDF invariants, and audit trails |

## Private PDF entitlement composition

The local runtime proof intentionally does **not** bypass or mock away the strongest private-file security property.

`GET /api/knowledge/resources/:resourceId/pdf-access` forces a fresh Telegram membership recheck before issuing a short-lived signed Storage URL. A fresh local database cannot truthfully prove that live provider decision without real Telegram credentials and a real member.

Therefore R1 exit evidence is composed as follows:

- this stabilization proves the authenticated Reader shell, valid PDF metadata, reading-progress/Continue Reading behavior, and the surrounding application authorization path on a fresh isolated database;
- the existing R1.3 private-PDF proof remains authoritative for private Storage/browser privilege boundaries and signed-URL behavior; and
- the existing R0.5 hosted Telegram proof remains authoritative for real Member / Non-member / Join / Leave identity and membership behavior.

No test login endpoint, session bypass, membership bypass, or weaker PDF-access path is added to production code.

## Dedicated workflow

`.github/workflows/r1-mvp-proof.yml` performs the following on GitHub Actions:

1. creates a fresh local Supabase environment and applies migrations;
2. replays all migrations from the empty state;
3. runs `scripts/r1-mvp-admin-verify.sql` for database privacy/invariant proof;
4. seeds isolated member/Admin/moderator actors and a published owned PDF;
5. exports only the local Supabase application configuration;
6. builds the production Next.js application;
7. starts the built application on localhost;
8. runs `scripts/r1-mvp-runtime-proof.mjs` through real HTTP routes and APIs; and
9. destroys the local application/database environment.

No Production database, hosted Staging database, Vercel Production deployment, secret rotation, Telegram semantics, or paid Supabase resource is part of this workflow.

## Completion rule

This implementation branch must not be described as `R1 COMPLETE` merely because the code exists.

The stabilization is eligible for merge to `develop` only after:

- Nexgen CI/CD is green;
- all existing R1.8–R1.11 regression proofs remain green;
- the new R1 MVP Stabilization Proof is green on the exact PR head; and
- the PR Preview is green.

After merge, the same proof must pass on the exact `develop` merge commit together with the Staging candidate. Only then should a separate release-status reconciliation record the resulting R1 functional-exit evidence. R0.3 still governs whether the ordered release can be promoted toward Production.

## Boundaries

- No R2 work.
- No `main` / Production promotion.
- No paid Supabase resources.
- No direct Production data changes.
- No new test-only authentication or authorization bypass.
