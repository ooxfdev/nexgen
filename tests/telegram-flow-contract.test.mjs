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

for (const [name, source] of [["web", webRoute], ["mini-app", miniRoute]]) {
  test(`${name} login uses the shared Telegram authentication orchestrator`, () => {
    assert.match(source, /authenticateTelegramIdentity/);
    assert.match(source, /SESSION_COOKIE/);
  });
}

test("membership recheck is authenticated, force-refreshes, and returns destination", () => {
  assert.match(recheckRoute, /verifySessionToken/);
  assert.match(recheckRoute, /force: true/);
  assert.match(recheckRoute, /destinationForMembership/);
  assert.match(recheckRoute, /status: 503/);
});

test("Telegram login widget is mounted inside its container", () => {
  const source = fs.readFileSync(
    new URL("../src/identity/components/telegram-login-widget.tsx", import.meta.url),
    "utf8"
  );
  assert.match(source, /container\.appendChild\(script\)/);
  assert.match(source, /data-telegram-login/);
  assert.match(source, /data-auth-url/);
});


test("authenticated shell shows member identity and uses POST logout", () => {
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
