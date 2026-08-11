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

function loadRightsDomain(resource) {
  const mod = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource-rights.ts"))(
    mod,
    mod.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      throw new Error(`unexpected rights dependency: ${specifier}`);
    }
  );
  return mod.exports;
}

function loadSubmissionDomain(resource, rights) {
  const mod = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource-submission.ts"))(
    mod,
    mod.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      if (specifier === "./resource-rights") return rights;
      throw new Error(`unexpected submission dependency: ${specifier}`);
    }
  );
  return mod.exports;
}

function loadManagementDomain() {
  const resource = loadResourceDomain();
  const rights = loadRightsDomain(resource);
  const submission = loadSubmissionDomain(resource, rights);
  const mod = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource-management.ts"))(
    mod,
    mod.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      if (specifier === "./resource-rights") return rights;
      if (specifier === "./resource-submission") return submission;
      throw new Error(`unexpected management dependency: ${specifier}`);
    }
  );
  return mod.exports;
}

const management = loadManagementDomain();
const categoryId = "44444444-4444-4444-8444-444444444444";
const tagId = "55555555-5555-4555-8555-555555555555";

test("R1 MVP resource management normalizes only rights-complete published metadata", () => {
  assert.deepEqual(
    management.normalizeResourceManagementInput({
      type: "guide",
      title: " Managed Guide ",
      description: " Description ",
      sourceUrl: " https://example.com/guide ",
      originalCreator: " Creator ",
      coverUrl: " https://example.com/cover.png ",
      categoryId,
      language: " en ",
      rightsStatus: "open_license",
      visibility: "members",
      tagIds: [tagId, tagId],
      rightsVerified: true
    }),
    {
      type: "guide",
      title: "Managed Guide",
      description: "Description",
      sourceUrl: "https://example.com/guide",
      originalCreator: "Creator",
      coverUrl: "https://example.com/cover.png",
      categoryId,
      language: "en",
      rightsStatus: "open_license",
      visibility: "members",
      tagIds: [tagId],
      rightsVerified: true
    }
  );

  assert.throws(
    () => management.normalizeResourceManagementInput({
      type: "guide",
      title: "Missing verification",
      language: "en",
      rightsStatus: "external",
      sourceUrl: "https://example.com",
      visibility: "members",
      rightsVerified: false
    }),
    /VERIFICATION_REQUIRED/
  );
  assert.throws(
    () => management.normalizeResourceManagementInput({
      type: "guide",
      title: "Reviewer visibility",
      language: "en",
      rightsStatus: "owned",
      visibility: "reviewers",
      rightsVerified: true
    }),
    /VISIBILITY_INVALID/
  );
});

test("R1 MVP category input is deterministic and archive input is boolean-only", () => {
  assert.deepEqual(
    management.normalizeResourceCategoryInput({
      slug: " Risk-Management ",
      name: " Risk Management ",
      description: " Core taxonomy "
    }),
    { slug: "risk-management", name: "Risk Management", description: "Core taxonomy" }
  );
  assert.throws(
    () => management.normalizeResourceCategoryInput({ slug: "bad slug", name: "Bad" }),
    /SLUG_INVALID/
  );
  assert.equal(management.normalizeCategoryArchiveInput({ archived: true }), true);
  assert.throws(() => management.normalizeCategoryArchiveInput({ archived: "true" }), /ARCHIVE_INVALID/);
});

test("R1 MVP admin APIs derive actor identity and require admin.system", () => {
  const guard = fs.readFileSync(new URL("../src/app/api/knowledge/manage/_authorization.ts", import.meta.url), "utf8");
  const resourceRoute = fs.readFileSync(new URL("../src/app/api/knowledge/manage/resources/[resourceId]/route.ts", import.meta.url), "utf8");
  const categoryRoute = fs.readFileSync(new URL("../src/app/api/knowledge/manage/categories/route.ts", import.meta.url), "utf8");
  const categoryUpdateRoute = fs.readFileSync(new URL("../src/app/api/knowledge/manage/categories/[categoryId]/route.ts", import.meta.url), "utf8");

  assert.match(guard, /requireRequestPermission\(request, "admin\.system"\)/);
  assert.match(guard, /isTrustedMutationOrigin/);
  assert.match(guard, /resolveMembershipAccess/);
  assert.match(guard, /rateLimit/);
  assert.match(guard, /authorized\.session\.userId/);
  assert.doesNotMatch(resourceRoute, /"actorUserId"|"createdByUserId"|"publishedAt"|"lastVerifiedAt"/);
  assert.match(resourceRoute, /normalizeResourceManagementInput/);
  assert.match(categoryRoute, /normalizeResourceCategoryInput/);
  assert.match(categoryUpdateRoute, /normalizeCategoryArchiveInput/);
});

test("R1 MVP migration keeps catalog RPCs service-role-only and audit logged", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608120001_r1_mvp_admin_management.sql", import.meta.url),
    "utf8"
  );
  assert.match(migration, /add column archived_at timestamptz/);
  assert.match(migration, /resources_require_active_category/);
  assert.match(migration, /update_published_resource_metadata/);
  assert.match(migration, /status = 'published'/);
  assert.match(migration, /for update/i);
  assert.match(migration, /resource_management_private_pdf_conflict/);
  assert.match(migration, /knowledge\.resource\.metadata_updated/);
  assert.match(migration, /knowledge\.category\.created/);
  assert.match(migration, /knowledge\.category\.updated/);
  assert.match(migration, /knowledge\.category\.archived/);
  assert.match(migration, /knowledge\.category\.unarchived/);
  assert.match(migration, /revoke all on function public\.update_published_resource_metadata[\s\S]*anon, authenticated/);
  assert.match(migration, /grant execute on function public\.update_published_resource_metadata[\s\S]*to service_role/);
});

test("R1 MVP Admin UI is permission-gated and archived taxonomy is excluded from member submission", () => {
  const page = fs.readFileSync(new URL("../src/app/library/manage/page.tsx", import.meta.url), "utf8");
  const reviewPage = fs.readFileSync(new URL("../src/app/library/review/page.tsx", import.meta.url), "utf8");
  const submissions = fs.readFileSync(new URL("../src/infrastructure/supabase/resource-submissions.ts", import.meta.url), "utf8");

  assert.match(page, /loadSubmissionPageContext\("admin\.system"\)/);
  assert.match(page, /ResourceManagementEditor/);
  assert.match(page, /CategoryManagementEditor/);
  assert.match(reviewPage, /hasPermission\(context\.permissions, "admin\.system"\)/);
  assert.match(reviewPage, /href="\/library\/manage"/);
  assert.match(submissions, /from\("resource_categories"\)[\s\S]*is\("archived_at", null\)/);
});

test("R1 MVP has a dedicated database adversarial proof", () => {
  const proof = fs.readFileSync(new URL("../scripts/r1-mvp-admin-verify.sql", import.meta.url), "utf8");
  assert.match(proof, /browser execute grant detected/);
  assert.match(proof, /immutable publication fields mismatch/);
  assert.match(proof, /archived category reassignment unexpectedly succeeded/);
  assert.match(proof, /private PDF type conflict unexpectedly succeeded/);
  assert.match(proof, /resource update audit trail missing/);
  assert.match(proof, /category audit trail missing/);
});
