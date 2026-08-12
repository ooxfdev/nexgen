import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import {
  getSupabaseProjectRef,
  normalizeOrigin,
  verifyEnvironmentIsolation
} from "../scripts/check-environment-isolation.mjs";

const validCliEnv = {
  NEXGEN_STAGING_APP_URL: "https://staging.nexgen.example",
  NEXGEN_PRODUCTION_APP_URL: "https://nexgen.example",
  NEXGEN_STAGING_SUPABASE_URL: "https://nexgen-staging.supabase.co",
  NEXGEN_PRODUCTION_SUPABASE_URL: "https://nexgen-production.supabase.co"
};

test("normalizes application origins without paths or trailing slashes", () => {
  assert.equal(
    normalizeOrigin("APP_URL", "https://staging.example.com/path/"),
    "https://staging.example.com"
  );
});

test("extracts a Supabase project ref from a project URL", () => {
  assert.equal(
    getSupabaseProjectRef("SUPABASE_URL", "https://staging-ref.supabase.co/"),
    "staging-ref"
  );
});

test("accepts distinct Staging and Production application/data environments", () => {
  const result = verifyEnvironmentIsolation({
    stagingAppUrl: validCliEnv.NEXGEN_STAGING_APP_URL,
    productionAppUrl: validCliEnv.NEXGEN_PRODUCTION_APP_URL,
    stagingSupabaseUrl: validCliEnv.NEXGEN_STAGING_SUPABASE_URL,
    productionSupabaseUrl: validCliEnv.NEXGEN_PRODUCTION_SUPABASE_URL
  });

  assert.equal(result.stagingSupabaseRef, "nexgen-staging");
  assert.equal(result.productionSupabaseRef, "nexgen-production");
});

test("rejects a shared Supabase project between Staging and Production", () => {
  assert.throws(
    () =>
      verifyEnvironmentIsolation({
        stagingAppUrl: "https://staging.nexgen.example",
        productionAppUrl: "https://nexgen.example",
        stagingSupabaseUrl: "https://shared-project.supabase.co",
        productionSupabaseUrl: "https://shared-project.supabase.co"
      }),
    /must use different Supabase projects/
  );
});

test("rejects a shared application origin between Staging and Production", () => {
  assert.throws(
    () =>
      verifyEnvironmentIsolation({
        stagingAppUrl: "https://nexgen.example/staging",
        productionAppUrl: "https://nexgen.example/production",
        stagingSupabaseUrl: "https://nexgen-staging.supabase.co",
        productionSupabaseUrl: "https://nexgen-production.supabase.co"
      }),
    /application origins must be different/
  );
});

test("rejects non-Supabase data URLs", () => {
  assert.throws(
    () => getSupabaseProjectRef("SUPABASE_URL", "https://database.example.com"),
    /must be a Supabase project URL/
  );
});

test("CLI exits zero and reports only public environment identifiers when isolated", () => {
  const result = spawnSync(process.execPath, ["scripts/check-environment-isolation.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, ...validCliEnv },
    encoding: "utf8"
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Environment isolation verification: PASS/);
  assert.match(result.stdout, /nexgen-staging/);
  assert.match(result.stdout, /nexgen-production/);
});

test("CLI exits non-zero when Staging and Production share a Supabase project", () => {
  const result = spawnSync(process.execPath, ["scripts/check-environment-isolation.mjs"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ...validCliEnv,
      NEXGEN_PRODUCTION_SUPABASE_URL: "https://nexgen-staging.supabase.co"
    },
    encoding: "utf8"
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Environment isolation verification: FAIL/);
  assert.match(result.stderr, /must use different Supabase projects/);
});
