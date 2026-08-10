# Environment Setup

Nexgen uses three isolated environments:

- Development
- Staging
- Production

Each must use separate:

- Supabase project/database
- Supabase storage
- app URL
- secrets
- Telegram credentials where practical
- integration credentials

## Required environment variables

See `.env.example`.

## Minimum secret rules

- `SUPABASE_SERVICE_ROLE_KEY` is server-only.
- `TELEGRAM_BOT_TOKEN` is server-only.
- `NEXGEN_SESSION_SECRET` is server-only and must be high entropy.
- Never commit `.env.local`.
- Never copy Production keys into Development.

## Promotion flow

```text
feature branch
→ pull request
→ preview
→ automated checks
→ merge
→ staging
→ QA
→ production
```
