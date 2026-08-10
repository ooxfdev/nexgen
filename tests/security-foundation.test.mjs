import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync(
  new URL("../supabase/migrations/202608090001_r0_foundation.sql", import.meta.url),
  "utf8"
);
const hardeningMigration = fs.readFileSync(
  new URL("../supabase/migrations/202608090002_r0_foundation_hardening.sql", import.meta.url),
  "utf8"
);
const advisorHardeningMigration = fs.readFileSync(
  new URL("../supabase/migrations/202608090003_r0_advisor_hardening.sql", import.meta.url),
  "utf8"
);
const verifier = fs.readFileSync(
  new URL("../src/identity/services/telegram-verification.ts", import.meta.url),
  "utf8"
);
const session = fs.readFileSync(
  new URL("../src/identity/services/session.ts", import.meta.url),
  "utf8"
);

test("all R0 core tables enable RLS", () => {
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
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security;`));
  }
});

test("telegram verification uses timing-safe comparison", () => {
  assert.match(verifier, /timingSafeEqual/);
  assert.match(verifier, /TELEGRAM_AUTH_EXPIRED/);
});

test("sessions are HMAC signed and expiry checked", () => {
  assert.match(session, /createHmac\("sha256"/);
  assert.match(session, /parsed\.exp/);
});

test("admin API enforces centralized permission", () => {
  const route = fs.readFileSync(
    new URL("../src/app/api/admin/ping/route.ts", import.meta.url),
    "utf8"
  );
  const authorization = fs.readFileSync(
    new URL("../src/identity/services/authorization.ts", import.meta.url),
    "utf8"
  );
  assert.match(route, /requireRequestPermission/);
  assert.match(route, /"admin\.system"/);
  assert.match(authorization, /hasPermission/);
  assert.match(authorization, /"forbidden", 403/);
});

test("active sensitive routes have baseline rate limiting", () => {
  const oidcStart = fs.readFileSync(
    new URL("../src/app/api/auth/telegram/oidc/start/route.ts", import.meta.url),
    "utf8"
  );
  const miniApp = fs.readFileSync(
    new URL("../src/app/api/auth/telegram/mini-app/route.ts", import.meta.url),
    "utf8"
  );
  const recheck = fs.readFileSync(
    new URL("../src/app/api/membership/recheck/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(oidcStart, /rateLimit/);
  assert.match(miniApp, /rateLimit/);
  assert.match(recheck, /rateLimit/);
});

test("legacy Telegram browser callback is a non-authenticating OIDC bridge", () => {
  const legacy = fs.readFileSync(
    new URL("../src/app/api/auth/telegram/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(legacy, /\/api\/auth\/telegram\/oidc\/start/);
  assert.doesNotMatch(legacy, /authenticateTelegramIdentity/);
  assert.doesNotMatch(legacy, /SESSION_COOKIE/);
});

test("feature flags are server-only after hardening", () => {
  assert.match(hardeningMigration, /drop policy if exists "feature_flags_read"/);
  assert.match(hardeningMigration, /revoke all on table public\.feature_flags from anon, authenticated/);
});

test("database owns updated_at maintenance", () => {
  assert.match(hardeningMigration, /create or replace function public\.set_updated_at/);
  for (const table of ["users", "profiles", "memberships", "user_settings", "feature_flags"]) {
    assert.match(hardeningMigration, new RegExp(`create trigger ${table}_set_updated_at`));
  }
});

test("R0 does not introduce a second Supabase auth/session path", () => {
  const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");
  assert.doesNotMatch(pkg, /@supabase\/ssr/);
  assert.equal(fs.existsSync(new URL("../src/infrastructure/supabase/client.ts", import.meta.url)), false);
  assert.equal(fs.existsSync(new URL("../src/infrastructure/supabase/server.ts", import.meta.url)), false);
});

test("advisor hardening uses explicit deny policies and FK indexes", () => {
  for (const table of [
    "users",
    "profiles",
    "user_roles",
    "memberships",
    "user_settings",
    "feature_flags",
    "notifications",
    "audit_logs",
    "activity_events"
  ]) {
    assert.match(advisorHardeningMigration, new RegExp(`create policy "${table}_deny_all"`));
  }
  for (const indexName of [
    "audit_logs_actor_user_id_idx",
    "role_permissions_permission_id_idx",
    "user_roles_granted_by_idx",
    "user_roles_role_id_idx"
  ]) {
    assert.match(advisorHardeningMigration, new RegExp(`create index ${indexName}`));
  }
});

test("Telegram identity bootstrap is atomic and service-role only", () => {
  const identityMigration = fs.readFileSync(
    new URL("../supabase/migrations/202608090004_r0_telegram_identity_atomic.sql", import.meta.url),
    "utf8"
  );
  const repository = fs.readFileSync(
    new URL("../src/identity/repository/user-repository.ts", import.meta.url),
    "utf8"
  );
  assert.match(identityMigration, /create or replace function public\.bootstrap_telegram_identity/);
  assert.match(identityMigration, /security definer/);
  assert.match(identityMigration, /grant execute[\s\S]*to service_role/);
  assert.match(identityMigration, /revoke all[\s\S]*from public, anon, authenticated/);
  assert.match(repository, /\.rpc\("bootstrap_telegram_identity"/);
});

test("membership access has explicit locked and recoverable unknown gates", () => {
  const authService = fs.readFileSync(
    new URL("../src/identity/services/authenticate-telegram.ts", import.meta.url),
    "utf8"
  );
  const accessService = fs.readFileSync(
    new URL("../src/identity/services/access.ts", import.meta.url),
    "utf8"
  );
  const home = fs.readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
  assert.match(authService, /locked.*\/access\/locked/s);
  assert.match(authService, /\/access\/unavailable/);
  assert.match(accessService, /checkTelegramMembership/);
  assert.match(home, /requireActivePageAccess/);
});

test("restricted Telegram members respect is_member", () => {
  const membership = fs.readFileSync(
    new URL("../src/identity/services/membership.ts", import.meta.url),
    "utf8"
  );
  assert.match(membership, /member\.status === "restricted"/);
  assert.match(membership, /member\.is_member === true \? "active" : "locked"/);
});

test("membership-protected home page is request-time dynamic", () => {
  const source = fs.readFileSync(
    new URL("../src/app/page.tsx", import.meta.url),
    "utf8"
  );
  assert.match(source, /export const dynamic = ["']force-dynamic["']/);
});
