# NEXGEN — MASTER ROADMAP
Version: 1.0
Companion file: `NEXGEN_MASTER_PROMPT.md`

---

# 0. ROADMAP PURPOSE

This file defines the order in which Nexgen must be implemented.

At any time there should be exactly one:

- Current Release
- Current Part
- Current Definition of Done target

The development agent must not treat Nexgen as one giant implementation task.

A future release must not begin until the previous release reaches its exit criteria, unless the owner explicitly authorizes controlled parallel work.

---

# 1. ROADMAP OVERVIEW

```text
R0  FOUNDATION
 ↓
R1  KNOWLEDGE
 ↓
R2  COMMUNITY
 ↓
R3  TRADER OS CORE
 ↓
R4  TRADER INTELLIGENCE
 ↓
R5  PROP INTELLIGENCE
 ↓
R6  BROKER & REBATE
 ↓
R7  TRUST & PARTNER
 ↓
R8  NEXGEN AI
 ↓
R9  GROWTH / SCALE
```

Why this order:

- Foundation prevents architecture collapse.
- Knowledge provides immediate utility.
- Community adds life and user-generated value.
- Trader OS creates daily practical usage.
- Trader Intelligence turns records into insight.
- Prop and Broker modules then become utilities instead of making Nexgen look like an affiliate site.
- Trust is strengthened before commercial scaling.
- AI comes only after structured data is reliable.
- Growth mechanics are added only after retention is proven.

---

# RELEASE 0 — FOUNDATION

## Goal

Build a stable technical foundation so future releases do not require major architectural rewrites.

## Release Health Target

At the end of R0, Nexgen must be able to:

- authenticate users
- verify Telegram membership
- enforce permissions
- run in Development/Staging/Production
- deploy through CI/CD
- evolve database schema through migrations
- use English-first i18n
- support feature flags
- detect errors
- recover from common failures

---

## R0.1 — Repository Audit

Tasks:

- inspect repository structure
- inspect existing functionality
- inspect package dependencies
- inspect current auth
- inspect current database schema
- inspect migrations
- inspect tests
- inspect storage
- inspect deployment configuration
- identify duplicated logic
- identify dead code
- identify architectural risks

Deliverable:

`docs/repository-assessment.md`

Must answer:

- What already works?
- What is incomplete?
- What is unsafe?
- What can be reused?
- What must be migrated?

Do not delete working code merely to match a preferred structure.

---

## R0.2 — Architecture Foundation

Implement/document:

- Modular Monolith boundaries
- Core module
- Identity module
- domain dependency rules
- service/repository pattern
- external adapter pattern
- domain-event strategy
- shared typed contracts

Deliverables:

- architecture diagram
- dependency diagram
- ADR: Modular Monolith
- ADR: Shared Engine ownership

Tests/validation:

- no circular domain imports
- build succeeds

---

## R0.3 — Environment Isolation

Create:

- Development
- Staging
- Production

Separate:

- database
- storage
- app URLs
- secrets
- Telegram credentials where appropriate

Deliverables:

- `.env.example`
- environment setup docs

Exit condition:

Staging can be deployed and tested without touching Production.

---

## R0.4 — Database Foundation

Create core schema concepts:

- users
- profiles
- roles
- permissions
- user_roles
- memberships
- user_settings
- feature_flags
- notifications
- audit_logs
- activity_events

Requirements:

- versioned migrations
- indexes
- foreign keys
- RLS strategy
- timestamps
- soft delete policy where appropriate

Exit condition:

A fresh environment can recreate the database entirely from migrations.

---

## R0.5 — Telegram Identity

Implement:

- Telegram login
- server-side validation
- Telegram Mini App validation architecture
- unique Telegram mapping
- Telegram group membership verification service
- membership cache/recheck strategy
- locked-access state
- recoverable external API failures

Critical E2E:

- Member login → access
- Non-member login → locked gate
- Join Telegram → recheck → access
- Leave Telegram → entitlement updated without deleting user data

---

## R0.6 — Permission Engine

Implement centralized permissions.

Required tests:

- member cannot access admin
- moderator receives only scoped moderation permissions
- member cannot change own protected role/tier
- unauthorized API access denied server-side

Exit condition:

No major access control depends on scattered hardcoded role checks.

---

## R0.7 — Internationalization Foundation

