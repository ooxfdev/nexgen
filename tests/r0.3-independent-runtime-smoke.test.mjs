import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import {
  verifyIndependentRuntimeSmoke,
  verifyRuntimeSmokeTarget
} from "../scripts/r0.3-independent-runtime-smoke.mjs";

const stagingAppUrl = "https://staging-smoke.example";
const productionAppUrl = "https://production-smoke.example";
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
        `${origin}/api/auth/telegram/oidc/callback`,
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

test("independent runtime smoke verifies both approved environment fingerprints and security boundaries", async () => {
  const { fetchImpl, calls } = createMockFetch();
  const result = await verifyIndependentRuntimeSmoke(
    { stagingAppUrl, productionAppUrl },
    fetchImpl
  );

  assert.equal(result.staging.environment, "staging");
  assert.equal(result.staging.supabaseProjectRef, "pyhuahwdjinzeigrjkeo");
  assert.equal(result.production.environment, "production");
  assert.equal(result.production.supabaseProjectRef, "jryvaktzkforuxwmbfbg");
  assert.equal(calls.length, 10);
});

test("runtime smoke rejects Production wired to the wrong Supabase project", async () => {
  const { fetchImpl } = createMockFetch({ productionSupabaseRef: "wrong-production-ref" });

  await assert.rejects(
    verifyIndependentRuntimeSmoke({ stagingAppUrl, productionAppUrl }, fetchImpl),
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
        expectedSupabaseRef: "jryvaktzkforuxwmbfbg"
      },
      fetchImpl
    ),
    /did not redirect to Telegram OAuth/
  );
});

test("runtime smoke sends one same-origin unauthenticated membership probe and isolated cross-origin probes", async () => {
  const { fetchImpl, calls } = createMockFetch();
  await verifyRuntimeSmokeTarget(
    {
      label: "Production",
      appUrl: productionAppUrl,
      expectedEnvironment: "production",
      expectedSupabaseRef: "jryvaktzkforuxwmbfbg"
    },
    fetchImpl
  );

  const membershipCalls = calls.filter((call) => new URL(call.url).pathname === "/api/membership/recheck");
  assert.equal(membershipCalls.length, 2);
  assert.equal(new Headers(membershipCalls[0].init.headers).get("origin"), productionAppUrl);
  assert.equal(new Headers(membershipCalls[1].init.headers).get("origin"), attackerOrigin);

  const miniAppCall = calls.find((call) => new URL(call.url).pathname === "/api/auth/telegram/mini-app");
  assert.equal(new Headers(miniAppCall.init.headers).get("origin"), attackerOrigin);
  assert.equal(miniAppCall.init.body, "{}");
});

test("independent runtime smoke workflow is manual, read-only, secret-free and non-deploying", () => {
  const workflow = fs.readFileSync(
    ".github/workflows/r0.3-independent-runtime-smoke.yml",
    "utf8"
  );

  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s{2}(push|pull_request):/m);
  assert.match(workflow, /permissions:\n\s+contents: read/);
  assert.match(workflow, /npm run check:r0\.3-runtime-smoke/);
  assert.doesNotMatch(
    workflow,
    /(SERVICE_ROLE|BOT_TOKEN|SESSION_SECRET|DATABASE_PASSWORD|CLIENT_SECRET|secrets\.)/
  );
  assert.doesNotMatch(workflow, /vercel\s+(deploy|env|promote)|supabase\s+(db|migration|secrets)/i);
});
