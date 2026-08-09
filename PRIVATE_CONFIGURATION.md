# Private Development Configuration

This packaged Development workspace contains `.env.local` with real Nexgen credentials supplied by the project owner.

- Never commit `.env.local` to Git.
- Never upload this archive to a public repository or public file host.
- `.env.local` is already covered by `.gitignore`.
- Use `npm run verify:external` from a network-enabled development/runtime environment to verify Telegram and Supabase connectivity without printing secret values.
- Before Production, provision Production-specific credentials instead of reusing Development secrets.
