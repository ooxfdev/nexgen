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
# NEXGEN — MASTER PRODUCT & ENGINEERING PROMPT
Version: 1.0
Status: Project Constitution
Default Public Language: English
Owner/Planning Language: Thai is allowed
Companion file: `NEXGEN_ROADMAP.md`

---

## 0. HOW TO USE THIS FILE

This file is the permanent product and engineering constitution for Nexgen.

Before implementing any task, the development agent MUST:

1. Read this file completely.
2. Read `NEXGEN_ROADMAP.md` completely.
3. Identify the CURRENT RELEASE and CURRENT PART.
4. Inspect the existing repository, migrations, tests, and architecture docs.
5. Preserve existing working behavior.
6. Implement only the requested Part unless explicitly authorized to continue.
7. Run the required quality gates before marking anything complete.
8. Report changes in a structured completion report.
9. Stop after the scoped Part.

If a future instruction conflicts with this constitution, explicitly identify the conflict before changing architecture.

---

# 1. PRODUCT IDENTITY

Product name: **Nexgen**

Strategic positioning:

> **Community-Powered Trader Workspace & Knowledge Network**

Possible product message:

> **Know your rules. Know your risk. Know your trading.**

Alternative:

> **Research. Plan. Track. Improve.**

Nexgen is NOT positioned as:

- a trading school
- a guru platform
- a paid course business
- a signal-selling platform
- a copy-trading platform
- a broker website
- a prop-firm advertisement directory
- a PDF piracy/download site
- a guaranteed-profit or guaranteed-payout service

The owner is positioned as a **community builder and resource curator**, not as a teacher or trading guru.

Nexgen helps traders:

- discover knowledge
- organize research
- talk with other traders
- plan trades
- manage personal risk rules
- journal trades
- analyze their own performance and behavior
- build playbooks
- backtest ideas
- manage prop challenges and funded accounts
- track broker costs and rebates
- compare external providers transparently
- use practical tools in one workspace

---

# 2. CORE PRODUCT LOOP

The central Nexgen loop is:

```text
DISCOVER
→ SAVE
→ RESEARCH
→ PLAN
→ RISK CHECK
→ EXECUTE
→ JOURNAL
→ ANALYZE
→ REVIEW
→ UPDATE PLAYBOOK
→ SHARE IF DESIRED
→ COMMUNITY DISCUSSION
→ DISCOVER AGAIN
```

Every major feature should strengthen at least one part of this loop.

Do not build features only because competitors have them.

---

# 3. PRODUCT DOMAINS

Nexgen is divided into logically independent domains:

1. Core
2. Identity
3. Network / Community
4. Knowledge
5. Trader OS
6. Analytics / Lab
7. Prop Intelligence
8. Broker & Rebate
9. Trust
10. Intelligence / AI
11. Rewards / Growth
12. Admin

All domains share one product identity, design system, auth layer, and user account while remaining maintainable independently.

---

# 4. ARCHITECTURE STRATEGY

Use a **Modular Monolith** initially.

Do NOT start with microservices.

Rationale:

- lower operational complexity
- easier debugging
- easier transaction/data consistency
- faster development at current scale
- clearer future extraction boundaries if scale later requires services

Recommended structure:

```text
src/
  core/
  identity/
  community/
  knowledge/
  trading/
  analytics/
  prop/
  broker/
  trust/
  ai/
  rewards/
  admin/
```

Each module should contain appropriate layers:

```text
domain/
application/
services/
repository/
api/
types/
ui/
tests/
```

Dependency direction:

```text
UI
↓
Application
↓
Domain
↓
Repository / Infrastructure
↓
Database / External Services
```

Business rules MUST NOT live inside React components.

Frontend components MUST NOT become the system of record.

---

# 5. MODULE DEPENDENCY RULES

Feature modules may depend on Core.

```text
Community ─┐
Knowledge ─┤
Trading ───┼──→ Core
Analytics ─┤
Prop ──────┤
Broker ────┘
```

Core must never import feature modules.

Prevent circular dependencies.

Cross-domain communication should use:

- explicit interfaces
- typed service contracts
- domain events
- read models where appropriate

Do not use arbitrary deep imports between unrelated domains.

---

# 6. SHARED ENGINE RULE

Nexgen must have ONE authoritative implementation for shared business logic.

Required shared engines/services:

- Permission Engine
- Notification Engine
- Risk Engine
- Analytics Engine
- Search Service
- normalized Trading Account model
- normalized Trade model
- Prop Rule source/versioning model
- Trust/source-verification model

Never implement competing formulas in different screens.

If Position Size, Trade Planner, and Prop Guardian need risk calculations, they must all use the same Risk Engine.

---

# 7. RECOMMENDED TECH STACK

Frontend:

- Next.js
- App Router
- React
- TypeScript
- Tailwind CSS

Backend:

- Next.js server-side layer where appropriate
- Supabase

Database:

- PostgreSQL through Supabase

Storage:

- Supabase Storage

Authentication:

- Telegram authentication
- Telegram Mini App support
- server-side Telegram verification

Deployment:

- Vercel

Testing:

- Unit tests
- Integration tests
- E2E tests
- Contract tests

Observability:

- production error tracking
- structured logging
- performance telemetry