Implement:

- English default locale
- localization-key architecture
- user country
- timezone
- currency
- preferred language
- date/number-format strategy

Exit condition:

End-user UI can be built without hardcoded public strings.

Owner/developer workflow may remain Thai.

---

## R0.8 — Design System

Build:

- app shell
- mobile navigation
- desktop navigation
- button/input primitives
- form validation UI
- modal/drawer
- cards
- table
- badge
- tabs
- skeleton
- empty state
- error state
- toast

Exit condition:

Future modules use shared UI primitives instead of inventing separate styling systems.

---

## R0.9 — CI/CD

Required automated checks:

- lint
- typecheck
- unit tests
- integration tests where available
- production build
- migration validation

Deployment flow:

```text
Feature Branch
→ Pull Request
→ Preview
→ Checks
→ Merge
→ Staging
→ QA
→ Production
```

Exit condition:

Failed critical checks block Production.

---

## R0.10 — Feature Flags

Implement:

- feature flag definitions
- server-side evaluation
- admin/internal beta support
- controlled percentage/user rollout architecture

Test:

A feature can be enabled for admins while disabled for members.

---

## R0.11 — Observability

Implement:

- error monitoring
- structured logging
- request correlation where useful
- health-check surface
- slow-request visibility

Exit condition:

A failed important request can be investigated without exposing secrets.

---

## R0.12 — Security Baseline

Review and test:

- Telegram spoofing
- sessions
- IDOR
- RLS
- secret handling
- storage access
- rate limiting
- admin boundaries
- XSS/CSRF where relevant

Exit condition:

No unresolved P0 security issue.

---

## R0.13 — Backup / Recovery

Document:

- DB backup strategy
- storage recovery strategy
- migration recovery
- disaster recovery steps

Test at least one restore/recreate workflow in non-production.

---

## RELEASE 0 EXIT CRITERIA

Must pass:

- lint
- typecheck
- unit tests
- relevant integration tests
- auth/member E2E
- production build
- staging deployment
- migration-from-empty validation
- architecture docs
- environment docs
- security baseline
- backup/recovery docs

Only then mark:

**R0 = COMPLETE**

Mandatory stabilization before R1.

---

# RELEASE 1 — KNOWLEDGE

## Goal

Replace scattered Drive links with a curated, searchable, visual knowledge system.

---

## R1.1 — Resource Model

Create generic Resource entity.

Types:

- book
- pdf
- article
- video
- website
- research
- guide
- tool
- template

Fields must support:

- source
- creator
- rights
- category/tags
- language
- status
- last verification

Tests:

- type validation
- visibility
- permissions

---

## R1.2 — Library UI

Build:

- visual resource grid
- covers/thumbnails
- categories
- tags
- filter/sort
- resource details
- responsive mobile UX

Required UI states:

- loading
- empty
- error
- no-results

---

## R1.3 — Private PDF Reader

Implement:

- private storage
- entitlement check
- short-lived access
- embedded reader
- previous/next page
- current page
- total pages
- zoom/fit where supported
- mobile-friendly controls

Security test:

Unauthorized direct PDF request must fail.

---

## R1.4 — Reading Progress

Track:

- current page
- total pages
- progress %
- last read time

Support Continue Reading.

---

## R1.5 — Read Later

Statuses:

- unread
- reading
- completed
- archived

---

## R1.6 — Favorites

User-scoped saved resource state.

RLS/privacy test required.

---

## R1.7 — Collections

Visibility:

- private
- unlisted
- public

Allow resources to be grouped into collections.

---

## R1.8 — Resource Submission

Workflow:

```text
Submit
→ Pending Review
→ Approve / Reject / Needs Changes
→ Published
```

Admin/moderator UI required.

---

## R1.9 — Universal Search V1

Search:

- books
- PDFs
- videos
- articles
- websites
- tools

Requirements:

- pagination
- filters
- permission-safe results
- no private-data leakage

---

## R1.10 — Rights / Attribution

Every external resource must support:

- source URL
- original creator when known
- rights status
- last checked time

Admin publication flow must surface missing rights metadata.

---

## R1.11 — Knowledge Analytics

Track:

- searches
- resource opens
- saves
- completion
- popular categories
- broken-link reports

---

## RELEASE 1 EXIT CRITERIA

