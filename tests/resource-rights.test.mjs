import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function transpile(path) {
  return ts.transpileModule(fs.readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
}

function loadResourceDomain() {
  const mod = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource.ts"))(
    mod,
    mod.exports,
    () => { throw new Error("resource domain must stay dependency-free"); }
  );
  return mod.exports;
}

function loadRightsDomain() {
  const resource = loadResourceDomain();
  const mod = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource-rights.ts"))(
    mod,
    mod.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      throw new Error(`unexpected dependency: ${specifier}`);
    }
  );
  return mod.exports;
}

const rights = loadRightsDomain();

test("R1.10 rights policy requires verified source metadata for non-owned publication", () => {
  assert.deepEqual(
    rights.normalizeResourceRightsReviewInput({
      rightsStatus: "open_license",
      sourceUrl: " https://example.com/original ",
      originalCreator: " Original Author ",
      rightsVerified: true
    }),
    {
      rightsStatus: "open_license",
      sourceUrl: "https://example.com/original",
      originalCreator: "Original Author",
      rightsVerified: true
    }
  );

  assert.throws(
    () => rights.normalizeResourceRightsReviewInput({
      rightsStatus: "external",
      sourceUrl: "",
      rightsVerified: true
    }),
    /SOURCE_URL_REQUIRED/
  );
  assert.throws(
    () => rights.normalizeResourceRightsReviewInput({
      rightsStatus: "licensed",
      sourceUrl: "javascript:alert(1)",
      rightsVerified: true
    }),
    /SOURCE_URL_INVALID/
  );
  assert.throws(
    () => rights.normalizeResourceRightsReviewInput({
      rightsStatus: "public_domain",
      sourceUrl: "https://example.com/source",
      rightsVerified: false
    }),
    /VERIFICATION_REQUIRED/
  );
});

test("R1.10 owned content may omit external source but still requires reviewer verification", () => {
  assert.deepEqual(
    rights.normalizeResourceRightsReviewInput({
      rightsStatus: "owned",
      sourceUrl: null,
      originalCreator: null,
      rightsVerified: true
    }),
    {
      rightsStatus: "owned",
      sourceUrl: null,
      originalCreator: null,
      rightsVerified: true
    }
  );
  assert.equal(rights.rightsStatusNeedsExternalSource("owned"), false);
  assert.equal(rights.rightsStatusNeedsExternalSource("permission_received"), true);
});

test("R1.10 published metadata evaluator surfaces missing rights invariants", () => {
  assert.deepEqual(
    rights.evaluatePublishedRightsMetadata({
      rightsStatus: "external",
      sourceUrl: null,
      originalCreator: null,
      lastVerifiedAt: null
    }),
    ["source_url_required", "verification_required"]
  );
  assert.deepEqual(
    rights.evaluatePublishedRightsMetadata({
      rightsStatus: "licensed",
      sourceUrl: "https://example.com/license-source",
      originalCreator: "Creator",
      lastVerifiedAt: "2026-08-11T00:00:00Z"
    }),
    []
  );
});

test("R1.10 migration makes publication rights-complete and keeps review RPC server-only", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608110009_r1_rights_attribution.sql", import.meta.url),
    "utf8"
  );
  assert.match(migration, /resources_published_rights_metadata_complete/);
  assert.match(migration, /status <> 'published'/);
  assert.match(migration, /last_verified_at is not null/);
  assert.match(migration, /rights_status = 'owned'/);
  assert.match(migration, /source_url ~\* '\^https\?:\/\/'/);
  assert.match(migration, /review_resource_submission_with_rights/);
  assert.match(migration, /resource_review_rights_required/);
  assert.match(migration, /resource_review_rights_verification_required/);
  assert.match(migration, /for update/i);
  assert.match(migration, /last_verified_at = case when v_after = 'published' then v_verified_at/);
  assert.match(migration, /revoke all on function public\.review_resource_submission_with_rights[\s\S]*anon, authenticated/);
  assert.match(migration, /grant execute on function public\.review_resource_submission_with_rights[\s\S]*to service_role/);
});

test("R1.10 review API allows rights fields but not reviewer or verification timestamp mass assignment", () => {
  const route = fs.readFileSync(
    new URL("../src/app/api/knowledge/reviews/[submissionId]/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(route, /requireRequestPermission\(request, "knowledge\.review"\)/);
  assert.match(route, /reviewerUserId = authorized\.session\.userId/);
  for (const field of ["rightsStatus", "sourceUrl", "originalCreator", "rightsVerified"]) {
    assert.match(route, new RegExp(`"${field}"`));
  }
  assert.doesNotMatch(route, /"lastVerifiedAt"|"last_verified_at"|"reviewerUserId"|"publishedAt"/);
  assert.match(route, /input\.rights/);
});

test("R1.10 reviewer UI surfaces missing-rights workflow and published detail surfaces attribution", () => {
  const reviewPage = fs.readFileSync(
    new URL("../src/app/library/review/page.tsx", import.meta.url),
    "utf8"
  );
  const reviewControl = fs.readFileSync(
    new URL("../src/knowledge/components/resource-review-control.tsx", import.meta.url),
    "utf8"
  );
  const detail = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/page.tsx", import.meta.url),
    "utf8"
  );
  assert.match(reviewPage, /initialRightsStatus=\{submission\.rightsStatus\}/);
  assert.match(reviewPage, /initialSourceUrl=\{submission\.sourceUrl\}/);
  assert.match(reviewControl, /RESOURCE_RIGHTS_STATUSES\.map/);
  assert.match(reviewControl, /rightsStatusNeedsExternalSource/);
  assert.match(reviewControl, /rightsVerified/);
  assert.match(detail, /getResourceRightsCopy/);
  assert.match(detail, /resource\.lastVerifiedAt/);
  assert.match(detail, /resource\.originalCreator/);
  assert.match(detail, /resource\.sourceUrl/);
});

test("R1.10 has a fresh-database proof and explicitly defers Knowledge Analytics", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/r1.10-rights-proof.yml", import.meta.url),
    "utf8"
  );
  const docs = fs.readFileSync(
    new URL("../docs/r1.10-rights-attribution.md", import.meta.url),
    "utf8"
  );
  assert.match(workflow, /Replay migrations from empty state/);
  assert.match(workflow, /scripts\/resource-rights-verify\.sql/);
  assert.match(docs, /R1\.11/);
  assert.match(docs, /deferred/i);
  assert.match(docs, /not legal adjudication/i);
});