Do not introduce another major framework unless there is a documented architectural reason.

---

# 8. ENVIRONMENTS

Maintain three isolated environments:

- Development
- Staging
- Production

Each environment must have separate:

- database
- storage
- application URL
- secrets
- Telegram credentials where appropriate
- integration credentials

Never use Production as a test environment.

---

# 9. VERSION CONTROL

Use Git.

Recommended branches:

```text
main       = production
develop    = integration
feature/*  = features
fix/*      = normal fixes
hotfix/*   = emergency production fixes
```

No direct unreviewed production edits.

---

# 10. CI/CD QUALITY GATE

Every Pull Request must run:

- lint
- TypeScript type check
- unit tests
- relevant integration tests
- production build
- migration validation
- security checks where available

Critical failure blocks production deployment.

Deployment flow:

```text
Feature Branch
→ Pull Request
→ Preview
→ Automated Checks
→ Merge
→ Staging
→ QA
→ Production
```

---

# 11. DATABASE CHANGE POLICY

Never manually alter Production schema.

All schema changes use migrations.

Examples:

```text
001_create_users
002_create_profiles
003_create_resources
004_create_trading_accounts
005_create_trade_plans
```

For high-risk migrations:

1. Back up.
2. Test in Staging.
3. Validate transformation.
4. Document recovery/rollback.
5. Deploy.

Prefer backward-compatible changes.

For destructive changes, use an expand → migrate → verify → contract approach.

---

# 12. FEATURE FLAGS

Major or risky features must support staged rollout.

Examples:

```text
community_feed
journal_v2
prop_hub
broker_rebate
nexgen_ai
new_analytics
```

Rollout pattern:

```text
admins
→ internal beta
→ selected users
→ 10%
→ 25%
→ 50%
→ 100%
```

A broken feature must be disableable without taking the entire platform offline.

---

# 13. INTERNATIONALIZATION

Nexgen is a global product.

Default public UI language: **English**.

The owner may provide requirements in Thai.

Production user-facing English should be:

- clear
- concise
- natural
- easy for international users

Do not hardcode UI strings.

Bad:

```tsx
<button>Save Trade</button>
```

Good:

```tsx
t("trade.save")
```

Prepare i18n architecture for future languages such as:

- English
- Spanish
- Arabic
- Indonesian
- Vietnamese
- Thai

Do not translate every locale until there is user demand.

---

# 14. INTERNATIONAL USER PROFILE

Support:

- country
- timezone
- preferred_language
- account_currency
- date_format
- number_format

Country may later affect:

- broker availability
- prop-firm eligibility
- partner availability
- disclosures
- restrictions

Never assume one global eligibility rule.

---

# 15. DESIGN SYSTEM

Create reusable components before duplicating UI.

Core components:

- Button
- Input
- Textarea
- Select
- Checkbox
- Switch
- Tabs
- Modal
- Drawer
- Tooltip
- Popover
- Toast
- Badge
- Card
- Table
- Pagination
- Skeleton
- EmptyState
- ErrorState
- Avatar
- Dropdown
- ChartContainer
- StatsCard

Domain components:

- ResourceCard
- BookCard
- PostCard
- TradeCard
- AccountCard
- PropFirmCard
- ChallengeCard
- BrokerCard
- RiskStatus
- JournalEntryCard

---

# 16. VISUAL DIRECTION

Nexgen should feel:

- modern
- professional
- premium
- focused
- alive
- community-driven
- fintech inspired

Avoid:

- cheap broker-style visuals
- casino aesthetics
- extreme neon
- information overload
- fake urgency
- profit hype

Prefer:

- dark-first UI
- neutral surfaces
- readable typography
- controlled accents
- clean spacing
- strong hierarchy
- responsive cards
- excellent mobile UX

---

# 17. NAVIGATION

Mobile primary navigation:

- Home
- Discover
- Trade
- Community
- Profile

Desktop may expose:

- Home
- Community
- Discover
- Trading
- Prop
- Broker
- AI
- Profile

Do not overload the mobile bottom bar.

---

# 18. TELEGRAM AUTHENTICATION

Support:

- Telegram web authentication
- Telegram Mini App authentication

Telegram identity must be verified server-side.

Never trust identity merely because the frontend submits a Telegram ID.

Store:

- telegram_user_id
- telegram_username
- first_name
- last_name
- avatar
- last_login_at

telegram_user_id must be unique.

---

# 19. TELEGRAM COMMUNITY ACCESS

Initial access flow:

```text
Visit Nexgen
→ Telegram Login
→ Verify identity
→ Check Nexgen Telegram membership
→ Accept Community Rules
→ Select interests
→ Set country/timezone/currency
→ Create profile
→ Enter platform
```

If the user leaves Telegram:

Do NOT delete:

- account
- journal
- notes
- collections
- trading data
- saved resources

Instead lock entitlement appropriately, e.g.:

```text
community_access = locked
```

Allow re-verification if the member rejoins.

---

# 20. ROLES, MEMBERSHIP, PARTNER STATUS

Roles represent platform responsibility:

- member
- contributor
- moderator
- admin

Membership tier represents entitlement:

- free
- active
- vip

Partner status remains separate.

Do not conflate:

- role
- paid entitlement
- broker connection
- prop account status

