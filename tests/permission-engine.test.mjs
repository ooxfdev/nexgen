import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const migration = fs.readFileSync(
  new URL("../supabase/migrations/202608090001_r0_foundation.sql", import.meta.url),
  "utf8"
);
const hardening = [
  fs.readFileSync(
    new URL("../supabase/migrations/202608090002_r0_foundation_hardening.sql", import.meta.url),
    "utf8"
  ),
  fs.readFileSync(
    new URL("../supabase/migrations/202608090003_r0_advisor_hardening.sql", import.meta.url),
    "utf8"
  )
].join("\n");
const engine = fs.readFileSync(
  new URL("../src/core/permissions/engine.ts", import.meta.url),
  "utf8"
);
const authorization = fs.readFileSync(
  new URL("../src/identity/services/authorization.ts", import.meta.url),
  "utf8"
);
const adminRoute = fs.readFileSync(
  new URL("../src/app/api/admin/ping/route.ts", import.meta.url),
  "utf8"
);
const featureFlags = fs.readFileSync(
  new URL("../src/core/feature-flags/engine.ts", import.meta.url),
  "utf8"
);

function grantExists(role, permission) {
  return migration.includes(`('${role}','${permission}')`);
}

function walk(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) result.push(full);
  }
  return result;
}

test("member is not granted admin permissions", () => {
  assert.equal(grantExists("member", "admin.users"), false);
  assert.equal(grantExists("member", "admin.system"), false);
});

test("moderator receives scoped moderation without admin privileges", () => {
  assert.equal(grantExists("moderator", "community.moderate"), true);
  assert.equal(grantExists("moderator", "knowledge.review"), true);
  assert.equal(grantExists("moderator", "admin.users"), false);
  assert.equal(grantExists("moderator", "admin.system"), false);
  assert.equal(grantExists("moderator", "prop.manage"), false);
});

test("admin receives admin.system", () => {
  assert.equal(grantExists("admin", "admin.system"), true);
});

test("Permission Engine does not duplicate role-to-permission grants", () => {
  assert.equal(engine.includes("rolePermissions"), false);
  assert.match(engine, /grantedPermissions\.includes\(permission\)/);
});

test("protected role and tier tables are not writable by browser roles", () => {
  assert.match(hardening, /revoke all on table public\.user_roles from anon, authenticated/);
  assert.match(hardening, /revoke all on table public\.memberships from anon, authenticated/);
  assert.match(hardening, /user_roles_deny_all/);
  assert.match(hardening, /memberships_deny_all/);
});

test("admin API delegates authorization to centralized request guard", () => {
  assert.match(adminRoute, /requireRequestPermission\(request, "admin\.system"\)/);
  assert.doesNotMatch(adminRoute, /getUserRoleKeys|roles\.includes|role\s*===/);
  assert.match(authorization, /getUserPermissionKeys\(session\.userId\)/);
  assert.match(authorization, /hasPermission\(permissions, permission\)/);
});

test("central guard distinguishes unauthenticated and forbidden requests", () => {
  assert.match(authorization, /new AuthorizationError\("unauthorized", 401\)/);
  assert.match(authorization, /new AuthorizationError\("forbidden", 403, permission\)/);
  assert.match(adminRoute, /status: error\.status/);
});

test("admin-only feature flags use permission engine, not hardcoded admin role", () => {
  assert.match(featureFlags, /hasPermission\(context\.permissions, "admin\.system"\)/);
  assert.doesNotMatch(featureFlags, /roles\.includes\("admin"\)/);
});

test("no source file performs hardcoded access checks on privileged role names", () => {
  const sourceRoot = path.join(fileURLToPath(root), "src");
  const privilegedRoleCheck = /(?:roles?\.includes\(["'](?:admin|moderator)["']\)|roles?\s*===?\s*["'](?:admin|moderator)["']|["'](?:admin|moderator)["']\s*===?\s*roles?)/;

  for (const file of walk(sourceRoot)) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, privilegedRoleCheck, `Hardcoded privileged role check in ${file}`);
  }
});
