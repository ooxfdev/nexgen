# ADR 0003 — Generic Resource Model

Status: Accepted for R1.1 controlled parallel implementation
Date: 2026-08-11

## Context

Nexgen Knowledge must represent books, PDFs, articles, videos, websites, research, guides, tools, and templates without creating a separate persistence model for every content type. Later R1 parts also need shared categories, tags, visibility, rights metadata, search, attribution, reading state, collections, and review workflows.

R0 remains IN_PROGRESS because R0.3 does not yet have a dedicated cloud Staging data environment. The owner explicitly authorized controlled parallel R1 work on 2026-08-11; this decision does not mark R0 or R1 complete.

## Decision

Use one authoritative `resources` entity for common Knowledge metadata.

- Resource-specific behavior is selected by the typed `resource_type` discriminator.
- Categories and tags are normalized instead of embedded as unstructured JSON.
- Rights metadata is represented explicitly with a typed rights status.
- Publication lifecycle and visibility are separate concepts.
- Resource visibility decisions live in the Knowledge application layer and consume the existing Core Permission Engine keys (`knowledge.read`, `knowledge.submit`, `knowledge.review`).
- Persistence remains server-side because Nexgen uses a custom Telegram application session rather than Supabase Auth browser identity.
- R1.1 does not implement Library UI, file storage, reading progress, collections, submission UI, search, or analytics.

## Consequences

Positive:

- New resource types can share search, filtering, moderation, attribution, and analytics infrastructure.
- R1.2–R1.11 can build on one canonical resource identifier.
- Permission and publication behavior can be tested independently from React UI.
- Category/tag relationships remain queryable and indexable.

Trade-offs:

- Type-specific metadata may require a later extension model if common columns become insufficient.
- `public` visibility is an application semantic; R1.1 still grants no direct browser access to the underlying Supabase tables.
- Private PDF storage details are intentionally deferred to R1.3.