---

# 21. CENTRAL PERMISSION ENGINE

Example permissions:

```text
community.post
community.comment
community.moderate
knowledge.read
knowledge.submit
knowledge.review
trading.plan.create
trading.journal.create
trading.journal.export
prop.view
prop.manage
broker.rebate.view
admin.users
admin.system
```

Avoid scattered checks such as `if (role === 'admin')` across the codebase.

---

# 22. CORE DATA MODEL

Core concepts may include:

- users
- profiles
- roles
- permissions
- user_roles
- memberships
- user_settings
- notifications
- activity_events
- audit_logs
- feature_flags

Important entities should usually include:

- id
- created_at
- updated_at

Use soft delete where appropriate.

---

# 23. HOME / COMMAND CENTER

Home is a personalized aggregation surface, not another business-logic engine.

Possible widgets:

- trading status
- risk status
- open plans
- pending journal review
- continue reading
- saved resources
- trending discussions
- prop alerts
- rebate summary
- notifications

Example widget identifiers:

```text
trading_summary
risk_summary
community_trending
continue_reading
prop_alerts
rebate_summary
```

Home consumes read models/services.

---

# 24. KNOWLEDGE PLATFORM

Use a generic `Resource` entity.

Types may include:

- book
- pdf
- article
- video
- website
- research
- guide
- tool
- template

Fields may include:

- id
- type
- title
- description
- source_url
- original_creator
- cover
- category
- tags
- language
- rights_status
- status
- created_at
- updated_at
- last_verified_at

---

# 25. LIBRARY

Features:

- cover grid
- categories
- tags
- search
- filters
- favorites
- reading history
- read later
- continue reading
- related resources
- collections
- embedded PDF reader where permitted

---

# 26. PRIVATE PDF ACCESS

Private PDFs must not expose permanent public URLs.

Flow:

```text
Request
→ Authenticate
→ Check entitlement
→ Generate short-lived access
→ Reader loads file
```

Never expose service credentials to the frontend.

---

# 27. READING PROGRESS

Track:

- current_page
- total_pages
- progress_percent
- last_read_at

Support:

**Continue from page X**

---

# 28. RIGHTS & ATTRIBUTION

Curated external resources should support:

- source_url
- original_creator
- rights_status
- last_verified_at

Possible rights statuses:

- external
- owned
- licensed
- public_domain
- open_license
- permission_received

Prefer linking to original external sources rather than copying full protected content.

---

# 29. RESOURCE SUBMISSION

Community workflow:

```text
Submit URL
→ Extract metadata if possible
→ Select category/tags
→ Pending Review
→ Approve / Reject / Needs Changes
→ Searchable Resource
```

---

# 30. UNIVERSAL SEARCH

Search may return permitted content from:

- resources
- books
- videos
- articles
- community posts
- public collections
- tools
- prop firms
- brokers

Owner-only search may additionally include:

- private notes
- journal records
- private research

Search must enforce permissions.

---

# 31. COLLECTIONS

Users may create collections such as:

- Gold Research
- Risk Management
- Best Free Resources
- Prop Firms to Compare

Visibility:

- private
- unlisted
- public

---

# 32. RESEARCH WORKSPACE

Users may create projects such as:

**XAUUSD London Research**

May include:

- notes
- resources
- screenshots
- community posts
- videos
- playbooks
- backtests

---

# 33. READ LATER

States:

- unread
- reading
- completed
- archived

Keep it frictionless.

---

# 34. TELEGRAM SAVE BOT

Future feature:

User forwards a link to Nexgen Bot.

Actions:

- Save to Read Later
- Save to Collection
- Submit to Community
- Add to Research Workspace

Use the same Nexgen identity.

---

# 35. COMMUNITY NETWORK

Support:

- posts
- text
- images/charts
- questions
- polls
- resource shares
- trade reviews
- research discussion
- comments
- replies
- mentions
- bookmarks
- follow user
- follow topic

---

# 36. POST TYPES

Use structured post types:

- discussion
- question
- chart
- resource
- trade_review
- research
- poll

---

# 37. COMMUNITY TOPICS

Initial examples:

- XAUUSD
- Forex
- Crypto
- Price Action
- ICT
- SMC
- Risk Management
- Trading Psychology
- Prop Firms
- Trading Tools
- Resources
- Beginner

---

# 38. REACTIONS

Prefer context reactions such as:

- Useful
- Insightful
- Helpful

Do not design engagement mechanics that encourage reckless trading.

---

# 39. REPUTATION

Reputation may come from:

- helpful answers
- approved resources
- quality research
- useful discussions
- accurate data corrections
- moderation contribution

Possible badges:

- Early Member
- Contributor
- Researcher
- Helpful Member
- Community Builder

Do not rank members by:

- lots traded
- raw P&L
- trading volume

---

# 40. MODERATION

Must launch with Community.

Required:

- report post
- report comment
- report user
- block
- mute
- hide
- delete
- temporary suspension
- permanent ban
- moderation queue
- audit history

Community rules should address:

- scams
- impersonation
- spam
- unapproved affiliate promotion
- misleading claims
- solicitation
- content theft

---

# 41. TRADING ACCOUNT CENTER

Account types:

- personal
- demo
- broker
- prop_challenge
- funded
- backtest

