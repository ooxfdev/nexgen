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

const r1Migrations = [
  ...r0Migrations,
  "202608110001_r1_resource_model.sql",
  "202608110002_r1_private_pdf_reader.sql",
  "202608110003_r1_reading_progress.sql",
  "202608110004_r1_read_later.sql",
  "202608110005_r1_favorites.sql",
  "202608110006_r1_collections.sql",
  "202608110007_r1_resource_submission.sql",
  "202608110008_r1_universal_search.sql",
  "202608110009_r1_rights_attribution.sql",
  "202608110010_r1_knowledge_analytics.sql",
  "202608120001_r1_exit_management.sql",
  "202608120002_server_role_table_privileges.sql"
];

const r1Paths = [
  "src/app/api/health/route.ts",
  "src/app/api/admin/ping/route.ts",
  "src/app/api/membership/recheck/route.ts",
  "src/app/api/knowledge/resources/[resourceId]/favorite/route.ts",
  "src/app/library/page.tsx",
  "src/app/search/page.tsx",
  "src/knowledge/domain/resource.ts",
  "src/identity/services/session.ts",
  "src/core/permissions/engine.ts",
  ...r1Migrations.map((file) => `supabase/migrations/${file}`)
];

const r1PromotionStatus = `
**R0 — FOUNDATION**
State: **COMPLETE**
**R1 — KNOWLEDGE**
State: **STABILIZING**
R2 has not started.
`;

test("current Production manifest pins the R1 promotion candidate to main and the exact migration set", () => {
  assert.equal(manifest.productionRelease, "R1");
  assert.equal(manifest.sourceBranch, "main");
  assert.equal(manifest.promotionState, "promotion-approved");
  assert.deepEqual(manifest.allowedMigrationFiles, [...r1Migrations].sort());
  assert.ok(manifest.blockedPathPrefixes.includes("src/community/"));
  assert.ok(manifest.blockedPathPrefixes.includes("src/app/api/community/"));
});

test("R1 Production governance accepts the exact R1 promotion tree contract", () => {
  const result = verifyProductionReleaseGovernance({
    manifest,
    migrationFiles: r1Migrations,
    repositoryPaths: r1Paths,
    releaseStatusText: r1PromotionStatus
  });

  assert.equal(result.productionRelease, "R1");
  assert.equal(result.migrationCount, 16);
  assert.equal(result.promotionState, "promotion-approved");
});

test("R1 Production governance rejects an extra R2 migration", () => {
  assert.throws(
    () =>
      verifyProductionReleaseGovernance({
        manifest,
        migrationFiles: [
          ...r1Migrations,
          "202608130001_r2_community_foundation.sql"
        ],
        repositoryPaths: r1Paths,
        releaseStatusText: r1PromotionStatus
      }),
    /unexpected: 202608130001_r2_community_foundation\.sql/
  );
});

test("R1 Production governance rejects a missing promoted R1 migration", () => {
  assert.throws(
    () =>
      verifyProductionReleaseGovernance({
        manifest,
        migrationFiles: r1Migrations.slice(0, -1),
        repositoryPaths: r1Paths,
        releaseStatusText: r1PromotionStatus
      }),
    /missing: 202608120002_server_role_table_privileges\.sql/
  );
});

test("R1 Production governance rejects canonical R2 Community paths", () => {
  for (const blockedPath of [
    "src/community/domain/post.ts",
    "src/app/community/page.tsx",
    "src/app/api/community/posts/route.ts"
  ]) {
    assert.throws(
      () =>
        verifyProductionReleaseGovernance({
          manifest,
          migrationFiles: r1Migrations,
          repositoryPaths: [...r1Paths, blockedPath],
          releaseStatusText: r1PromotionStatus
        }),
      /Production tree contains paths blocked by R1 manifest/
    );
  }
});

test("R1 Production governance rejects release status that starts R2 early", () => {
  const startedR2 = r1PromotionStatus.replace(
    "R2 has not started.",
    "R2 is IN_PROGRESS."
  );

  assert.throws(
    () =>
      verifyProductionReleaseGovernance({
        manifest,
        migrationFiles: r1Migrations,
        repositoryPaths: r1Paths,
        releaseStatusText: startedR2
      }),
    /Release status does not satisfy Production manifest/
  );
});

test("R1 manifest accepts only explicit promotion-approved or locked states", () => {
  const unsupported = JSON.stringify({
    ...JSON.parse(manifestText),
    promotionState: "in-progress"
  });

  assert.throws(
    () => loadProductionReleaseManifest(unsupported),
    /R1 Production release does not allow promotion state: in-progress/
  );

  const locked = loadProductionReleaseManifest(
    JSON.stringify({
      ...JSON.parse(manifestText),
      promotionState: "locked"
    })
  );
  assert.equal(locked.promotionState, "locked");
});

test("R0 cannot be unlocked by reusing the R1 promotion state", () => {
  const r0Unlocked = JSON.stringify({
    ...JSON.parse(manifestText),
    productionRelease: "R0",
    promotionState: "promotion-approved"
  });

  assert.throws(
    () => loadProductionReleaseManifest(r0Unlocked),
    /R0 Production release does not allow promotion state: promotion-approved/
  );
});

test("Production release manifest contains no credential material", () => {
  assert.doesNotMatch(
    manifestText,
    /(SERVICE_ROLE|BOT_TOKEN|SESSION_SECRET|PASSWORD|CLIENT_SECRET|API_KEY)/i
  );
});
