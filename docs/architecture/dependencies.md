# Module Dependency Rules

Allowed direction for R0:

```text
app
├──→ core
├──→ identity
└──→ infrastructure (composition only)

identity
├──→ core
└──→ infrastructure

infrastructure
└──→ core (configuration/contracts only)

core
└──→ no feature module
```

Rules:

1. `core` never imports `identity` or future feature modules.
2. Business rules do not live in React components.
3. External calls remain behind adapters/services.
4. Cross-domain contracts are typed.
5. Shared engines have one authoritative implementation.
6. Deep imports across unrelated future domains are prohibited.