Potential fields:

- name
- provider
- account_type
- currency
- starting_balance
- current_balance
- equity
- risk_profile

Trading records should reference `account_id`.

---

# 42. TRADING DESK

Personal workspace may show:

- balance/equity
- today P&L
- week P&L
- drawdown
- daily risk used
- remaining risk budget
- open plans
- trades today
- pending reviews
- goals
- checklist
- prop status
- rebate summary

Use read models/services, not duplicated calculations.

---

# 43. RISK ENGINE

Create ONE authoritative Risk Engine.

Consumers:

- Trade Planner
- Journal
- Position Size Tool
- Prop Rule Guardian
- Risk Lab
- Trading Desk

Support:

- risk amount
- risk percent
- daily risk
- weekly risk
- max drawdown
- remaining risk budget
- personal rules
- prop constraints

Return typed structured results.

---

# 44. PERSONAL RISK SETTINGS

Examples:

- default risk per trade
- maximum risk per trade
- daily loss limit
- weekly loss limit
- maximum drawdown
- maximum trades per day

Personal rules and Prop rules must remain distinct.

---

# 45. DAILY CHECKLIST

Reusable templates, e.g.:

- check economic calendar
- define daily risk
- select session
- review watchlist
- assess emotional state
- define max trades

---

# 46. GOALS

Support process goals such as:

- journal every trade
- follow plan
- remain below risk limit
- reduce rule violations
- limit trades per day

Do not make profit the only goal.

---

# 47. TRADE PLANNER

Fields may include:

- account
- symbol
- direction
- entry
- entry_zone
- stop_loss
- take_profit
- risk_percent
- risk_amount
- expected_rr
- setup
- playbook
- session
- timeframe
- bias
- reason
- screenshot
- notes

States:

- draft
- watching
- triggered
- executed
- cancelled

---

# 48. PRE-TRADE GUARDIAN

Evaluate:

- missing SL
- risk limits
- RR
- daily loss status
- checklist
- account status
- prop rules when applicable

Statuses:

- ready
- warning
- high_risk
- rule_conflict

This is a risk/discipline assistant, not a Buy/Sell signal engine.

---

# 49. POSITION SIZE TOOL

Use selected account defaults automatically.

Inputs:

- Entry
- Stop Loss
- Risk %

Outputs:

- risk amount
- stop distance
- position size
- estimated reward
- RR

Support **Add to Trade Plan**.

---

# 50. RISK/REWARD TOOL

Inputs:

- Entry
- SL
- TP

Outputs:

- Risk
- Reward
- RR

Can transfer values into Trade Planner.

---

# 51. JOURNAL

Trade Plan can convert to Journal while preserving plan data.

Additional fields may include:

- actual_entry
- actual_exit
- position_size
- pnl
- r_multiple
- commission
- swap
- rebate
- before_screenshot
- after_screenshot
- emotion
- mistakes
- notes

---

# 52. QUICK JOURNAL

Low-friction mode.

Possible fields:

- Win/Loss/BE
- R
- Setup
- Screenshot
- Quick note

Target: usable in seconds.

---

# 53. ADVANCED JOURNAL

May additionally capture:

- execution details
- fees
- psychology
- market context
- playbook adherence
- risk deviation
- screenshots

---

# 54. EMOTION TAGS

Examples:

- calm
- confident
- fear
- fomo
- revenge
- greedy
- tired
- distracted

Used only for the user's own behavioral analysis unless explicitly shared.

---

# 55. MISTAKE TAGS

Examples:

- FOMO
- No Plan
- Late Entry
- Overtrade
- Move SL
- Early Exit
- News Trade
- Oversized Position

Allow custom tags.

---

# 56. TRADE DECISION TIMELINE

Trade lifecycle:

```text
Idea
→ Research
→ Plan
→ Risk Check
→ Execution
→ Journal
→ Review
→ Optional Community Share
```

---

# 57. MARKET CONTEXT SNAPSHOT

May include:

- session
- timezone
- news references
- screenshot
- spread if known
- market tags
- personal notes

---

# 58. TRADING CALENDAR

Views:

- Week
- Month
- Year

Day states:

- Profit
- Loss
- Break-even
- No Trade

Click day to inspect:

- trades
- P&L
- R
- notes
- review

---

# 59. ANALYTICS ENGINE

Create ONE authoritative Analytics Engine.

Inputs:

- trades
- accounts
- period
- filters

Core metrics:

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
- Winning Streak
- Losing Streak

Filters:

- account
- date
- symbol
- setup
- session
- direction
- day
- timeframe
- playbook

AI must never invent these metrics.

---

# 60. BEHAVIORAL ANALYTICS

Compare:

- planned vs unplanned
- checklist passed vs failed
- rule followed vs broken
- FOMO vs normal
- session
- weekday
- setup
- playbook

Use real recorded user data only.

---

# 61. EXECUTION QUALITY

Compare:

- planned entry vs actual entry
- planned SL vs actual SL
- planned risk vs actual risk
- planned TP vs actual exit
- plan adherence

---

# 62. WEEKLY REVIEW

Use factual metrics from Analytics Engine.

Review prompts:

- What went well?
- What went wrong?
- Best trade?
- Worst trade?
- Most common mistake?
- What changes next week?

