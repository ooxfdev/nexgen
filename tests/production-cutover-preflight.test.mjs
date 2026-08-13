import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import test from "node:test";

import {
  loadApprovedDeploymentTopology,
  verifyProductionCutoverPreflight
} from "../scripts/check-production-cutover-preflight.mjs";

const validConfig = {
  stagingAppUrl: "https://nexgen-r0-preview-dchi70dwe-oxfdev.vercel.app",
  productionAppUrl: "https://nexgen-r0-preview.vercel.app",
  stagingSupabaseUrl: "https://pyhuahwdjinzeigrjkeo.supabase.co",
  productionSupabaseUrl: "https://jryvaktzkforuxwmbfbg.supabase.co"
};

const workflow = fs.readFileSync(
  ".github/workflows/r0.3-production-cutover-preflight.yml",
  "utf8"
);

const approvedTopologyText = fs.readFileSync(
  "config/deployment-topology.json",
  "utf8"
);

const approved = loadApprovedDeploymentTopology();

test("approved deployment topology pins the current hosted roles", () => {
  assert.equal(approved.staging.environment, "staging");
  assert.equal(approved.staging.supabaseProjectRef, "pyhuahwdjinzeigrjkeo");
  assert.equal(approved.production.environment, "production");
  assert.equal(approved.production.appOrigin, "https://nexgen-r0-preview.vercel.app");
  assert.equal(approved.production.supabaseProjectRef, "jryvaktzkforuxwmbfbg");
  assert.equal(approved.production.sourceBranch, "main");
});

test("preflight accepts the approved isolated Staging and Production topology", () => {
  const result = verifyProductionCutoverPreflight(validConfig, approved);
  assert.equal(result.stagingSupabaseRef, "pyhuahwdjinzeigrjkeo");
  assert.equal(result.productionSupabaseRef, "jryvaktzkforuxwmbfbg");
  assert.equal(result.productionSourceBranch, "main");
});

test("preflight rejects swapped Staging and Production Supabase roles", () => {
  assert.throws(
    () =>
      verifyProductionCutoverPreflight(
        {
          ...validConfig,
          stagingSupabaseUrl: validConfig.productionSupabaseUrl,
          productionSupabaseUrl: validConfig.stagingSupabaseUrl
        },
        approved
      ),
    /Staging Supabase role mismatch/
  );
});

test("preflight rejects a different Production Supabase project even when isolated", () => {
  assert.throws(
    () =>
      verifyProductionCutoverPreflight(
        {
          ...validConfig,
          productionSupabaseUrl: "https://another-production.supabase.co"
        },
        approved
      ),
    /Production Supabase role mismatch/
  );
});

test("preflight rejects an unapproved Production application origin", () => {
  assert.throws(
    () =>
      verifyProductionCutoverPreflight(
        {
          ...validConfig,
          productionAppUrl: "https://preview-production-lookalike.vercel.app"
        },
        approved
      ),
    /Production application origin mismatch/
  );
});

test("approved public topology contains no credential material", () => {
  assert.doesNotMatch(
    approvedTopologyText,
    /(SERVICE_ROLE|SECRET|TOKEN|PASSWORD|CLIENT_SECRET|API_KEY)/i
  );
});

test("preflight CLI passes using only public hosted identifiers", () => {
  const result = spawnSync(
    process.execPath,
    ["scripts/check-production-cutover-preflight.mjs"],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NEXGEN_STAGING_APP_URL: validConfig.stagingAppUrl,
        NEXGEN_PRODUCTION_APP_URL: validConfig.productionAppUrl,
        NEXGEN_STAGING_SUPABASE_URL: validConfig.stagingSupabaseUrl,
        NEXGEN_PRODUCTION_SUPABASE_URL: validConfig.productionSupabaseUrl
      },
      encoding: "utf8"
    }
  );

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Production cutover preflight: PASS/);
  assert.match(result.stdout, /pyhuahwdjinzeigrjkeo/);
  assert.match(result.stdout, /jryvaktzkforuxwmbfbg/);
  assert.match(result.stdout, /Production source branch: main/);
});

test("manual preflight workflow has no Production mutation or secret inputs", () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s{2}(push|pull_request):/m);
  assert.match(workflow, /permissions:\n\s+contents: read/);
  assert.match(workflow, /npm run check:production-cutover-preflight/);
  assert.match(workflow, /git fetch origin main --depth=1/);
  assert.match(workflow, /git rev-parse origin\/main/);

  assert.doesNotMatch(
    workflow,
    /(SERVICE_ROLE|BOT_TOKEN|SESSION_SECRET|DATABASE_PASSWORD|CLIENT_SECRET)/
  );
  assert.doesNotMatch(workflow, /vercel\s+(deploy|env\s+(add|rm)|promote)/i);
  assert.doesNotMatch(workflow, /supabase\s+(db\s+push|migration\s+up|secrets\s+set)/i);
});