Real member can:

- login
- search
- open resource
- read PDF if entitled
- save
- continue reading
- create collection
- submit resource

Admin can:

- review submission
- manage resource metadata
- manage categories

No unresolved P0/P1 access-control issue.

Stabilize before R2.

---

# RELEASE 2 — COMMUNITY

## Goal

Make Nexgen feel alive, participatory, and useful even when the owner is not posting.

---

## R2.1 — Member Profiles

Public fields:

- avatar
- display name
- bio
- interests
- public badges
- public posts
- public collections

Private by default:

- journal
- P&L
- account balances
- trading analytics

---

## R2.2 — Topics

Seed topics:

- XAUUSD
- Forex
- Crypto
- ICT
- SMC
- Price Action
- Risk Management
- Trading Psychology
- Prop Firms
- Trading Tools
- Resources
- Beginner

Members can follow topics.

---

## R2.3 — Feed

Build:

- followed-topic feed
- relevant/latest tabs if justified
- community activity
- resource/community crossover

Keep algorithm explainable/simple initially.

---

## R2.4 — Structured Posts

Types:

- discussion
- question
- chart
- resource
- research
- trade_review
- poll

Support text and media appropriate to the type.

---

## R2.5 — Comments / Replies

Implement:

- comments
- replies
- mentions
- notification events
- moderation states

---

## R2.6 — Reactions

Use:

- Useful
- Insightful
- Helpful

Avoid trading-volume/P&L-based engagement rewards.

---

## R2.7 — Follow System

Follow:

- users
- topics
- public collections

---

## R2.8 — Reputation

Sources:

- approved resources
- helpful answers
- accurate corrections
- quality posts
- moderation contribution

Do not reward trading volume.

---

## R2.9 — Moderation

Ship simultaneously with Community.

Required:

- report post
- report comment
- report user
- block
- mute
- hide/delete
- temporary suspension
- ban
- moderation queue
- audit log

---

## R2.10 — Notifications V1

Events:

- reply
- mention
- follow
- resource approval
- moderation outcome

Allow user preferences.

---

## R2.11 — Community Analytics

Measure:

- active posters
- commenters
- response rate
- report rate
- retained contributors

Do not optimize only for raw post volume.

---

## RELEASE 2 EXIT CRITERIA

Members can safely:

- post
- comment
- follow
- react
- report
- discover conversations

Moderators can resolve reports.

No private trading-data leakage.

Stabilize before R3.

---

# RELEASE 3 — TRADER OS CORE

## Goal

Create practical daily trading workflow: account → plan → risk check → journal → calendar.

This is a high-risk/high-value release. Testing requirements are stricter.

---

## R3.1 — Trading Account Center

Account types:

- personal
- demo
- broker
- prop_challenge
- funded

Fields:

- provider/name
- currency
- starting balance
- current balance/equity if managed manually/imported
- risk profile

All trading data references `account_id`.

---

## R3.2 — Personal Presets

Store:

- default account
- default risk
- max risk
- daily risk limit
- timezone
- session
- preferred symbols

Tools reuse values automatically.

---

## R3.3 — Risk Engine

Create ONE authoritative engine.

Calculate/assess:

- risk amount
- risk percent
- daily risk usage
- weekly risk usage
- remaining risk budget
- drawdown status

Unit tests must cover edge cases and precision.

---

## R3.4 — Personal Risk Rules

User-configurable:

- default risk/trade
- max risk/trade
- daily limit
- weekly limit
- maximum drawdown
- max trades/day

---

## R3.5 — Trading Desk

Read-model dashboard:

- account summary
- risk status
- open plans
- trades today
- pending review
- checklist/goals

Do not reimplement formulas in the Dashboard.

---

## R3.6 — Daily Checklist

Create/edit templates.

Track completion.

---

## R3.7 — Trading Goals

Support process/discipline goals.

Examples:

- journal every trade
- max 3 trades/day
- follow plan
- risk ≤ 1%

---

## R3.8 — Trade Planner

Lifecycle:

```text
Draft
→ Watching
→ Triggered
→ Executed / Cancelled
```

Fields include:

- symbol
- direction
- entry/zone
- SL
- TP
- risk
- RR
- setup/playbook
- session
- timeframe
- screenshot
- reason
- notes

---

