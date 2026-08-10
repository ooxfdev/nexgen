# Telegram Setup — R0.5

## Required configuration

1. Create a dedicated Nexgen bot with `@BotFather`.
2. Link the Nexgen web domain to the bot for Telegram Web Login.
3. Add the bot to the Nexgen community channel/group/supergroup and promote it to administrator. Telegram only guarantees `getChatMember` for other users when the bot is an administrator.
4. Configure:
   - `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`
   - `TELEGRAM_BOT_TOKEN` (server-only)
   - `TELEGRAM_COMMUNITY_CHAT_ID` (server-only)
5. Keep Development, Staging, and Production credentials isolated.

## Web Login

The Telegram Login Widget redirects signed identity fields to `/api/auth/telegram`.

The server validates:

- the Telegram HMAC signature
- `auth_date` freshness
- Telegram user ID shape
- non-empty first name

Only validated data can enter the identity bootstrap service.

## Mini App

The Mini App sends the raw `Telegram.WebApp.initData` string to `/api/auth/telegram/mini-app`.

The server validates:

- `hash`
- sorted data-check-string
- Telegram Mini App HMAC key derivation (`WebAppData`)
- `auth_date` freshness
- the parsed user object

Never trust `Telegram.WebApp.initDataUnsafe` by itself.

## Community membership

The server calls Telegram Bot API `getChatMember` and maps:

- `creator` / `administrator` / `member` → `active`
- `restricted` with `is_member=true` → `active`
- `restricted` with `is_member=false` → `locked`
- `left` / `kicked` → `locked`
- network/API/unknown response → `unknown`

An `unknown` response is fail-closed for protected Nexgen pages and routes users to a recoverable verification state. It does not delete user data.

Successful authoritative membership responses may be cached briefly per runtime instance using `TELEGRAM_MEMBERSHIP_CACHE_SECONDS`. Explicit recheck bypasses the cache.

## Account bootstrap

`bootstrap_telegram_identity(...)` is a service-role-only Postgres RPC. It atomically:

1. upserts the Telegram user
2. records membership access state
3. creates profile defaults
4. creates user settings defaults
5. grants the baseline `member` role
6. records an identity login activity event

A failure rolls back the whole transaction instead of leaving a partially initialized account.

## Required E2E before R0.5 COMPLETE

- Member login → `/`
- Non-member login → `/access/locked`
- Join Telegram → recheck → `/`
- Leave Telegram → stale/forced recheck → `/access/locked`
- Telegram API failure → `/access/unavailable`, user data retained
- Mini App initData → same access decision as Web Login


## Private local configuration

For local Development, secrets are loaded from `.env.local`, which is gitignored and must never be committed.

Run the live connectivity probe from an environment with outbound network access:

```bash
npm run verify:external
```

The probe validates the bot token/username pair, resolves the configured channel/group, confirms the bot is an administrator, and verifies Supabase service-role REST access without printing any secret value.


## Current Web Login (OIDC)

Nexgen web login uses Telegram OpenID Connect Authorization Code Flow with PKCE.
In BotFather, open Bot Settings > Web Login (or Login Widget), register the stable web origin and callback URL, then configure `TELEGRAM_OIDC_CLIENT_ID` and `TELEGRAM_OIDC_CLIENT_SECRET` as server-side secrets.

Allowed URLs for Preview:
- `https://nexgen-r0-preview-ooxfdev-2627-oxfdev.vercel.app`
- `https://nexgen-r0-preview-ooxfdev-2627-oxfdev.vercel.app/api/auth/telegram/oidc/callback`

The legacy HMAC web-login route remains available for backward compatibility, while the public login page uses OIDC.
