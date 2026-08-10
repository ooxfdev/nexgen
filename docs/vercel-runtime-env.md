# Vercel Runtime Environment — Required Before Telegram E2E

Project: `nexgen-r0-preview`

The source repository never stores production secrets. Configure these variables in Vercel Project Settings → Environment Variables, then redeploy:

- `APP_ENV`
- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_COMMUNITY_CHAT_ID`
- `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`
- `NEXGEN_SESSION_SECRET`
- `NEXGEN_SESSION_MAX_AGE_SECONDS`
- `TELEGRAM_AUTH_MAX_AGE_SECONDS`
- `TELEGRAM_MEMBERSHIP_CACHE_SECONDS`
- `LOG_LEVEL`

Use the values from the local `.env.local`. Do not paste secrets into source files, `vercel.json`, GitHub, issues, or public logs.

For Preview, set `NEXT_PUBLIC_APP_URL` to the stable preview alias or intended staging URL. For Production, set it to the final public Nexgen origin.