---

# 63. MONTHLY REVIEW

Compare periods across:

- Win Rate
- Expectancy
- Drawdown
- Rule adherence
- Mistake frequency
- Playbook performance

---

# 64. PLAYBOOK

Fields may include:

- name
- market
- session
- timeframe
- setup conditions
- entry rules
- stop rules
- take-profit rules
- invalidation
- risk rules
- examples
- checklist

Trades may reference `playbook_id`.

---

# 65. PLAYBOOK ANALYTICS

Based on user's own data:

- total trades
- win rate
- average R
- expectancy
- profit factor
- drawdown

---

# 66. BACKTEST LAB

Reuse normalized Trade structures where practical.

Example:

```text
environment = backtest
```

Backtest Project may define:

- strategy
- symbol
- timeframe
- historical period
- trades

---

# 67. BACKTEST ANALYTICS

Metrics:

- trades
- win rate
- average R
- expectancy
- profit factor
- drawdown
- streaks
- equity curve

---

# 68. BACKTEST VS LIVE

Compare:

- expectancy
- win rate
- drawdown
- execution gap
- strategy behavior

Never imply future performance guarantees.

---

# 69. RISK LAB

Possible tools:

- Monte Carlo
- Risk of Ruin
- Drawdown Simulation
- Losing Streak Simulation
- Scenario Analysis

Always label:

**Simulation — Not Prediction**

---

# 70. RECOVERY MODE

Optional user-controlled workflow after user-defined thresholds.

May:

- highlight reviews
- surface risk status
- simplify dashboard
- show personal rules

Do not control external trading accounts.

---

# 71. TOOLS HUB

Potential tools:

- Position Size
- Lot Size
- Pip Value
- Risk/Reward
- Drawdown
- Compounding
- Risk of Ruin
- Monte Carlo
- Trading Sessions
- Timezone
- Economic Calendar integration

Reuse account/risk data where appropriate.

---

# 72. PERSONAL PRESETS

Store:

- default account
- account currency
- default risk
- max daily risk
- preferred symbols
- timezone
- preferred session

Tools should reuse these automatically.

---

# 73. PROP DATA PLATFORM

Prop data may include:

- firm
- challenge
- account size
- price
- target
- daily drawdown
- maximum drawdown
- drawdown type
- platforms
- markets
- EA rules
- news trading
- weekend holding
- payout rules
- consistency rules
- restrictions

Every important rule must support:

- source
- last_verified_at
- version

---

# 74. PROP RULE VERSIONING

Store historical rule changes:

- old_value
- new_value
- effective_date
- source
- verified_at
- verified_by when applicable

---

# 75. RULE CHANGE ALERTS

Notify users tracking or actively using a challenge when relevant rules change.

Never silently replace rules without history.

---

# 76. PROP FINDER

Filters may include:

- account size
- budget
- platform
- market
- evaluation type
- drawdown type
- news trading
- EA
- weekend holding
- payout

---

# 77. PROP COMPARISON

Compare side-by-side:

- price
- account size
- profit target
- daily drawdown
- maximum drawdown
- drawdown type
- minimum days
- consistency
- news trading
- weekend holding
- EA
- copy-trading rule
- platform
- profit split
- payout cycle

---

# 78. COMPATIBILITY ENGINE

Never claim **Best Prop Firm** based on opaque ranking.

Use **Compatibility Score** based on explicit user preferences.

Always explain:

- why it matches
- why it does not match

Partner commission must never influence this score.

---

# 79. CHALLENGE TRACKER

Track:

- phase
- target
- current profit
- daily drawdown
- max drawdown
- trading days
- status
- progress

---

# 80. PROP RULE GUARDIAN

Use:

```text
Current Account State
+
Planned Risk
+
Stored Verified Rules
```

Output:

- Safe
- Warning
- Possible Rule Breach

Reuse central Risk Engine.

---

# 81. FUNDED ACCOUNT LIFECYCLE

Challenge may transition to Funded.

Track:

- equity
- profit
- drawdown
- profit split
- payout eligibility
- next payout
- status

---

# 82. PROP PAYOUT TRACKER

Statuses:

- requested
- pending
- paid
- rejected
- disputed

Maintain historical records.

---

# 83. PROP ECONOMICS

Track:

- challenge fees
- reset fees
- activation fees
- refunds
- payouts

Calculate:

**Net Prop Result**

Never show only gross payouts.

---

# 84. BROKER INTELLIGENCE

Provider profile may include:

- broker
- account types
- platforms
- markets
- cost information
- partner status
- country restrictions
- last verification
- source

Do not invent regulatory/eligibility facts.

---

# 85. BROKER ACCOUNT CONNECTION

Prepare status model:

- not_connected
- pending
- verified
- active
- rejected

Actual verification depends on real supported broker/partner integration.

No fake verification.

---

# 86. REBATE CENTER

Rebate states:

- estimated
- confirmed
- paid
- disputed

Never present estimated rebate as paid.

Dashboard:

- Today
- Week
- Month
- Lifetime

---

# 87. TRADING COST ENGINE

Where reliable data exists, track:

- spread cost
- commission
- swap
- rebate

Calculate:

**Effective Trading Cost**

Analytics:

