import fs from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import {
  normalizeOrigin,
  verifyEnvironmentIsolation
} from "./check-environment-isolation.mjs";

const APPROVED_TOPOLOGY_PATH = new URL(
  "../config/deployment-topology.json",
  import.meta.url
);

function required(name, value) {
  const normalized = value?.trim();
  if (!normalized) throw new Error(`Missing ${name}`);
  return normalized;
}

export function loadApprovedDeploymentTopology() {
  const parsed = JSON.parse(fs.readFileSync(APPROVED_TOPOLOGY_PATH, "utf8"));

  for (const role of ["staging", "production"]) {
    const entry = parsed?.[role];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`Approved deployment topology is missing ${role}`);
    }
    required(`${role}.environment`, entry.environment);
    required(`${role}.supabaseProjectRef`, entry.supabaseProjectRef);
  }

  required("production.appOrigin", parsed.production.appOrigin);
  required("production.sourceBranch", parsed.production.sourceBranch);
  return parsed;
}

export function verifyProductionCutoverPreflight(config, approved = loadApprovedDeploymentTopology()) {
  const topology = verifyEnvironmentIsolation({
    stagingAppUrl: config.stagingAppUrl,
    productionAppUrl: config.productionAppUrl,
    stagingSupabaseUrl: config.stagingSupabaseUrl,
    productionSupabaseUrl: config.productionSupabaseUrl
  });

  const approvedProductionOrigin = normalizeOrigin(
    "approved production app origin",
    approved.production.appOrigin
  );

  if (topology.stagingSupabaseRef !== approved.staging.supabaseProjectRef) {
    throw new Error(
      `Staging Supabase role mismatch: expected ${approved.staging.supabaseProjectRef}, received ${topology.stagingSupabaseRef}`
    );
  }

  if (topology.productionSupabaseRef !== approved.production.supabaseProjectRef) {
    throw new Error(
      `Production Supabase role mismatch: expected ${approved.production.supabaseProjectRef}, received ${topology.productionSupabaseRef}`
    );
  }

  if (topology.productionAppOrigin !== approvedProductionOrigin) {
    throw new Error(
      `Production application origin mismatch: expected ${approvedProductionOrigin}, received ${topology.productionAppOrigin}`
    );
  }

  if (approved.staging.environment !== "staging") {
    throw new Error("Approved Staging environment label must be staging");
  }

  if (approved.production.environment !== "production") {
    throw new Error("Approved Production environment label must be production");
  }

  if (approved.production.sourceBranch !== "main") {
    throw new Error("Approved Production source branch must be main");
  }

  return {
    ...topology,
    productionSourceBranch: approved.production.sourceBranch
  };
}

function main() {
  const result = verifyProductionCutoverPreflight({
    stagingAppUrl: process.env.NEXGEN_STAGING_APP_URL,
    productionAppUrl: process.env.NEXGEN_PRODUCTION_APP_URL,
    stagingSupabaseUrl: process.env.NEXGEN_STAGING_SUPABASE_URL,
    productionSupabaseUrl: process.env.NEXGEN_PRODUCTION_SUPABASE_URL
  });

  console.log("Production cutover preflight: PASS");
  console.log(`Staging app origin: ${result.stagingAppOrigin}`);
  console.log(`Production app origin: ${result.productionAppOrigin}`);
  console.log(`Staging Supabase project ref: ${result.stagingSupabaseRef}`);
  console.log(`Production Supabase project ref: ${result.productionSupabaseRef}`);
  console.log(`Production source branch: ${result.productionSourceBranch}`);
}

const directEntryUrl = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : undefined;

if (directEntryUrl === import.meta.url) {
  try {
    main();
  } catch (error) {
    console.error(
      `Production cutover preflight: FAIL — ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  }
}
