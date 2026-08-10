import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const page = fs.readFileSync(new URL("../src/app/auth/telegram/page.tsx", import.meta.url), "utf8");
const start = fs.readFileSync(new URL("../src/app/api/auth/telegram/oidc/start/route.ts", import.meta.url), "utf8");
const callback = fs.readFileSync(new URL("../src/app/api/auth/telegram/oidc/callback/route.ts", import.meta.url), "utf8");
const verifier = fs.readFileSync(new URL("../src/identity/services/telegram-oidc.ts", import.meta.url), "utf8");

test("public Telegram login uses first-party OIDC button instead of legacy iframe widget", () => {
  assert.match(page, /\/api\/auth\/telegram\/oidc\/start/);
  assert.doesNotMatch(page, /telegram-widget\.js/);
});

test("OIDC start route uses state nonce and PKCE", () => {
  assert.match(start, /code_challenge/);
  assert.match(start, /S256/);
  assert.match(start, /state/);
  assert.match(start, /nonce/);
});

test("OIDC callback exchanges code and authenticates through shared orchestrator", () => {
  assert.match(callback, /oauth\.telegram\.org\/token/);
  assert.match(callback, /verifyTelegramOidcIdToken/);
  assert.match(callback, /authenticateTelegramIdentity/);
  assert.match(callback, /SESSION_COOKIE/);
});

test("OIDC ID token validation checks signature issuer audience expiry and nonce", () => {
  assert.match(verifier, /RSA-SHA256/);
  assert.match(verifier, /https:\/\/oauth\.telegram\.org/);
  assert.match(verifier, /TELEGRAM_OIDC_AUDIENCE_INVALID/);
  assert.match(verifier, /TELEGRAM_OIDC_TOKEN_EXPIRED/);
  assert.match(verifier, /TELEGRAM_OIDC_NONCE_INVALID/);
});
