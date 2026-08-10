import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadFeatureFlagEngine() {
  const source = fs.readFileSync(
    new URL("../src/core/feature-flags/engine.ts", import.meta.url),
    "utf8"
  );
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;

  const cjsModule = { exports: {} };
  const localRequire = (specifier) => {
    if (specifier === "@/core/permissions/engine") {
      return {
        hasPermission(permissions, permission) {
          return permissions.includes(permission);
        }
      };
    }
    throw new Error(`Unexpected runtime dependency in feature flag engine: ${specifier}`);
  };

  new Function("module", "exports", "require", transpiled)(
    cjsModule,
    cjsModule.exports,
    localRequire
  );

  return cjsModule.exports;
}

const { evaluateFeatureFlag } = loadFeatureFlagEngine();

const baseFlag = {
  key: "community_feed",
  enabled: true,
  rolloutPercent: 0,
  adminOnly: false,
  allowUserIds: []
};

test("admin-only flag can be enabled for admins while disabled for members", () => {
  const flag = {
    ...baseFlag,
    adminOnly: true,
    rolloutPercent: 100
  };

  assert.equal(
    evaluateFeatureFlag(flag, {
      userId: "admin-user",
      permissions: ["admin.system"]
    }),
    true
  );

  assert.equal(
    evaluateFeatureFlag(flag, {
      userId: "member-user",
      permissions: ["knowledge.read"]
    }),
    false
  );
});

test("allow-list supports internal beta before percentage rollout", () => {
  const flag = {
    ...baseFlag,
    allowUserIds: ["beta-user"]
  };

  assert.equal(
    evaluateFeatureFlag(flag, { userId: "beta-user", permissions: [] }),
    true
  );
  assert.equal(
    evaluateFeatureFlag(flag, { userId: "other-user", permissions: [] }),
    false
  );
});

test("percentage rollout honors zero and full rollout boundaries", () => {
  assert.equal(
    evaluateFeatureFlag(
      { ...baseFlag, rolloutPercent: 0 },
      { userId: "member-user", permissions: [] }
    ),
    false
  );
  assert.equal(
    evaluateFeatureFlag(
      { ...baseFlag, rolloutPercent: 100 },
      { userId: "member-user", permissions: [] }
    ),
    true
  );
});

test("disabled flag overrides allow-list and rollout", () => {
  const flag = {
    ...baseFlag,
    enabled: false,
    rolloutPercent: 100,
    allowUserIds: ["beta-user"]
  };

  assert.equal(
    evaluateFeatureFlag(flag, { userId: "beta-user", permissions: ["admin.system"] }),
    false
  );
});

test("server adapter loads feature_flags with service-role client and evaluates centrally", () => {
  const adapter = fs.readFileSync(
    new URL("../src/infrastructure/supabase/feature-flags.ts", import.meta.url),
    "utf8"
  );

  assert.match(adapter, /createAdminSupabaseClient/);
  assert.match(adapter, /\.from\("feature_flags"\)/);
  assert.match(adapter, /rollout_percent/);
  assert.match(adapter, /admin_only/);
  assert.match(adapter, /allow_user_ids/);
  assert.match(adapter, /evaluateFeatureFlag\(flag, context\)/);
});

test("typed definitions stay aligned with seeded R0 feature flags", () => {
  const definitions = fs.readFileSync(
    new URL("../src/core/feature-flags/definitions.ts", import.meta.url),
    "utf8"
  );
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608090001_r0_foundation.sql", import.meta.url),
    "utf8"
  );

  for (const key of [
    "community_feed",
    "journal_v2",
    "prop_hub",
    "broker_rebate",
    "nexgen_ai",
    "new_analytics"
  ]) {
    assert.match(definitions, new RegExp(`"${key}"`));
    assert.match(migration, new RegExp(`'${key}'`));
  }
});
