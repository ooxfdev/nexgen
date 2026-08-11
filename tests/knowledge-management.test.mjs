import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");

function transpile(path) {
  return ts.transpileModule(read(path), {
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

function loadManagementDomain() {
  const resource = loadResourceDomain();
  const mod = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/knowledge-management.ts"))(
    mod,
    mod.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      throw new Error(`unexpected dependency: ${specifier}`);
    }
  );
  return mod.exports;
}

const management = loadManagementDomain();
const resourceId = "11111111-1111-4111-8111-111111111111";
const categoryId = "22222222-2222-4222-8222-222222222222";
const tagId = "33333333-3333-4333-8333-333333333333";

test("R1 exit Resource management accepts bounded metadata and rejects identity or workflow escalation", () => {
  assert.deepEqual(
    management.normalizeKnowledgeManagementInput({
      type: "article",
      title: "Managed Resource",
      description: "Curated metadata",
      sourceUrl: "https://example.com/resource",
      originalCreator: "Publisher",
      coverUrl: null,
      categoryId,
      language: "en",
      rightsStatus: "external",
      visibility: "members",
      status: "published",
      lastVerifiedAt: null,
      tagIds: [tagId, tagId]
    }),
    {
      type: "article",
      title: "Managed Resource",
      description: "Curated metadata",
      sourceUrl: "https://example.com/resource",
      originalCreator: "Publisher",
      coverUrl: null,
      categoryId,
      language: "en",
      rightsStatus: "external",
      visibility: "members",
      status: "published",
      lastVerifiedAt: null,
      tagIds: [tagId]
    }
  );

  assert.throws(() => management.normalizeKnowledgeManagementInput({
    type: "article", title: "Escalate", description: null, sourceUrl: "https://example.com",
    originalCreator: null, coverUrl: null, categoryId: null, language: "en", rightsStatus: "external",
    visibility: "reviewers", status: "pending_review", lastVerifiedAt: null, tagIds: []
  }), /invalid_resource/);

  assert.throws(() => management.normalizeKnowledgeManagementInput({
    type: "article", title: "Spoof", description: null, sourceUrl: "https://example.com",
    originalCreator: null, coverUrl: null, categoryId: null, language: "en", rightsStatus: "external",
    visibility: "members", status: "published", lastVerifiedAt: null, tagIds: [], actorUserId: resourceId
  }), /invalid_resource/);
});

test("R1 exit Category management validates normalized slugs and rejects extra fields", () => {
  assert.deepEqual(
    management.normalizeCategoryInput({ slug: "risk-management", name: "Risk Management", description: "Risk controls" }),
    { slug: "risk-management", name: "Risk Management", description: "Risk controls" }
  );
  assert.throws(() => management.normalizeCategoryInput({ slug: "Bad Slug", name: "Bad", description: null }), /invalid_category/);
  assert.throws(() => management.normalizeCategoryInput({ slug: "risk", name: "Risk", description: null, actorUserId: resourceId }), /invalid_category/);
});

test("R1 exit management routes derive reviewer identity and keep mutation guards", () => {
  const resourceRoute = read("../src/app/api/knowledge/resources/[resourceId]/manage/route.ts");
  const categoryCreate = read("../src/app/api/knowledge/categories/route.ts");
  const categoryUpdate = read("../src/app/api/knowledge/categories/[categoryId]/route.ts");
  for (const source of [resourceRoute, categoryCreate, categoryUpdate]) {
    assert.match(source, /requireRequestPermission\(request, "knowledge\.review"\)/);
    assert.match(source, /isTrustedMutationOrigin/);
    assert.match(source, /resolveMembershipAccess/);
    assert.match(source, /authorized\.session\.userId/);
    assert.doesNotMatch(source, /record\.actorUserId|input\.actorUserId|record\.reviewerUserId/);
  }
});

test("R1 exit management surface is reviewer-gated and linked from review queue", () => {
  const page = read("../src/app/library/review/manage/page.tsx");
  const review = read("../src/app/library/review/page.tsx");
  assert.match(page, /loadSubmissionPageContext\("knowledge\.review"\)/);
  assert.match(page, /listManagedResources/);
  assert.match(page, /listManagedCategories/);
  assert.match(review, /href="\/library\/review\/manage"/);
});

test("R1 exit migration keeps management RPCs server-only and audited", () => {
  const migration = read("../supabase/migrations/202608120001_r1_exit_management.sql");
  assert.match(migration, /security definer/gi);
  assert.match(migration, /revoke all on function public\.manage_resource_metadata[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.manage_resource_metadata[\s\S]*to service_role/i);
  assert.match(migration, /p_status not in \('published'::public\.resource_status, 'archived'::public\.resource_status\)/);
  assert.match(migration, /knowledge\.resource\.metadata_updated/);
  assert.match(migration, /knowledge\.category\.created/);
  assert.match(migration, /knowledge\.category\.updated/);
  assert.match(migration, /before_data, after_data/);
});