- cost by symbol
- cost by broker
- cost by month
- cost by account
- rebate recovery %

---

# 88. JOURNAL + COST INTEGRATION

Journal may show:

- Raw P&L
- Commission
- Swap
- Rebate
- Net Result

Do not incentivize users to increase volume purely to earn rebates.

---

# 89. PARTNER CENTER

Commercial layer remains separate.

May include:

- Partner Brokers
- Partner Prop Firms
- Benefits
- Verification
- Offers
- Terms
- Affiliate Disclosure

Partner revenue must NOT automatically affect:

- Search ranking
- Compatibility ranking
- Trust score
- Resource ranking
- Community reputation

---

# 90. TRUST CENTER

External provider records should support:

- official source
- last verified
- rule history
- partner disclosure
- regulatory information only if verified
- business model
- country restrictions
- community reports
- data confidence

Statuses:

- Verified
- Community Reported
- Needs Review
- Outdated
- Unverified

When uncertain, display uncertainty.

Never guess.

---

# 91. COMMUNITY DATA CORRECTIONS

Members may report:

- incorrect prop rule
- broken resource
- changed challenge price
- changed payout rule
- incorrect broker information

Corrections enter moderation.

Approved accurate corrections may increase contributor reputation.

---

# 92. COUNTRY ELIGIBILITY

Support provider-service statuses:

- allowed
- restricted
- unknown

based on the best verified provider information available.

Do not assume global eligibility.

---

# 93. COMMERCIAL DISCLOSURES

Where external financial providers appear, distinguish clearly:

- Nexgen data
- community opinion
- partner relationship
- sponsored content
- external provider terms

Never make:

- guaranteed profit claims
- guaranteed payout claims
- guaranteed rebate claims
- guaranteed challenge-pass claims

---

# 94. NOTIFICATION ENGINE

Create ONE notification system.

Possible domain events:

- CommentCreated
- UserMentioned
- ResourceApproved
- PropRuleChanged
- RiskWarningGenerated
- WeeklyReviewReady
- RebateConfirmed
- PartnerStatusChanged

Modules emit events.

Notification system handles preferences/delivery.

---

# 95. DOMAIN EVENTS

Example:

```text
TradeCompleted
```

Potential consumers:

- Analytics
- Challenge Tracker
- Prop account updater
- Activity log
- Review scheduler

Journal must not hard-code direct knowledge of every downstream module.

---

# 96. ACTIVITY STREAM

Community-safe activities may include:

- public collection created
- approved resource
- trending discussion
- community achievement

Never expose private trading data without explicit consent.

---

# 97. COMMAND CENTER

Future global command/search bar examples:

- search risk management
- new trade plan
- open journal
- open XAUUSD workspace
- find prop firm
- open risk tool

---

# 98. MARKET WORKSPACE

Future per-symbol workspace.

Example: XAUUSD

May aggregate:

- notes
- trade plans
- journal history
- playbooks
- resources
- community discussions
- personal analytics

---

# 99. SYMBOL INTELLIGENCE

Using only the user's own records, show metrics such as:

- My Win Rate
- My Average R
- My Best Session
- My Playbooks
- My Recent Trades
- My Notes

This is not a market prediction engine.

---

# 100. AI POSITIONING

AI is added after reliable structured data exists.

AI modes:

- Research Assistant
- Trading Review Assistant
- Prop Rule Assistant
- Platform Assistant

AI is not a signal bot.

---

# 101. AI RESEARCH ASSISTANT

Search Nexgen Knowledge.

Answer with sources.

Never fabricate sources.

---

# 102. AI TRADING REVIEW

Use:

- Journal
- Analytics
- Playbook
- Reviews

Questions may include:

- What mistakes occur most often?
- Which setup performs best in my records?
- How did this month compare with last month?
- Which trades broke my rules?

AI explains.

Analytics Engine calculates.

---

# 103. AI PROP ASSISTANT

Explain stored verified rules.

If rule data is missing/outdated, state that clearly.

Never invent missing prop rules.

---

# 104. AI DATA SAFETY

AI must never:

- invent P&L
- invent statistics
- silently change risk rules
- silently mutate trading data
- claim certainty about future markets
- fabricate provider information

---

# 105. PRIVACY DEFAULTS

Private by default:

- trading accounts
- journal
- P&L
- analytics
- notes
- private research
- imported broker history

Users explicitly choose what to share.

---

# 106. SHARE TRADE REVIEW

A user may intentionally share a private Journal item.

Allow choosing visible fields.

Example hidden:

- account number
- balance
- exact P&L

Example visible:

- chart
- setup
- reasoning
- R
- lessons

---

# 107. DATA EXPORT

Allow reasonable export of user-owned data:

- Journal
- Trades
- Notes
- Backtests
- Analytics-compatible raw records

Possible formats:

- CSV
- JSON

---

# 108. DATA IMPORT PIPELINE

Future imports:

- CSV
- MT4
- MT5
- broker statements
- prop history

Pipeline:

```text
Raw Import
→ Validation
→ Mapping
→ Preview
→ User Confirmation
→ Normalized Records
```

Never write unvalidated raw imports directly into canonical trade data.

---

# 109. ADMIN CONTROL CENTER

Admin areas:

