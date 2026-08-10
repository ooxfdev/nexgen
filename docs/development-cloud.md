# Nexgen Development Cloud Environment

Date connected: 2026-08-09

## Supabase

- Project: `Nexgen Development`
- Project ref: `pyhuahwdjinzeigrjkeo`
- Region: `ap-southeast-1` (Singapore)
- URL: `https://pyhuahwdjinzeigrjkeo.supabase.co`
- Status at creation: `ACTIVE_HEALTHY`

The publishable key is documented in `.env.development.example`. The service-role key is intentionally not committed or recorded in repository documentation.

## Applied migrations

1. `r0_foundation`
2. `r0_foundation_hardening`
3. `r0_advisor_hardening`

## Connected validation

- 12 public R0 tables have RLS enabled.
- Supabase Security Advisor: 0 findings after advisor hardening.
- Foreign-key index advisor findings were resolved.
- Remaining Performance Advisor findings are only unused-index INFO notices, expected on a newly created database before traffic.
- Seeded roles: 4.
- Seeded permissions: 14.
- Role-permission grants: 43.
- Feature flags: 6, all disabled with 0% rollout.

## Still required

- Configure `SUPABASE_SERVICE_ROLE_KEY` in the local/server secret store and Vercel environment variables.
- Configure Nexgen Telegram bot token, bot username, and community chat ID.
- Run real Telegram Web Login / Mini App / member-state E2E.
- Create isolated Staging and Production environments before R0 can be marked complete.
