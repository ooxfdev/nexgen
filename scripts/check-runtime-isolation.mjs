import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  getSupabaseProjectRef,
  verifyEnvironmentIsolation
} from './check-environment-isolation.mjs';

function required(name, value) {
  const normalized = value?.trim();
  if (!normalized) throw new Error(`Missing ${name}`);
  return normalized;
}

export function verifyRuntimeFingerprint(label, health, expectedEnvironment, expectedSupabaseRef) {
  if (!health || typeof health !== 'object' || Array.isArray(health)) {
    throw new Error(`${label} health payload must be a JSON object`);
  }

  if (health.status !== 'ok') {
    throw new Error(`${label} health status must be ok`);
  }

  const deployment = health.deployment;
  if (!deployment || typeof deployment !== 'object' || Array.isArray(deployment)) {
    throw new Error(`${label} health payload is missing deployment fingerprint`);
  }

  if (deployment.environment !== expectedEnvironment) {
    throw new Error(
      `${label} deployment environment mismatch: expected ${expectedEnvironment}, received ${String(deployment.environment)}`
    );
  }

  if (deployment.supabaseProjectRef !== expectedSupabaseRef) {
    throw new Error(
      `${label} Supabase project mismatch: expected ${expectedSupabaseRef}, received ${String(deployment.supabaseProjectRef)}`
    );
  }

  return {
    environment: deployment.environment,
    supabaseProjectRef: deployment.supabaseProjectRef
  };
}

export function verifyRuntimeIsolation(config) {
  const topology = verifyEnvironmentIsolation({
    stagingAppUrl: config.stagingAppUrl,
    productionAppUrl: config.productionAppUrl,
    stagingSupabaseUrl: config.stagingSupabaseUrl,
    productionSupabaseUrl: config.productionSupabaseUrl
  });

  const staging = verifyRuntimeFingerprint(
    'Staging',
    config.stagingHealth,
    'staging',
    topology.stagingSupabaseRef
  );
  const production = verifyRuntimeFingerprint(
    'Production',
    config.productionHealth,
    'production',
    topology.productionSupabaseRef
  );

  return { topology, staging, production };
}

function loadHealthFile(envName) {
  const path = required(envName, process.env[envName]);
  let text;

  try {
    text = fs.readFileSync(path, 'utf8');
  } catch (error) {
    throw new Error(`${envName} could not be read: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${envName} must point to a valid JSON health payload`);
  }
}

function main() {
  const result = verifyRuntimeIsolation({
    stagingAppUrl: process.env.NEXGEN_STAGING_APP_URL,
    productionAppUrl: process.env.NEXGEN_PRODUCTION_APP_URL,
    stagingSupabaseUrl: process.env.NEXGEN_STAGING_SUPABASE_URL,
    productionSupabaseUrl: process.env.NEXGEN_PRODUCTION_SUPABASE_URL,
    stagingHealth: loadHealthFile('NEXGEN_STAGING_HEALTH_FILE'),
    productionHealth: loadHealthFile('NEXGEN_PRODUCTION_HEALTH_FILE')
  });

  console.log('Runtime environment isolation verification: PASS');
  console.log(`Staging environment: ${result.staging.environment}`);
  console.log(`Staging Supabase project ref: ${result.staging.supabaseProjectRef}`);
  console.log(`Production environment: ${result.production.environment}`);
  console.log(`Production Supabase project ref: ${result.production.supabaseProjectRef}`);
}

const isDirectExecution =
  process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(new URL(`file://${process.argv[1]}`));

if (isDirectExecution) {
  try {
    main();
  } catch (error) {
    console.error(
      `Runtime environment isolation verification: FAIL — ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  }
}
