# ADR-0001 — Start as a Modular Monolith

Status: Accepted  
Date: 2026-08-09

## Context

Nexgen will eventually include Knowledge, Community, Trader OS, Analytics, Prop, Broker/Rebate, Trust, AI, Rewards, and Admin. Starting with microservices would introduce deployment, transaction, observability, and debugging complexity before the product requires it.

## Decision

Use one Next.js application and one Supabase/PostgreSQL data platform while preserving explicit domain/module boundaries.

## Consequences

Positive:

- faster early development
- simpler data consistency
- fewer operational failure modes
- easier end-to-end testing

Constraint:

- imports and ownership boundaries must be enforced so the monolith does not become an unstructured codebase.

Future services may be extracted only when measurable scale/operational reasons justify it.
