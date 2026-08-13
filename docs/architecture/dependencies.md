# Module Dependency Rules — R0 + R1

Allowed direction for active Foundation + Knowledge code:

```text
app
├──→ core
├──→ identity
├──→ knowledge
└──→ infrastructure (composition only)

identity
├──→ core
└──→ infrastructure

knowledge
└──→ core

infrastructure
└──→ core (configuration/contracts only)

core
└──→ no feature module
```

Rules:

1. `core` never imports `identity`, `knowledge`, or future feature modules.
2. `knowledge` may consume Core permissions/contracts but must not depend on Identity implementation details.
3. Business rules do not live in React components.
4. External calls remain behind adapters/services.
5. Cross-domain contracts are typed.
6. Shared engines have one authoritative implementation.
7. Deep imports across unrelated future domains are prohibited.
8. Resource persistence must not create a second authorization system; Knowledge uses the Core Permission Engine.
9. R2 Community must not be introduced into the R1 Production tree until R1 promotion and stabilization are complete.
