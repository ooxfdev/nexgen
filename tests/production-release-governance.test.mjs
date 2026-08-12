import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import {
  loadProductionReleaseManifest,
  verifyProductionReleaseGovernance
} from "../scripts/check-production-release-governance.mjs";

const manifestText = fs.readFileSync(
  "config/production-release.json",
  "utf8"
);
const manifest = loadProductionReleaseManifest(manifestText);

const r0Migrations = [
  "202608090001_r0_foundation.sql",
  "202608090002_r0_foundation_hardening.sql",
  "202608090003_r0_advisor_hardening.sql",
  "202608090004_r0_telegram_identity_atomic.sql"
];

const r0Paths = [
  "src/app/api/health/route.ts",
  "src/app/api/admin/ping/route.ts",
  "src/app/api/membership/recheck/route.ts",
  "src/identity/services/session.ts",
  "src/core/permissions/engine.ts",
  ...r0Migrations.map((file) => `supabase/migrations/${file}`)
];

const r0ReleaseStatus = `
**R0 — FOUNDATION**
State: **IN_PROGRESS**
**R1 — KNOWLEDGE**
State: **COMPLETE ON \`develop\` / MVP EXIT GATE PASSED / NOT PROMOTED**
R0 must **not** be marked COMPLETE yet.
`;

test("current Production manifest pins R0 main to the exact promoted migration set", () => {
  assert.equal(manifest.productionRelease, "R0");
  assert.equal(manifest.sourceBranch, "main");
  assert.equal(manifest.promotionState, "locked");
  assert.deepEqual(manifest.allowedMigrationFiles, [...r0Migrations].sort());
  assert.ok(manifest.blockedPathPrefixes.includes("src/knowledge/"));
  assert.ok(manifest.blockedPathPrefixes.includes("src/app/api/knowledge/"));
});

test("R0 Production governance accepts the exact R0 tree contract", () => {
  const result = verifyProductionReleaseGovernance({
    manifest,
    migrationFiles: r0Migrations,
    repositoryPaths: r0Paths,
    releaseStatusText: r0ReleaseStatus
  });

  assert.equal(result.productionRelease, "R0");
  assert.equal(result.migrationCount, 4);
  assert.equal(result.promotionState, "locked");
});

test("R0 Production governance rejects an extra R1 migration", () => {
  assert.throws(
    () =>
      verifyProductionReleaseGovernance({
        manifest,
        migrationFiles: [
          ...r0Migrations,
          "202608110001_r1_resource_model.sql"
        ],
        repositoryPaths: r0Paths,
        releaseStatusText: r0ReleaseStatus
      }),
    /unexpected: 202608110001_r1_resource_model\.sql/
  );
});

test("R0 Production governance rejects a missing promoted migration", () => {
  assert.throws(
    () =>
      verifyProductionReleaseGovernance({
        manifest,
        migrationFiles: r0Migrations.slice(0, 3),
        repositoryPaths: r0Paths,
        releaseStatusText: r0ReleaseStatus
      }),
    /missing: 202608090004_r0_telegram_identity_atomic\.sql/
  );
});

test("R0 Production governance rejects canonical R1 Knowledge paths", () => {
  for (const blockedPath of [
    "src/knowledge/domain/resource.ts",
    "src/app/api/knowledge/resources/route.ts",
    "src/app/library/page.tsx",
    "src/app/search/page.tsx"
  ]) {
    assert.throws(
      () =>
        verifyProductionReleaseGovernance({
          manifest,
          migrationFiles: r0Migrations,
          repositoryPaths: [...r0Paths, blockedPath],
          releaseStatusText: r0ReleaseStatus
        }),
      /Production tree contains paths blocked by R0 manifest/
    );
  }
});

test("R0 Production governance rejects release status that claims R1 promotion", () => {
  const promotedStatus = r0ReleaseStatus.replace("NOT PROMOTED", "PROMOTED");

  assert.throws(
    () =>
      verifyProductionReleaseGovernance({
        manifest,
        migrationFiles: r0Migrations,
        repositoryPaths: r0Paths,
        releaseStatusText: promotedStatus
      }),
    /Release status does not satisfy Production manifest/
  );
});

test("R0 manifest cannot silently unlock Production promotion", () => {
  const unlocked = JSON.stringify({
    ...JSON.parse(manifestText),
    promotionState: "promotion-approved"
  });

  assert.throws(
    () => loadProductionReleaseManifest(unlocked),
    /R0 Production release must remain locked/
  );
});

test("Production release manifest contains no credential material", () => {
  assert.doesNotMatch(
    manifestText,
    /(SERVICE_ROLE|BOT_TOKEN|SESSION_SECRET|PASSWORD|CLIENT_SECRET|API_KEY)/i
  );
});
