import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { normalizeOrigin } from "./check-environment-isolation.mjs";
import { loadApprovedDeploymentTopology } from "./check-production-cutover-preflight.mjs";
import { verifyRuntimeFingerprint } from "./check-runtime-isolation.mjs";

const ATTACKER_ORIGIN = "https://cross-origin-smoke.invalid";

function required(name, value) {
  const normalized = value?.trim();
  if (!normalized) throw new Error(`Missing ${name}`);
  return normalized;
}

function assertStatus(label, response, expected) {
  if (response.status !== expected) {
    throw new Error(`${label} expected HTTP ${expected}, received ${response.status}`);
  }
}

async function readJson(label, response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} did not return valid JSON`);
  }
}

function assertErrorPayload(label, payload, expectedError) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`${label} did not return a JSON object`);
  }
  if (payload.error !== expectedError) {
    throw new Error(
      `${label} expected error ${expectedError}, received ${String(payload.error)}`
    );
  }
}

function assertTelegramOidcRedirect(label, response, expectedCallbackOrigin) {
  assertStatus(label, response, 307);
  const location = response.headers.get("location");
  if (!location) throw new Error(`${label} did not return a Location header`);

  const authorize = new URL(location);
  if (authorize.origin !== "https://oauth.telegram.org" || authorize.pathname !== "/auth") {
    throw new Error(`${label} did not redirect to Telegram OAuth`);
  }

  for (const name of ["client_id", "redirect_uri", "state", "nonce", "code_challenge"]) {
    if (!authorize.searchParams.get(name)) {
      throw new Error(`${label} Telegram OAuth redirect is missing ${name}`);
    }
  }

  if (authorize.searchParams.get("response_type") !== "code") {
    throw new Error(`${label} Telegram OAuth response_type must be code`);
  }
  if (authorize.searchParams.get("code_challenge_method") !== "S256") {
    throw new Error(`${label} Telegram OAuth PKCE method must be S256`);
  }

  const redirectUri = new URL(authorize.searchParams.get("redirect_uri"));
  if (redirectUri.pathname !== "/api/auth/telegram/oidc/callback") {
    throw new Error(`${label} Telegram OAuth callback path is incorrect`);
  }

  const callbackOrigin = normalizeOrigin(`${label} OIDC callback origin`, redirectUri.origin);
  const approvedCallbackOrigin = normalizeOrigin(
    `${label} expected OIDC callback origin`,
    expectedCallbackOrigin
  );
  if (callbackOrigin !== approvedCallbackOrigin) {
    throw new Error(
      `${label} OIDC callback origin mismatch: expected ${approvedCallbackOrigin}, received ${callbackOrigin}`
    );
  }
}

export async function verifyRuntimeSmokeTarget(
  {
    label,
    appUrl,
    expectedEnvironment,
    expectedSupabaseRef,
    expectedOidcCallbackOrigin
  },
  fetchImpl = fetch
) {
  const appOrigin = normalizeOrigin(`${label} app URL`, appUrl);
  const callbackOrigin = required(
    `${label} expected OIDC callback origin`,
    expectedOidcCallbackOrigin
  );
  const commonHeaders = {
    accept: "application/json",
    "user-agent": "nexgen-r0.3-independent-runtime-smoke"
  };

  const healthResponse = await fetchImpl(`${appOrigin}/api/health`, {
    method: "GET",
    redirect: "manual",
    headers: commonHeaders
  });
  assertStatus(`${label} health`, healthResponse, 200);
  const health = await readJson(`${label} health`, healthResponse);
  verifyRuntimeFingerprint(label, health, expectedEnvironment, expectedSupabaseRef);

  const oidcResponse = await fetchImpl(`${appOrigin}/api/auth/telegram/oidc/start`, {
    method: "GET",
    redirect: "manual",
    headers: commonHeaders
  });
  assertTelegramOidcRedirect(
    `${label} Telegram OIDC start`,
    oidcResponse,
    callbackOrigin
  );

  const adminResponse = await fetchImpl(`${appOrigin}/api/admin/ping`, {
    method: "GET",
    redirect: "manual",
    headers: commonHeaders
  });
  assertStatus(`${label} unauthenticated admin`, adminResponse, 401);
  assertErrorPayload(
    `${label} unauthenticated admin`,
    await readJson(`${label} unauthenticated admin`, adminResponse),
    "unauthorized"
  );

  const membershipResponse = await fetchImpl(`${appOrigin}/api/membership/recheck`, {
    method: "POST",
    redirect: "manual",
    headers: { ...commonHeaders, origin: appOrigin }
  });
  assertStatus(`${label} unauthenticated membership`, membershipResponse, 401);
  assertErrorPayload(
    `${label} unauthenticated membership`,
    await readJson(`${label} unauthenticated membership`, membershipResponse),
    "unauthorized"
  );

  const crossOriginMembership = await fetchImpl(`${appOrigin}/api/membership/recheck`, {
    method: "POST",
    redirect: "manual",
    headers: { ...commonHeaders, origin: ATTACKER_ORIGIN }
  });
  assertStatus(`${label} cross-origin membership`, crossOriginMembership, 403);
  assertErrorPayload(
    `${label} cross-origin membership`,
    await readJson(`${label} cross-origin membership`, crossOriginMembership),
    "invalid_origin"
  );

  const crossOriginMiniApp = await fetchImpl(`${appOrigin}/api/auth/telegram/mini-app`, {
    method: "POST",
    redirect: "manual",
    headers: {
      ...commonHeaders,
      origin: ATTACKER_ORIGIN,
      "content-type": "application/json"
    },
    body: "{}"
  });
  assertStatus(`${label} cross-origin Mini App`, crossOriginMiniApp, 403);
  assertErrorPayload(
    `${label} cross-origin Mini App`,
    await readJson(`${label} cross-origin Mini App`, crossOriginMiniApp),
    "invalid_origin"
  );

  return {
    label,
    appOrigin,
    oidcCallbackOrigin: normalizeOrigin(`${label} OIDC callback origin`, callbackOrigin),
    environment: expectedEnvironment,
    supabaseProjectRef: expectedSupabaseRef
  };
}

export async function verifyIndependentRuntimeSmoke(config, fetchImpl = fetch) {
  const approved = loadApprovedDeploymentTopology();
  const stagingCallbackOrigin = required(
    "NEXGEN_STAGING_OIDC_CALLBACK_ORIGIN",
    config.stagingOidcCallbackOrigin
  );
  const approvedProductionOrigin = approved.production.appOrigin;

  if (
    normalizeOrigin("Staging OIDC callback origin", stagingCallbackOrigin) ===
    normalizeOrigin("Production OIDC callback origin", approvedProductionOrigin)
  ) {
    throw new Error("Staging and Production OIDC callback origins must be different");
  }

  const staging = await verifyRuntimeSmokeTarget(
    {
      label: "Staging",
      appUrl: config.stagingAppUrl,
      expectedEnvironment: approved.staging.environment,
      expectedSupabaseRef: approved.staging.supabaseProjectRef,
      expectedOidcCallbackOrigin: stagingCallbackOrigin
    },
    fetchImpl
  );

  const production = await verifyRuntimeSmokeTarget(
    {
      label: "Production",
      appUrl: config.productionAppUrl,
      expectedEnvironment: approved.production.environment,
      expectedSupabaseRef: approved.production.supabaseProjectRef,
      expectedOidcCallbackOrigin: approvedProductionOrigin
    },
    fetchImpl
  );

  return { staging, production };
}

async function main() {
  const result = await verifyIndependentRuntimeSmoke({
    stagingAppUrl: process.env.NEXGEN_STAGING_APP_URL,
    stagingOidcCallbackOrigin: process.env.NEXGEN_STAGING_OIDC_CALLBACK_ORIGIN,
    productionAppUrl: process.env.NEXGEN_PRODUCTION_APP_URL
  });

  console.log("R0.3 independent runtime smoke: PASS");
  for (const target of [result.staging, result.production]) {
    console.log(
      `${target.label}: ${target.appOrigin} -> ${target.environment} / ${target.supabaseProjectRef}; OIDC callback ${target.oidcCallbackOrigin}`
    );
  }
  console.log("Verified: health fingerprint, Telegram OIDC start/callback environment, unauthenticated admin/membership denial, cross-origin membership/Mini App rejection");
}

const directEntryUrl = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : undefined;

if (directEntryUrl === import.meta.url) {
  main().catch((error) => {
    console.error(
      `R0.3 independent runtime smoke: FAIL — ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  });
}
