# Nexgen

**Community-Powered Trader Workspace & Knowledge Network**

Nexgen is an English-first, dark-first trader workspace and knowledge/community platform. The product is intentionally developed release-by-release so the foundation remains secure, testable, and maintainable.

## Current status

- Current Release: **R0 — Foundation**
- Current implementation: Foundation scaffold prepared
- Source of Truth:
  - `NEXGEN_MASTER_PROMPT.md`
  - `NEXGEN_ROADMAP.md`
  - `NEXGEN_START_HERE.md`
- Detailed status: `docs/release-status.md`

## Stack

- Next.js App Router
- React + TypeScript
- Tailwind CSS
- Supabase/PostgreSQL
- Telegram web login + Mini App verification architecture
- Vercel deployment target

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Create a Development Supabase project.
3. Apply `supabase/migrations/202608090001_r0_foundation.sql`.
4. Create/configure the Telegram bot and community chat.
5. Fill environment variables.
6. Install dependencies:
   ```bash
   npm install
   ```
7. Commit the generated `package-lock.json` after the first successful install.
8. Run:
   ```bash
   npm run dev
   ```

## Quality gates

```bash
npm run verify:foundation
npm test
npm run lint
npm run typecheck
npm run build
```

`npm run verify:foundation` and the dependency-free tests can run without Next/Supabase packages. Full lint/typecheck/build require installed dependencies.

## Security boundaries

- Telegram identity is verified on the server.
- Telegram Mini App `initData` is verified on the server.
- Session cookies are signed, HttpOnly, SameSite=Lax, and Secure in production.
- Service-role keys never belong in client code.
- Private database records are protected by RLS.
- Role/tier changes are not user-writable.

## Validation

See `docs/validation-report.md` for the exact pass/blocked status. Do not treat the bootstrap as R0 COMPLETE until external environment and E2E gates pass.

## Design system

R0.8 shared UI contracts are documented in `docs/design-system.md`. Run `npm run check:design` to prevent app routes from bypassing shared controls.

## CI/CD (R0.9)

The repository includes a gated GitHub Actions pipeline in `.github/workflows/ci.yml`.

Critical checks cover application quality, tests, production build, and fresh Supabase migration replay. Vercel automatic Git deployments are disabled; Preview/Staging/Production deployments are performed by the gated workflow. See `docs/ci-cd.md`.

GitHub repository `ooxfdev/nexgen` is connected. R0.9 remains incomplete until the hosted workflows are activated with the required GitHub/Vercel secrets, a lockfile is committed, and real PR/develop/main runs prove that the Critical Gate blocks deployment on failure.