## R3.9 — Pre-Trade Guardian

Uses Risk Engine.

Checks:

- SL present
- risk limit
- daily risk
- RR
- checklist
- account rules

Statuses:

- Ready
- Warning
- High Risk
- Rule Conflict

Does not predict market direction.

---

## R3.10 — Position Size Tool

Inputs:

- entry
- stop loss
- risk %

Uses selected account.

Can populate Trade Plan.

---

## R3.11 — Risk/Reward Tool

Inputs:

- entry
- SL
- TP

Can populate Trade Plan.

---

## R3.12 — Quick Journal

Low-friction fields:

- result
- R
- setup
- screenshot
- note

---

## R3.13 — Advanced Journal

Additional:

- actual entry/exit
- position size
- P&L
- R
- commission/swap
- emotion
- mistake tags
- before/after screenshots
- context

---

## R3.14 — Plan → Journal Conversion

Convert executed plan without retyping plan fields.

Preserve history.

---

## R3.15 — Trade Decision Timeline

Link:

- research
- plan
- risk assessment
- execution
- journal
- review

---

## R3.16 — Trading Calendar

Views:

- week
- month
- year

Day drill-down:

- trades
- P&L
- R
- notes
- review

---

## R3.17 — Privacy

Default private:

- accounts
- journal
- P&L
- notes

Sharing requires explicit user action.

---

## RELEASE 3 EXIT CRITERIA

Critical E2E:

```text
Create Account
→ Configure Risk
→ Create Plan
→ Run Risk Check
→ Execute
→ Convert to Journal
→ View Calendar
```

Must pass:

- Risk Engine unit tests
- permission/privacy tests
- mobile journal usability
- staging workflow
- no P0/P1 financial-calculation bug

Mandatory stabilization before R4.

---

# RELEASE 4 — TRADER INTELLIGENCE

## Goal

Turn recorded trading behavior into useful, reproducible self-analysis.

---

## R4.1 — Analytics Engine

ONE authoritative engine.

Metrics:

- Net P&L
- Total R
- Win Rate
- Profit Factor
- Expectancy
- Average Win
- Average Loss
- Average R
- Max Drawdown
- Current Drawdown
- Winning/Losing Streaks

Numbers must be reproducible from source data.

---

## R4.2 — Analytics Dashboard

Filters:

- account
- date
- symbol
- setup
- playbook
- session
- timeframe
- direction

---

## R4.3 — Behavioral Analytics

Compare:

- planned vs unplanned
- checklist passed vs failed
- rule followed vs broken
- emotion/mistake tags
- session/day

---

## R4.4 — Execution Quality

Compare:

- planned vs actual entry
- planned vs actual SL
- planned vs actual risk
- planned TP vs actual exit
- adherence

---

## R4.5 — Weekly Review

Show calculated metrics plus review prompts.

---

## R4.6 — Monthly Review

Compare periods.

---

## R4.7 — Playbook

Create reusable strategy/rule documents.

---

## R4.8 — Playbook Analytics

Analyze trades linked to each Playbook.

---

## R4.9 — Backtest Projects

Reuse normalized trade concepts.

Backtest data must be clearly separated from live/demo data.

---

## R4.10 — Backtest Analytics

Metrics/equity curve.

---

## R4.11 — Backtest vs Live

Compare:

- expectancy
- win rate
- drawdown
- execution gap

---

## R4.12 — Risk Lab

Implement selected tools:

- Monte Carlo
- Risk of Ruin
- Drawdown Simulation
- Losing Streak Simulation

Every simulation labeled:

**Simulation — Not Prediction**

---

## R4.13 — Recovery Mode

Optional and user-controlled.

Surface:

- risk status
- pending reviews
- personal rules

Do not control external trading execution.

---

## RELEASE 4 EXIT CRITERIA

- analytics reproduce from source records
- backtest does not contaminate live stats
- filters validated
- no AI-generated statistical values
- Risk Lab clearly separates simulation from prediction
- performance acceptable on realistic datasets

Stabilize before R5.

---

# RELEASE 5 — PROP INTELLIGENCE

## Goal

Help users discover, compare, understand, track, and protect prop challenges without turning Nexgen into a paid ranking directory.

---

## R5.1 — Firm Database

Store:

- firm identity
- source
- last verified
- status
- restrictions

---

