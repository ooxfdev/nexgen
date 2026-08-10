import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function transpile(path) {
  const source = fs.readFileSync(new URL(path, import.meta.url), "utf8");
  return ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;
}

function evaluateCommonJs(code, localRequire = () => {
  throw new Error("Unexpected require");
}) {
  const cjsModule = { exports: {} };
  new Function("module", "exports", "require", code)(
    cjsModule,
    cjsModule.exports,
    localRequire
  );
  return cjsModule.exports;
}

test("structured logger recursively redacts secrets and credential-like strings", () => {
  const logger = evaluateCommonJs(transpile("../src/core/observability/logger.ts"));
  const originalError = console.error;
  const originalLevel = process.env.LOG_LEVEL;
  let line = "";

  try {
    process.env.LOG_LEVEL = "debug";
    console.error = (value) => {
      line = String(value);
    };

    logger.log("error", "observability.redaction_test", {
      authorization: "Bearer should-not-leak",
      nested: {
        clientSecret: "private-client-secret",
        serviceRoleKey: "private-service-key",
        safe: "visible"
      },
      error: new Error("upstream rejected Bearer should-not-leak")
    });
  } finally {
    console.error = originalError;
    if (originalLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = originalLevel;
  }

  const payload = JSON.parse(line);
  assert.equal(payload.authorization, "[REDACTED]");
  assert.equal(payload.nested.clientSecret, "[REDACTED]");
  assert.equal(payload.nested.serviceRoleKey, "[REDACTED]");
  assert.equal(payload.nested.safe, "visible");
  assert.doesNotMatch(JSON.stringify(payload), /should-not-leak|private-client-secret|private-service-key/);
  assert.match(payload.error.message, /Bearer \[REDACTED\]/);
});

test("request observation preserves correlation ID and surfaces slow requests", () => {
  const events = [];
  const requestObservation = evaluateCommonJs(
    transpile("../src/core/observability/request.ts"),
    (specifier) => {
      if (specifier === "@/core/observability/logger") {
        return {
          log(level, event, metadata) {
            events.push({ level, event, metadata });
          }
        };
      }
      throw new Error(`Unexpected runtime dependency: ${specifier}`);
    }
  );

  const incomingRequestId = "req-observe-1234";
  const observation = requestObservation.observeRequest({
    event: "important.request",
    method: "POST",
    path: "/api/important",
    headers: {
      get(name) {
        return name === "x-nexgen-request-id" ? incomingRequestId : null;
      }
    },
    slowThresholdMs: 0
  });

  observation.complete(200, { outcome: "ok" });

  assert.equal(observation.requestId, incomingRequestId);
  assert.equal(events[0].event, "important.request.started");
  assert.equal(events[1].event, "important.request.slow");
  assert.equal(events[1].level, "warn");
  assert.equal(events[1].metadata.requestId, incomingRequestId);
  assert.equal(events[1].metadata.status, 200);
  assert.equal(typeof events[1].metadata.durationMs, "number");
});

test("failed important request records event, status and correlation ID", () => {
  const events = [];
  const requestObservation = evaluateCommonJs(
    transpile("../src/core/observability/request.ts"),
    (specifier) => {
      if (specifier === "@/core/observability/logger") {
        return {
          log(level, event, metadata) {
            events.push({ level, event, metadata });
          }
        };
      }
      throw new Error(`Unexpected runtime dependency: ${specifier}`);
    }
  );

  const observation = requestObservation.observeRequest({
    event: "important.request",
    method: "GET",
    path: "/api/important",
    headers: { get: () => null }
  });
  observation.fail(new Error("IMPORTANT_REQUEST_FAILED"), 503, { outcome: "failed" });

  const failure = events.at(-1);
  assert.equal(failure.level, "error");
  assert.equal(failure.event, "important.request.failed");
  assert.equal(failure.metadata.requestId, observation.requestId);
  assert.equal(failure.metadata.status, 503);
});

test("correlation ID can be returned to the caller", () => {
  const requestObservation = evaluateCommonJs(
    transpile("../src/core/observability/request.ts"),
    (specifier) => {
      if (specifier === "@/core/observability/logger") return { log() {} };
      throw new Error(`Unexpected runtime dependency: ${specifier}`);
    }
  );
  const output = new Map();

  requestObservation.attachRequestId(
    {
      set(name, value) {
        output.set(name, value);
      }
    },
    "req-returned-1234"
  );

  assert.equal(output.get("x-nexgen-request-id"), "req-returned-1234");
});

test("important Telegram routes use the observability boundary without logging query strings", () => {
  const callback = fs.readFileSync(
    new URL("../src/app/api/auth/telegram/oidc/callback/route.ts", import.meta.url),
    "utf8"
  );
  const recheck = fs.readFileSync(
    new URL("../src/app/api/membership/recheck/route.ts", import.meta.url),
    "utf8"
  );

  for (const source of [callback, recheck]) {
    assert.match(source, /observeRequest/);
    assert.match(source, /attachRequestId/);
    assert.match(source, /request\.nextUrl\.pathname/);
    assert.doesNotMatch(source, /request\.nextUrl\.toString\(\)/);
  }
});

test("OIDC callback observes failures before runtime configuration is loaded", () => {
  const callback = fs.readFileSync(
    new URL("../src/app/api/auth/telegram/oidc/callback/route.ts", import.meta.url),
    "utf8"
  );
  const observationIndex = callback.indexOf("const observation = observeRequest");
  const configIndex = callback.indexOf("const env = getServerEnv()");

  assert.ok(observationIndex >= 0);
  assert.ok(configIndex >= 0);
  assert.ok(observationIndex < configIndex);
  assert.match(callback, /let failureBaseUrl = request\.nextUrl\.origin/);
  assert.match(callback, /new URL\("\/auth\/telegram", failureBaseUrl\)/);
});

test("health-check surface remains dynamic and non-cacheable", () => {
  const health = fs.readFileSync(
    new URL("../src/app/api/health/route.ts", import.meta.url),
    "utf8"
  );

  assert.match(health, /status:\s*"ok"/);
  assert.match(health, /service:\s*"nexgen-web"/);
  assert.match(health, /force-dynamic/);
  assert.match(health, /cache-control/);
  assert.match(health, /no-store/);
});