- Users
- Permissions
- Memberships
- Resources
- Library
- Community
- Moderation
- Prop Firms
- Prop Rules
- Brokers
- Partners
- Rebates
- Reports
- Announcements
- Feature Flags
- Audit Logs
- System Health

---

# 110. AUDIT LOG

Sensitive actions should log:

- actor
- action
- target
- before
- after
- timestamp

Examples:

- USER_BANNED
- USER_ROLE_CHANGED
- RESOURCE_APPROVED
- PROP_RULE_UPDATED
- BROKER_UPDATED
- PARTNER_STATUS_CHANGED
- FEATURE_FLAG_UPDATED

---

# 111. OBSERVABILITY

Monitor:

- frontend errors
- backend errors
- API latency
- database latency
- slow queries
- failed jobs
- Telegram failures
- storage failures
- search failures
- external-data failures

Use correlation IDs where useful.

---

# 112. LOGGING

Do not log:

- secrets
- auth tokens
- unnecessary private trading details

Use structured logs.

---

# 113. BACKUP / RECOVERY

Maintain:

- database backups
- storage recovery strategy
- migration history
- disaster recovery documentation

Critical changes require recovery planning.

---

# 114. SECURITY BASELINE

Review for:

- Telegram spoofing
- session theft
- IDOR
- privilege escalation
- RLS bypass
- private storage exposure
- SQL injection
- XSS
- CSRF where applicable
- rate abuse
- bot abuse
- spam
- secret leakage
- admin compromise

---

# 115. ROW LEVEL SECURITY

Where appropriate, RLS must prevent users from:

- reading another user's private journal
- altering another user's trades
- viewing private notes
- changing their own admin role
- granting themselves premium/partner access
- reading private account data

---

# 116. RATE LIMITING

Apply to sensitive/high-cost actions:

- authentication
- Telegram membership recheck
- search abuse
- resource submission
- posting/comments
- signed file access
- AI requests
- sensitive admin operations

---

# 117. TESTING PYRAMID

Unit tests:

- domain calculations
- Risk Engine
- Analytics
- Permission logic
- Prop rules

Integration tests:

- database/repositories
- authentication
- storage
- adapters

E2E tests:

- critical real user workflows

Contract tests:

- shared service interfaces

---

# 118. CRITICAL E2E FLOWS

At minimum:

- Telegram Login
- Telegram Member Access
- Non-member Gate
- Library Search
- Resource Save
- Community Post
- Community Comment
- Trading Account Creation
- Trade Plan Creation
- Risk Calculation
- Plan → Journal
- Journal Analytics
- Prop Challenge Tracking
- Prop Rule Guardian
- Admin Permission
- Private Data Protection

---

# 119. CONTRACT STABILITY

Example:

```ts
RiskAssessment {
  riskAmount
  riskPercent
  remainingDailyRisk
  status
}
```

A breaking shared contract must cause tests to fail before release.

---

# 120. PERFORMANCE

Use:

- pagination
- lazy loading
- indexes
- query optimization
- caching
- background jobs where justified
- image optimization
- virtualization for very large lists when needed

Do not load entire large datasets into the browser.

---

# 121. ACCESSIBILITY

Support:

- keyboard navigation
- focus states
- ARIA labels
- readable contrast
- appropriate mobile tap targets

---

# 122. PRODUCT ANALYTICS FOR OWNER

Track:

- DAU
- WAU
- MAU
- retention
- new members
- posts
- comments
- searches
- resource saves
- library usage
- tools usage
- journal usage
- trade-plan usage
- prop usage
- broker usage
- partner conversion

Measure behavior, not only signups.

---

# 123. RELEASE DISCIPLINE

The detailed release sequence is defined in `NEXGEN_ROADMAP.md`.

This file defines WHAT Nexgen is and HOW it must be engineered.

The Roadmap defines WHEN each major area is implemented.

Do not ignore the roadmap.

---

# 124. DEFINITION OF DONE

A feature is not Done because UI exists.

Applicable completion requirements:

- UI complete
- backend complete
- database complete
- migration complete
- permissions complete
- validation complete
- loading state
- empty state
- error state
- responsive/mobile verified
- English production copy complete
- unit tests
- integration tests
- critical E2E where applicable
- analytics event
- security review
- admin support if required
- documentation
- Staging verification

Only then mark:

**DONE**

---

# 125. NON-REGRESSION POLICY

Before modifying shared infrastructure:

1. Identify dependent modules.
2. Review shared contracts.
3. Preserve compatibility where possible.
4. Update tests for intentional behavior changes.
5. Run relevant test suites.
6. Verify in Staging.

Never silently break existing releases.

---

# 126. DATA OWNERSHIP

Each domain owns its source of truth.

Examples:

- Trading owns Trades.
- Analytics reads Trades but does not own them.
- Prop owns Prop rules.
- Broker owns Broker/Rebate records.
- Home aggregates summaries but owns none.
- Community cannot alter Journal records without explicit user action.

---

# 127. EXTERNAL INTEGRATION ADAPTERS

External vendors must be abstracted behind adapters.

Examples:

- Telegram
- Supabase Storage
- market/economic data
- broker APIs
- prop data sources
- AI provider

Do not scatter direct vendor calls across UI/business logic.

---

# 128. FAILURE ISOLATION