## R5.2 — Challenge Database

Store challenge-specific:

- price
- account size
- targets
- drawdown rules
- platform
- markets
- EA/news/weekend rules
- payout
- consistency

---

## R5.3 — Prop Rule Versioning

Every important rule has history.

Store:

- old/new values
- effective date
- source
- verification

---

## R5.4 — Prop Finder

Filters:

- account size
- budget
- platform
- market
- evaluation type
- drawdown
- EA
- news
- weekend
- payout

---

## R5.5 — Prop Comparison

Side-by-side comparison.

Never hide meaningful rule differences.

---

## R5.6 — Compatibility Engine

Use explicit user preferences.

Display:

- Compatibility score
- Reasons matched
- Reasons not matched

Commercial revenue cannot influence score.

---

## R5.7 — Watchlist

Track firms/challenges.

---

## R5.8 — Rule Change Alerts

Prioritize alerts for users with active related accounts.

---

## R5.9 — Challenge Tracker

Track:

- phase
- target
- current progress
- daily drawdown
- max drawdown
- trading days
- status

---

## R5.10 — Prop Rule Guardian

Connect verified challenge rules to central Risk Engine.

Statuses:

- Safe
- Warning
- Possible Rule Breach

---

## R5.11 — Funded Account Lifecycle

Challenge → Funded transition.

---

## R5.12 — Payout Tracker

Statuses:

- requested
- pending
- paid
- rejected
- disputed

---

## R5.13 — Prop Economics

Track:

- challenge fees
- reset fees
- activation fees
- refunds
- payouts

Calculate Net Prop Result.

---

## RELEASE 5 EXIT CRITERIA

- every displayed important rule has source/verification metadata
- rule history works
- Compatibility is explainable
- partner revenue cannot alter Compatibility
- Prop Guardian uses Risk Engine
- challenge/funded data remains private unless shared

Stabilize before R6.

---

# RELEASE 6 — BROKER & REBATE

## Goal

Turn rebate into transparent trading-cost management rather than a volume incentive.

---

## R6.1 — Broker Database

Provider data:

- source
- last verified
- platform/account information
- country restrictions
- partner disclosure

---

## R6.2 — Broker Account Status

States:

- not_connected
- pending
- verified
- active
- rejected

---

## R6.3 — Partner Verification

Only integrate real supported verification workflows.

Never simulate verification.

---

## R6.4 — Rebate Ledger

Statuses:

- estimated
- confirmed
- paid
- disputed

Preserve provenance.

---

## R6.5 — Rebate Dashboard

Show:

- today
- week
- month
- lifetime

Estimated and paid must be visually distinct.

---

## R6.6 — Trading Cost Engine

Where data is reliable:

- spread cost
- commission
- swap
- rebate
- effective trading cost

---

## R6.7 — Journal Cost Integration

Journal reflects costs/rebate while preserving raw trading result.

---

## R6.8 — Cost Analytics

Compare:

- broker
- account
- symbol
- month

---

## R6.9 — Rebate Support Workflow

If needed:

- report issue
- pending investigation
- resolved/disputed

---

## RELEASE 6 EXIT CRITERIA

- estimated never appears as paid
- cost data has source/provenance
- Journal functions if rebate provider is down
- no volume leaderboard/reward mechanics
- no P0/P1 accounting inconsistency

Stabilize before R7.

---

# RELEASE 7 — TRUST & PARTNER

## Goal

Make external provider data and commercial relationships transparent.

---

## R7.1 — Trust Center

Show:

- source
- last verified
- rule history
- partner relationship
- data confidence
- restrictions
- verified regulatory/business facts where available

Statuses:

- Verified
- Community Reported
- Needs Review
- Outdated
- Unverified

---

## R7.2 — Country Eligibility

Statuses:

- Allowed
- Restricted
- Unknown

Never convert Unknown into Allowed without evidence.

---

## R7.3 — Community Corrections

Users can report outdated/incorrect external data.

Moderation verifies corrections.

---

## R7.4 — Partner Center

Commercial area separate from organic discovery.

---

## R7.5 — Affiliate Disclosure

Clearly disclose partner relationships.

---

## R7.6 — Sponsored Labels

Sponsored content cannot masquerade as organic ranking.

---

## R7.7 — Data Review Workflow

Periodic review system for Prop/Broker external data.

