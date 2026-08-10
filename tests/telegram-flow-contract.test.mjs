import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const webRoute = fs.readFileSync(
  new URL("../src/app/api/auth/telegram/route.ts", import.meta.url),
  "utf8"
);
const miniRoute = fs.readFileSync(
  new URL("../src/app/api/auth/telegram/mini-app/route.ts", import.meta.url),
  "utf8"
);
const recheckRoute = fs.readFileSync(
  new URL("../src/app/api/membership/recheck/route.ts", import.meta.url),
  "utf8"
);

test("legacy Telegram Web Login callback cannot create a session", () => {
  assert.match(webRoute, /\/api\/auth\/telegram\/oidc\/start/);
  assert.doesNotMatch(webRoute, /authenticateTelegramIdentity/);
  assert.doesNotMatch(webRoute, /SESSION_COOKIE/);
});

test("Mini App login uses verified shared authentication and mutation-origin guard", () => {
  assert.match(miniRoute, /verifyTelegramMiniAppInitData/);
  assert.match(miniRoute, /authenticateTelegramIdentity/);
  assert.match(miniRoute, /SESSION_COOKIE/);
  assert.match(miniRoute, /isTrustedMutationOrigin/);
  assert.match(miniRoute, /invalid_origin/);
});

test("membership recheck is authenticated, origin-guarded, force-refreshes, and returns destination", () => {
  assert.match(recheckRoute, /isTrustedMutationOrigin/);
  assert.match(recheckRoute, /verifySessionToken/);
  assert.match(recheckRoute, /force: true/);
  assert.match(recheckRoute, /destinationForMembership/);
  assert.match(recheckRoute, /status: 503/);
});

test("Telegram login widget implementation contains the required Telegram mount attributes", () => {
  const source = fs.readFileSync(
    new URL("../src/identity/components/telegram-login-widget.tsx", import.meta.url),
    "utf8"
  );
  assert.match(source, /container\.appendChild\(script\)/);
  assert.match(source, /data-telegram-login/);
  assert.match(source, /data-auth-url/);
});

test("authenticated shell shows member identity and uses origin-guarded POST logout", () => {
  const shell = fs.readFileSync(
    new URL("../src/core/ui/app-shell.tsx", import.meta.url),
    "utf8"
  );
  const home = fs.readFileSync(
    new URL("../src/app/page.tsx", import.meta.url),
    "utf8"
  );
  const logout = fs.readFileSync(
    new URL("../src/app/api/auth/logout/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(home, /getUserIdentitySummary/);
  assert.match(shell, /identityLabel/);
  assert.match(shell, /action="\/api\/auth\/logout" method="post"/);
  assert.match(logout, /isTrustedMutationOrigin/);
  assert.match(logout, /response\.cookies\.set\(SESSION_COOKIE/);
  assert.match(logout, /maxAge:\s*0/);
  assert.match(logout, /303/);
});

test("dashboard exposes an explicit force membership recheck control", () => {
  const home = fs.readFileSync(
    new URL("../src/app/page.tsx", import.meta.url),
    "utf8"
  );
  const control = fs.readFileSync(
    new URL("../src/app/access/_components/recheck-membership-button.tsx", import.meta.url),
    "utf8"
  );
  assert.match(home, /RecheckMembershipButton compact/);
  assert.match(control, /fetch\("\/api\/membership\/recheck"/);
  assert.match(control, /method:\s*"POST"/);
  assert.match(control, /window\.location\.assign/);
});