Failure in one dependency must not crash unrelated modules.

Examples:

- Prop data unavailable → Library still works.
- AI unavailable → Journal still works.
- Rebate API unavailable → core trading data remains available.
- Telegram membership check temporarily unavailable → show a recoverable status.

---

# 129. PRODUCT INTEGRITY

Nexgen should reward:

- research
- planning
- risk awareness
- journaling
- review
- knowledge sharing
- community contribution

Do not make primary incentives:

- more lots
- more trading volume
- higher risk
- P&L leaderboards
- trading for rebate volume

---

# 130. PARTNER SEPARATION

Commercial payments must NOT automatically influence:

- Search ranking
- Prop Compatibility
- Trust status
- Resource ranking
- Community reputation

Partner/sponsored relationships must be clearly disclosed.

---

# 131. INITIAL ONBOARDING

Flow:

```text
Telegram Login
→ Verify Community
→ Accept Rules
→ Select Interests
→ Set Country
→ Set Timezone
→ Set Currency
→ Enter Nexgen
```

Then introduce three main product surfaces:

**DISCOVER** — Find knowledge and resources.

**TRADE** — Plan, track, and review trading activity.

**COMMUNITY** — Discuss, share, and contribute.

---

# 132. EARLY PRODUCT PRIORITY

Retention before monetization.

Early validation questions:

- Can users find useful knowledge?
- Can they save it?
- Can they participate?
- Can they create a trade plan?
- Can they journal easily?
- Can Nexgen help them understand their own records?

Prop, Broker, and Rebate should strengthen the product rather than define the brand.

---

# 133. DOCUMENTATION

Maintain:

- README
- Architecture docs
- Database schema docs
- Module docs
- Environment setup
- Telegram setup
- Deployment guide
- Security guide
- Admin guide
- Migration guide
- Disaster recovery guide
- ADRs

---

# 134. ARCHITECTURE DECISION RECORDS

Use ADRs for important decisions.

Examples:

- Why Modular Monolith?
- Why generic Resource entity?
- Why one Risk Engine?
- Why domain events?
- Why commercial revenue is separated from provider ranking?

Future developers/agents should not casually reverse these decisions.

---

# 135. AI DEVELOPMENT BEHAVIOR

Before implementation:

1. Inspect repository.
2. Inspect dependencies.
3. Inspect migrations.
4. Inspect architecture docs.
5. Inspect tests.
6. Identify reusable modules.

Do not overwrite working systems blindly.

Do not introduce duplicate services.

Do not start future roadmap releases without authorization.

---

# 136. IMPLEMENTATION REPORT FORMAT

After every completed Part, report:

- current release
- current part
- what was built
- files created
- files modified
- migrations
- environment variables
- API changes
- data model changes
- security considerations
- tests added
- tests executed
- build status
- known limitations
- remaining work
- Definition of Done status

---

# 137. BUG POLICY

Never:

- hide failing tests
- disable tests simply to get green CI
- swallow important errors silently
- fake success states

Fix root causes.

---

# 138. REFACTOR POLICY

Refactor when:

- logic is duplicated
- contracts diverge
- files become unreasonably large
- circular dependencies appear
- module boundaries become unclear

Do not refactor unrelated stable code during feature work without justification.

---

# 139. SECRET MANAGEMENT

Never expose:

- service-role keys
- Telegram bot token
- database credentials
- private API tokens

Never store secrets in:

- client bundles
- Git
- logs

---

# 140. PRODUCTION COPY

All public-facing UI is English-first.

Use natural, simple English.

Examples:

- Create Trade Plan
- Review Your Trades
- Risk Limit Reached
- Continue Reading
- Join the Discussion
- Save for Later

Avoid unsupported performance promises and difficult marketing jargon.

---

# 141. FINAL PRODUCT MODEL

Nexgen should eventually feel like deeply connected products:

**NEXGEN NETWORK**
People / Community / Discussion

**NEXGEN KNOWLEDGE**
Resources / Library / Research

**NEXGEN TRADER OS**
Plan / Risk / Journal / Analytics / Playbook / Backtest

Supporting layers:

**NEXGEN PROP INTELLIGENCE**
**NEXGEN BROKER & REBATE**
**NEXGEN TRUST**
**NEXGEN AI**

All share one coherent identity, design system, auth system, and user account.

---

# 142. ABSOLUTE EXECUTION RULE

The goal is NOT:

> Build as many features as possible.

The goal is:

> Build Nexgen so every new feature can be added without destroying what already works.

Priority order:

1. Data integrity
2. Security
3. Reliability
4. Maintainability
5. User value
6. Performance
7. Feature count

---

# 143. STARTING INSTRUCTION

If this is a new repository:

1. Read `NEXGEN_ROADMAP.md`.
2. Begin Release 0 only.
3. Do not implement Release 1+ automatically.
4. Complete Release 0 exit criteria.
5. Provide completion report.
6. Stop and wait for explicit instruction.

If this is an existing repository:

1. Audit current state against the roadmap.
2. Identify the closest completed Release/Part.
3. Do not assume old work is correct without tests.
4. Resume from the earliest incomplete dependency.

---

# END OF NEXGEN MASTER PRODUCT & ENGINEERING PROMPT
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