---

## RELEASE 7 EXIT CRITERIA

- partner relationships visible
- organic ranking remains independent
- unverified facts are labeled
- country restrictions displayed when known
- correction/audit workflow works

Stabilize before R8.

---

# RELEASE 8 — NEXGEN AI

## Goal

Add AI only after reliable structured data and permission boundaries exist.

---

## R8.1 — AI Gateway

Create one provider abstraction.

Include:

- auth
- rate limiting
- usage tracking
- error isolation
- privacy-safe logging

---

## R8.2 — Knowledge Research Assistant

Search Nexgen resources.

Requirements:

- grounded sources
- no fabricated sources
- permission-safe private content

---

## R8.3 — Trading Review Assistant

Uses:

- Journal
- Analytics
- Playbook
- Reviews

Rule:

AI explains.
Analytics Engine calculates.

---

## R8.4 — Prop Rule Assistant

Uses stored verified rule data.

If missing/outdated, state uncertainty.

---

## R8.5 — Platform Assistant

Helps user navigate tools/features.

---

## R8.6 — AI Mutation Boundaries

AI cannot silently:

- alter trades
- alter risk rules
- delete records
- publish community content
- change membership
- change partner status

---

## RELEASE 8 EXIT CRITERIA

- AI outage does not break core platform
- factual Knowledge/Prop answers are grounded where applicable
- no invented analytics
- permission boundaries tested
- cost/rate controls operational

Stabilize before R9.

---

# RELEASE 9 — GROWTH / SCALE

## Goal

Add growth mechanics only when core retention shows that users value Nexgen.

All R9 features are optional and data-driven.

---

## R9.1 — Points

Reward:

- resource contribution
- useful community answers
- accurate corrections
- constructive participation

Do not reward trading volume.

---

## R9.2 — Badges

Examples:

- Early Member
- Contributor
- Researcher
- Helpful Member
- Community Builder

---

## R9.3 — Challenges

Examples:

- 7-day journaling
- weekly review habit
- resource contribution

Avoid raw P&L competitions.

---

## R9.4 — Referral

Requirements:

- anti-self-referral
- anti-abuse
- rate controls
- transparent reward rules

---

## R9.5 — Community Events

Support community discussions/events without positioning owner as a required trading teacher.

---

## R9.6 — Telegram Bot Automation

Possible:

- save resource
- deep links
- notifications
- moderation helpers

---

## R9.7 — PWA / Mobile Improvements

Improve:

- installability
- mobile performance
- offline-safe states where useful

---

## R9.8 — Additional Languages

Prioritize based on real member geography/usage.

---

# MANDATORY STABILIZATION AFTER EVERY RELEASE

Do not immediately begin the next major release.

Review:

- frontend/backend errors
- crash rate
- performance
- DB load
- slow queries
- API latency
- mobile usability
- user feedback
- support issues
- security alerts
- real feature usage

Then perform:

- bug fixes
- refactoring where justified
- dead-code cleanup
- query/index optimization
- test improvements
- documentation updates

Only after stabilization may the next release begin.

---

# RELEASE HEALTH STATES

Every release must have one status:

- PLANNED
- IN_PROGRESS
- BETA
- STABILIZING
- COMPLETE
- BLOCKED

Never mark COMPLETE before all Exit Criteria pass.

---

# PART IMPLEMENTATION WORKFLOW

For every Part:

## Step 1 — Assessment

Report:

- existing related implementation
- dependencies
- affected modules
- likely regression risks
- migration needs

## Step 2 — Design

Define:

- data model
- contracts
- permission rules
- API/service boundaries
- UI states
- failure behavior
- analytics events

## Step 3 — Implementation

Build only the scoped Part.

Do not add unrelated features.

## Step 4 — Testing

Run relevant:

- unit
- integration
- E2E
- contract tests
- typecheck
- lint
- production build

## Step 5 — Staging

Verify the real workflow in Staging.

## Step 6 — Completion Report

Report:

- release/part
- built functionality
- files created/changed
- migrations
- environment variables
- API changes
- tests
- build result
- security considerations
- known issues
- Definition of Done result

## Step 7 — Stop

Do not automatically begin the next Part unless explicitly instructed.

---

# GLOBAL DEFINITION OF DONE

A Part is complete only when applicable items pass:

