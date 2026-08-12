# Production Release Governance

## Purpose

Nexgen keeps `develop` available for controlled-parallel release work while `main` remains the Production source branch. This creates a deliberate asymmetry: `develop` may contain a release that is not yet authorized for Production.

The Production release governance guard makes that asymmetry executable. It is defense in depth against accidentally merging a later release into `main` before the release train permits it.

## Current lock

`config/production-release.json` is the machine-readable Production release manifest.

The current manifest declares:

- Production release: `R0`
- Production source branch: `main`
- Promotion state: `locked`
- exact R0 migration allow-list: four promoted R0 migrations
- canonical R1 Knowledge path prefixes blocked from the R0 Production tree
- release-status fragments that must continue to describe R0 as current and R1 as not promoted

The migration allow-list is intentionally exact. An additional migration is not considered harmless drift: while the Production manifest is R0, any migration not explicitly listed is a release-boundary violation.

## Activation boundary

While this guard exists only on `develop`, it is **prepared governance infrastructure, not an active protection on the current `main` branch**. The current Production source cannot execute code that has not yet been selectively promoted to it.

The guard must therefore be included later as an R0-only selective change to `main` as part of the controlled R0.3 cutover/release work. That activation must not be accomplished by broadly merging `develop`, because `develop` already contains unpromoted R1.

Until that selective R0-only activation occurs, existing Critical Gate behavior and the rule against promoting `develop` remain the operative controls. Repository status and completion evidence must not claim that current `main` is protected by this new guard before activation is actually verified there.

## CI enforcement after activation

`npm run check:production-release` evaluates the checked-out repository against the manifest.

Once the guard is present on the branch being evaluated, the standard Nexgen CI workflow runs it only when either:

- the workflow is a push to `main`, or
- the workflow is a pull request targeting `main`.

The guard is a step inside `Application Quality`. `Critical Gate` depends on Application Quality and Migration Replay, and Production Deployment depends on Critical Gate. Therefore a release-governance failure blocks Production before Vercel Production build/deploy work begins.

The guard is deliberately **not** executed against ordinary `develop` pushes or PRs targeting `develop`, because controlled-parallel R1 work is expected to exist there before promotion.

## Controlled promotion

Changing `config/production-release.json` is not, by itself, authorization to promote a release.

A future R1 Production promotion must occur only after the repository source of truth says the preceding release gate is closed and the controlled promotion path is authorized. The promotion change must deliberately update the Production manifest, migration allow-list/path policy, release-status evidence and any required Production migration/runtime validation together.

After the guard has been activated on `main`, the R0 manifest remains locked until that controlled change is reviewed. A broad `develop` → `main` promotion containing R1 files must fail the Production release governance guard while R0 remains the declared Production release.

## Secret and infrastructure boundary

The manifest and guard contain no credentials and do not contact Vercel, Supabase or Telegram. They do not deploy, write environment variables, apply migrations, or mutate hosted data. They inspect only repository files in the checked-out commit.

This guard does not replace R0.3 environment isolation, credential cutover, runtime fingerprint verification or independent smoke testing. It protects the release boundary after activation while those operational gates remain separate.
