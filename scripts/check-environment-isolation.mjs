import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

function required(name, value) {
  const normalized = value?.trim();
  if (!normalized) throw new Error(`Missing ${name}`);
  return normalized;
}

export function normalizeOrigin(name, value) {
  const input = required(name, value);
  let url;

  try {
    url = new URL(input);
  } catch {
    throw new Error(`${name} must be a valid absolute URL`);
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error(`${name} must use http or https`);
  }

  if (url.username || url.password) {
    throw new Error(`${name} must not contain embedded credentials`);
  }

  return url.origin.toLowerCase();
}

export function getSupabaseProjectRef(name, value) {
  const origin = normalizeOrigin(name, value);
  const hostname = new URL(origin).hostname.toLowerCase();
  const match = hostname.match(/^([a-z0-9-]+)\.supabase\.co$/);

  if (!match) {
    throw new Error(`${name} must be a Supabase project URL ending in .supabase.co`);
  }

  return match[1];
}

export function verifyEnvironmentIsolation(config) {
  const stagingAppOrigin = normalizeOrigin(
    "NEXGEN_STAGING_APP_URL",
    config.stagingAppUrl
  );
  const productionAppOrigin = normalizeOrigin(
    "NEXGEN_PRODUCTION_APP_URL",
    config.productionAppUrl
  );
  const stagingSupabaseRef = getSupabaseProjectRef(
    "NEXGEN_STAGING_SUPABASE_URL",
    config.stagingSupabaseUrl
  );
  const productionSupabaseRef = getSupabaseProjectRef(
    "NEXGEN_PRODUCTION_SUPABASE_URL",
    config.productionSupabaseUrl
  );

  if (stagingAppOrigin === productionAppOrigin) {
    throw new Error("Staging and Production application origins must be different");
  }

  if (stagingSupabaseRef === productionSupabaseRef) {
    throw new Error("Staging and Production must use different Supabase projects");
  }

  return {
    stagingAppOrigin,
    productionAppOrigin,
    stagingSupabaseRef,
    productionSupabaseRef
  };
}

function main() {
  const result = verifyEnvironmentIsolation({
    stagingAppUrl: process.env.NEXGEN_STAGING_APP_URL,
    productionAppUrl: process.env.NEXGEN_PRODUCTION_APP_URL,
    stagingSupabaseUrl: process.env.NEXGEN_STAGING_SUPABASE_URL,
    productionSupabaseUrl: process.env.NEXGEN_PRODUCTION_SUPABASE_URL
  });

  console.log("Environment isolation verification: PASS");
  console.log(`Staging app origin: ${result.stagingAppOrigin}`);
  console.log(`Production app origin: ${result.productionAppOrigin}`);
  console.log(`Staging Supabase project ref: ${result.stagingSupabaseRef}`);
  console.log(`Production Supabase project ref: ${result.productionSupabaseRef}`);
}

const directEntryUrl = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : undefined;

if (directEntryUrl === import.meta.url) {
  try {
    main();
  } catch (error) {
    console.error(
      `Environment isolation verification: FAIL — ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  }
}
