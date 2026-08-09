# NEXGEN — START HERE

Use these two files as the project source of truth:

1. `NEXGEN_MASTER_PROMPT.md`
2. `NEXGEN_ROADMAP.md`

## Instruction to the development agent

Read both files completely before making changes.

Treat `NEXGEN_MASTER_PROMPT.md` as the permanent product and engineering constitution.
Treat `NEXGEN_ROADMAP.md` as the implementation order, dependency map, release gates, and Definition of Done.

Before coding:

1. Inspect the existing repository.
2. Identify the CURRENT RELEASE and CURRENT PART.
3. Report what already exists and what is missing.
4. Identify dependencies, migrations, security boundaries, and regression risks.
5. Propose a scoped execution plan.
6. Implement ONLY the requested Part.
7. Run all required quality gates.
8. Provide the standard completion report.
9. STOP. Do not automatically begin the next Part.

If this is a new repository, start at **Release 0 — Foundation**.

Never attempt to build the entire Nexgen platform in one implementation pass.

Primary engineering rule:

> Preserve working systems, avoid duplicate business logic, and never sacrifice data integrity, security, or maintainability for feature speed.
