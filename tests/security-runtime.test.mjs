import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import ts from "typescript";

function loadTypeScriptModule(relativePath) {
  const source = fs.readFileSync(new URL(relativePath, import.meta.url), "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;

  const cjsModule = { exports: {} };
  new Function("module", "exports", "require", transpiled)(
    cjsModule,
    cjsModule.exports,
    (specifier) => {
      if (specifier === "node:crypto") return { createHash, createHmac, timingSafeEqual };
      throw new Error(`Unexpected runtime dependency: ${specifier}`);
    }
  );
  return cjsModule.exports;
}

const telegram = loadTypeScriptModule("../src/identity/services/telegram-verification.ts");
const session = loadTypeScriptModule("../src/identity/services/session.ts");
const originGuard = loadTypeScriptModule("../src/core/security/request-origin.ts");

function signWebLogin(fields, botToken) {
  const dataCheckString = Object.entries(fields)
    .filter(([key, value]) => key !== "hash" && value !== undefined && value !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHash("sha256").update(botToken).digest();
  return createHmac("sha256", secret).update(dataCheckString).digest("hex");
}

function makeMiniAppInitData(user, authDate, botToken) {
  const fields = new URLSearchParams({
    auth_date: String(authDate),
    query_id: "AAE_test_query",
    user: JSON.stringify(user)
  });
  const dataCheckString = [...fields.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  fields.set("hash", createHmac("sha256", secret).update(dataCheckString).digest("hex"));
  return fields.toString();
}

test("Telegram Web Login verifier accepts valid signed data and rejects tampering", () => {
  const botToken = "test-bot-token";
  const payload = {
    id: "123456789",
    first_name: "Alice",
    username: "alice",
    auth_date: String(Math.floor(Date.now() / 1000))
  };
  const signed = { ...payload, hash: signWebLogin(payload, botToken) };

  assert.equal(telegram.verifyTelegramWebLogin(signed, botToken, 300).id, payload.id);
  assert.throws(
    () => telegram.verifyTelegramWebLogin({ ...signed, username: "mallory" }, botToken, 300),
    /TELEGRAM_SIGNATURE_INVALID/
  );
});

test("Telegram Web Login verifier rejects stale and excessively future auth dates", () => {
  const botToken = "test-bot-token";
  const now = Math.floor(Date.now() / 1000);
  for (const authDate of [now - 301, now + 61]) {
    const payload = { id: "123456789", first_name: "Alice", auth_date: String(authDate) };
    const signed = { ...payload, hash: signWebLogin(payload, botToken) };
    assert.throws(
      () => telegram.verifyTelegramWebLogin(signed, botToken, 300),
      /TELEGRAM_AUTH_EXPIRED/
    );
  }
});

test("Telegram Mini App verifier accepts valid init data and rejects tampering and stale data", () => {
  const botToken = "test-bot-token";
  const user = { id: 987654321, first_name: "Bob", username: "bob" };
  const now = Math.floor(Date.now() / 1000);
  const initData = makeMiniAppInitData(user, now, botToken);

  assert.equal(telegram.verifyTelegramMiniAppInitData(initData, botToken, 300).id, user.id);

  const tampered = new URLSearchParams(initData);
  tampered.set("user", JSON.stringify({ ...user, first_name: "Mallory" }));
  assert.throws(
    () => telegram.verifyTelegramMiniAppInitData(tampered.toString(), botToken, 300),
    /TELEGRAM_SIGNATURE_INVALID/
  );

  const stale = makeMiniAppInitData(user, now - 301, botToken);
  assert.throws(
    () => telegram.verifyTelegramMiniAppInitData(stale, botToken, 300),
    /TELEGRAM_AUTH_EXPIRED/
  );
});

test("session tokens reject payload tampering signature tampering expiry and non-canonical shapes", () => {
  const secret = "a-secure-test-session-secret-with-32-chars";
  const token = session.createSessionToken(
    { userId: "user-a", telegramUserId: "123456789" },
    secret,
    60
  );
  assert.equal(session.verifySessionToken(token, secret)?.userId, "user-a");
  assert.equal(session.verifySessionToken(`${token}.extra`, secret), null);

  const [payload, signature] = token.split(".");
  const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  parsed.userId = "user-b";
  const tamperedPayload = Buffer.from(JSON.stringify(parsed), "utf8").toString("base64url");
  assert.equal(session.verifySessionToken(`${tamperedPayload}.${signature}`, secret), null);

  const tamperedSignature = `${signature[0] === "A" ? "B" : "A"}${signature.slice(1)}`;
  assert.equal(session.verifySessionToken(`${payload}.${tamperedSignature}`, secret), null);

  const expired = session.createSessionToken(
    { userId: "user-a", telegramUserId: "123456789" },
    secret,
    -1
  );
  assert.equal(session.verifySessionToken(expired, secret), null);
});

test("mutation origin guard rejects explicit cross-site browser requests", () => {
  const expected = "https://nexgen.example";
  assert.equal(
    originGuard.isTrustedMutationOrigin(new Headers({ origin: expected }), expected),
    true
  );
  assert.equal(
    originGuard.isTrustedMutationOrigin(new Headers({ origin: "https://evil.example" }), expected),
    false
  );
  assert.equal(
    originGuard.isTrustedMutationOrigin(new Headers({ "sec-fetch-site": "same-origin" }), expected),
    true
  );
  assert.equal(
    originGuard.isTrustedMutationOrigin(new Headers({ "sec-fetch-site": "cross-site" }), expected),
    false
  );
  assert.equal(originGuard.isTrustedMutationOrigin(new Headers(), expected), true);
});
