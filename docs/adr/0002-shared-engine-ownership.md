# ADR-0002 — One Owner for Shared Engines

Status: Accepted  
Date: 2026-08-09

## Decision

Nexgen must have one authoritative implementation for shared business logic. In R0 this begins with the Permission Engine and Feature Flag evaluator. Future releases must follow the same pattern for Risk, Analytics, Notifications, Search, normalized Trade/Account models, Prop Rule versioning, and Trust verification.

## Rule

A new screen/module may consume an engine but must not reimplement its formulas or policy.

## Failure prevented

Without this rule, multiple dashboards can produce conflicting permissions, risk calculations, analytics metrics, or provider statuses.


## Permission authority

`role_permissions` in PostgreSQL is the authoritative role-to-permission grant source. The Core Permission Engine receives typed resolved permission keys and makes the allow/deny decision; it does not maintain a second role-permission matrix.
