import assert from "node:assert/strict";
import test from "node:test";

import {
  verifyIndependentRuntimeSmoke,
  verifyRuntimeSmokeTarget
} from "../scripts/r0.3-independent-runtime-smoke.mjs";

const stagingAppUrl = "https://staging-smoke.example";
const stagingOidcCallbackOrigin = "https://staging-canonical.example";
const productionAppUrl = "https://nexgen-r0-preview.vercel.app";
const attackerOrigin = "https://cross-origin-smoke.invalid";

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function oidcRedirect(redirectUri, locationOrigin = "https://oauth.telegram.org") {
  const location = new URL("/auth", locationOrigin);
  location.searchParams.set("client_id", "public-client-id");
  location.searchParams.set("redirect_uri", redirectUri);
  location.searchParams.set("response_type", "code");
  location.searchParams.set("scope", "openid profile");
  location.searchParams.set("state", "state-value");
  location.searchParams.set("nonce", "nonce-value");
  location.searchParams.set("code_challenge", "challenge-value");
  location.searchParams.set("code_challenge_method", "S256");
  return new Response(null, { status: 307, headers: { location: location.toString() } });
}

function createMockFetch(options = {}) {
  const calls = [];
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(input);
    const origin = url.origin;
    const isStaging = origin === stagingAppUrl;
    const environment = isStaging ? "staging" : "production";
    const supabaseProjectRef = isStaging
      ? "pyhuahwdjinzeigrjkeo"
      : options.productionSupabaseRef ?? "jryvaktzkforuxwmbfbg";
    const callbackOrigin = isStaging
      ? options.stagingOidcCallbackOrigin ?? stagingOidcCallbackOrigin
      : options.productionOidcCallbackOrigin ?? productionAppUrl;

    calls.push({ url: url.toString(), init });

    if (url.pathname === "/api/health") {
      return jsonResponse(200, {
        status: "ok",
        service: "nexgen-web",
        release: "R0",
        deployment: { environment, supabaseProjectRef }
      });
    }

    if (url.pathname === "/api/auth/telegram/oidc/start") {
      return oidcRedirect(
        `${callbackOrigin}/api/auth/telegram/oidc/callback`,
        options.oidcOrigin
      );
    }

    if (url.pathname === "/api/admin/ping") {
      return jsonResponse(401, { error: "unauthorized" });
    }

    if (url.pathname === "/api/membership/recheck") {
      const requestOrigin = new Headers(init.headers).get("origin");
      return requestOrigin === origin
        ? jsonResponse(401, { error: "unauthorized" })
        : jsonResponse(403, { error: "invalid_origin" });
    }

    if (url.pathname === "/api/auth/telegram/mini-app") {
      return jsonResponse(403, { error: "invalid_origin" });
    }

    throw new Error(`Unexpected smoke request ${url}`);
  };

  return { fetchImpl, calls };
}

const independentConfig = {
  stagingAppUrl,
  stagingOidcCallbackOrigin,
  productionAppUrl
};

test("independent runtime smoke verifies both approved environment fingerprints, OIDC callbacks and security boundaries", async () => {
  const { fetchImpl, calls } = createMockFetch();
  const result = await verifyIndependentRuntimeSmoke(independentConfig, fetchImpl);

  assert.equal(result.staging.environment, "staging");
  assert.equal(result.staging.supabaseProjectRef, "pyhuahwdjinzeigrjkeo");
  assert.equal(result.staging.oidcCallbackOrigin, stagingOidcCallbackOrigin);
  assert.equal(result.production.environment, "production");
  assert.equal(result.production.supabaseProjectRef, "jryvaktzkforuxwmbfbg");
  assert.equal(result.production.oidcCallbackOrigin, productionAppUrl);
  assert.equal(calls.length, 12);
});

test("runtime smoke rejects Production wired to the wrong Supabase project", async () => {
  const { fetchImpl } = createMockFetch({ productionSupabaseRef: "wrong-production-ref" });

  await assert.rejects(
    verifyIndependentRuntimeSmoke(independentConfig, fetchImpl),
    /Production Supabase project mismatch/
  );
});

test("runtime smoke rejects an OIDC fallback redirect that does not reach Telegram OAuth", async () => {
  const { fetchImpl } = createMockFetch({ oidcOrigin: productionAppUrl });

  await assert.rejects(
    verifyRuntimeSmokeTarget(
      {
        label: "Production",
        appUrl: productionAppUrl,
        expectedEnvironment: "production",
        expectedSupabaseRef: "jryvaktzkforuxwmbfbg",
        expectedOidcCallbackOrigin: productionAppUrl
      },
      fetchImpl
    ),
    /did not redirect to Telegram OAuth/
  );
});

test("runtime smoke rejects a Production OIDC callback that crosses into Staging", async () => {
  const { fetchImpl } = createMockFetch({
    productionOidcCallbackOrigin: stagingOidcCallbackOrigin
  });

  await assert.rejects(
    verifyRuntimeSmokeTarget(
      {
        label: "Production",
        appUrl: productionAppUrl,
        expectedEnvironment: "production",
        expectedSupabaseRef: "jryvaktzkforuxwmbfbg",
        expectedOidcCallbackOrigin: productionAppUrl
      },
      fetchImpl
    ),
    /Production Telegram OIDC start OIDC callback origin mismatch/
  );
});

test("runtime smoke rejects a Staging callback configuration that equals Production", async () => {
  const { fetchImpl, calls } = createMockFetch();

  await assert.rejects(
    verifyIndependentRuntimeSmoke(
      {
        ...independentConfig,
        stagingOidcCallbackOrigin: productionAppUrl
      },
      fetchImpl
    ),
    /Staging and Production OIDC callback origins must be different/
  );
  assert.equal(calls.length, 0);
});

test("runtime smoke sends one same-origin unauthenticated membership probe and isolated cross-origin probes", async () => {
  const { fetchImpl, calls } = createMockFetch();
  await verifyRuntimeSmokeTarget(
    {
      label: "Production",
      appUrl: productionAppUrl,
      expectedEnvironment: "production",
      expectedSupabaseRef: "jryvaktzkforuxwmbfbg",
      expectedOidcCallbackOrigin: productionAppUrl
    },
    fetchImpl
  );

  const membershipCalls = calls.filter(
    (call) => new URL(call.url).pathname === "/api/membership/recheck"
  );
  assert.equal(membershipCalls.length, 2);
  assert.equal(
    new Headers(membershipCalls[0].init.headers).get("origin"),
    productionAppUrl
  );
  assert.equal(
    new Headers(membershipCalls[1].init.headers).get("origin"),
    attackerOrigin
  );

  const miniAppCall = calls.find(
    (call) => new URL(call.url).pathname === "/api/auth/telegram/mini-app"
  );
  assert.equal(new Headers(miniAppCall.init.headers).get("origin"), attackerOrigin);
  assert.equal(miniAppCall.init.body, "{}");
});