- UI complete
- backend complete
- database/migrations complete
- permissions complete
- validation complete
- loading state
- empty state
- error state
- mobile/responsive verified
- English production copy complete
- unit tests
- integration tests
- critical E2E
- analytics events
- security review
- admin support if required
- documentation
- Staging verification
- no unresolved P0 regression

---

# PRIORITY LEVELS

**P0**

- security breach
- data loss
- auth outage
- privacy leak
- core platform outage

**P1**

- major feature unusable
- incorrect Risk/Analytics/financial calculation
- severe permission issue
- important data corruption

**P2**

- significant issue with workaround

**P3**

- minor UX/polish issue

Rules:

- Never proceed with unresolved P0.
- Unresolved P1 requires explicit owner acceptance.

---

# CHANGE SAFETY RULE

When changing shared code:

1. identify all consumers
2. preserve old contract where practical
3. provide migration path
4. update contract tests
5. use feature flag for risky changes
6. verify Staging
7. monitor Production after release

---

# DATABASE SAFETY RULE

Prefer:

```text
Add new schema
→ Deploy compatible code
→ Backfill
→ Verify
→ Switch reads/writes
→ Remove legacy structure later
```

Avoid destructive one-step schema changes.

---

# EXTERNAL PROVIDER FAILURE RULE

If Prop/Broker/Rebate data provider fails:

- do not invent replacement values
- show last verified/stale status when possible
- isolate failure
- keep unrelated modules functional

---

# PRODUCT SUCCESS METRICS BY RELEASE

## R1 Knowledge

Measure:

- successful searches
- resource opens
- saves
- reading continuation
- collection creation

## R2 Community

Measure:

- active contributors
- comments/replies
- useful-response rate
- moderation health
- retained contributors

## R3 Trader OS

Measure:

- plans created
- risk checks
- journal completion
- repeat Journal usage
- mobile completion rate

## R4 Intelligence

Measure:

- Analytics return usage
- weekly/monthly reviews
- Playbook usage
- Backtest engagement

## R5 Prop

Measure:

- meaningful comparisons
- watchlist use
- active challenge tracking
- rule-alert engagement

## R6 Broker/Rebate

Measure:

- verified-account usage
- cost/rebate data completeness
- repeat Cost Center usage

## R8 AI

Measure:

- grounded-answer usefulness
- repeat use
- hallucination/error rate
- user corrections

Do not optimize solely for page views.

---

# DEPENDENCY SUMMARY

```text
R0 Foundation
  └─ required by every release

R1 Knowledge
  ├─ enables Knowledge AI later
  └─ feeds Community resources

R2 Community
  ├─ requires R0
  └─ can reference R1 resources

R3 Trader OS
  ├─ requires R0
  └─ later feeds Analytics/Prop/Broker/AI

R4 Trader Intelligence
  └─ requires stable R3 trade data

R5 Prop Intelligence
  ├─ requires R0
  └─ Rule Guardian depends on R3 Risk Engine

R6 Broker & Rebate
  ├─ requires R0
  └─ Journal integration depends on R3 Trade model

R7 Trust & Partner
  ├─ strengthens R5/R6
  └─ requires external-provider models

R8 AI
  ├─ Knowledge AI requires R1
  ├─ Trading AI requires R3/R4
  └─ Prop AI requires R5/R7

R9 Growth
  └─ only after core usage is proven
```

---

# WHAT NOT TO DO

Do NOT:

- build all releases at once
- create a second Risk Engine
- create a second Trade schema for Prop
- allow Home dashboards to become a second source of truth
- start AI before structured data is stable
- let affiliate revenue alter organic ranking
- publish unverified provider facts as verified
- make journals public by default
- run risky Production migrations without staging
- disable tests just to ship
- proceed to next release because UI "looks finished"

---

# FINAL ROADMAP PRINCIPLE

Build Nexgen in this order:

```text
Stable Foundation
→ Useful Knowledge
→ Living Community
→ Daily Trader Workspace
→ Personal Intelligence
→ Prop Utility
→ Broker/Rebate Utility
→ Trust
→ AI
→ Growth
```

This order is deliberate.

The objective is not speed at any cost.

The objective is a platform that can keep growing without collapsing under its own features.

---

# END OF NEXGEN MASTER ROADMAP
