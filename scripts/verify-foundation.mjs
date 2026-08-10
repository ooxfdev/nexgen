import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const required = [
  "NEXGEN_START_HERE.md",
  "NEXGEN_MASTER_PROMPT.md",
  "NEXGEN_ROADMAP.md",
  "docs/repository-assessment.md",
  "docs/architecture/overview.md",
  "docs/architecture/dependencies.md",
  "docs/adr/0001-modular-monolith.md",
  "docs/adr/0002-shared-engine-ownership.md",
  "docs/environment-setup.md",
  "docs/security-baseline.md",
  "docs/backup-recovery.md",
  ".env.example",
  ".github/workflows/ci.yml",
  "supabase/migrations/202608090001_r0_foundation.sql",
  "supabase/migrations/202608090002_r0_foundation_hardening.sql",
  "supabase/migrations/202608090003_r0_advisor_hardening.sql",
  ".env.development.example",
  "docs/development-cloud.md",
  "docs/permission-engine.md",
  "src/core/permissions/engine.ts",
  "src/core/feature-flags/engine.ts",
  "src/core/security/rate-limit.ts",
  "src/identity/services/telegram-verification.ts",
  "src/app/api/health/route.ts",
  "src/app/page.tsx"
];

const missing = required.filter((relative) => !fs.existsSync(path.join(root, relative)));
if (missing.length) {
  console.error("Missing foundation files:", missing);
  process.exit(1);
}

const envExample = fs.readFileSync(path.join(root, ".env.example"), "utf8");
for (const requiredEnv of [
  "NEXGEN_SESSION_SECRET",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_COMMUNITY_CHAT_ID"
]) {
  if (!envExample.includes(requiredEnv)) {
    console.error(`Missing env documentation: ${requiredEnv}`);
    process.exit(1);
  }
}

const migration = fs.readFileSync(
  path.join(root, "supabase/migrations/202608090001_r0_foundation.sql"),
  "utf8"
);

for (const table of [
  "users",
  "profiles",
  "roles",
  "permissions",
  "role_permissions",
  "user_roles",
  "memberships",
  "user_settings",
  "feature_flags",
  "notifications",
  "audit_logs",
  "activity_events"
]) {
  if (!migration.includes(`create table public.${table}`)) {
    console.error(`Missing R0 table: ${table}`);
    process.exit(1);
  }
  if (!migration.includes(`alter table public.${table} enable row level security`)) {
    console.error(`RLS not enabled for: ${table}`);
    process.exit(1);
  }
}

const appSource = fs.readFileSync(path.join(root, "src/app/page.tsx"), "utf8");
if (!appSource.includes('t("')) {
  console.error("Home UI is not consuming localization keys");
  process.exit(1);
}

console.log("R0 foundation structural verification: PASS");
