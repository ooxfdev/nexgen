import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadTypescriptModule(path, localRequire = () => {
  throw new Error("Unexpected runtime dependency");
}) {
  const source = fs.readFileSync(new URL(path, import.meta.url), "utf8");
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
    localRequire
  );
  return cjsModule.exports;
}

const resourceDomain = loadTypescriptModule("../src/knowledge/domain/resource.ts");
const resourceAccess = loadTypescriptModule(
  "../src/knowledge/application/resource-access.ts",
  (specifier) => {
    if (specifier === "@/core/permissions/engine") {
      return {
        hasPermission(permissions, permission) {
          return permissions.includes(permission);
        }
      };
    }
    throw new Error(`Unexpected resource-access dependency: ${specifier}`);
  }
);

const {
  RESOURCE_TYPES,
  RESOURCE_RIGHTS_STATUSES,
  validateResourceInput
} = resourceDomain;
const { canReadResource, canSubmitResource, canReviewResource } = resourceAccess;

const validInput = {
  type: "article",
  title: "Risk management reference",
  sourceUrl: "https://example.com/risk",
  language: "en",
  rightsStatus: "external",
  status: "published",
  visibility: "members"
};

test("R1.1 supports every roadmap resource type and constitution rights status", () => {
  assert.deepEqual(RESOURCE_TYPES, [
    "book",
    "pdf",
    "article",
    "video",
    "website",
    "research",
    "guide",
    "tool",
    "template"
  ]);
  assert.deepEqual(RESOURCE_RIGHTS_STATUSES, [
    "external",
    "owned",
    "licensed",
    "public_domain",
    "open_license",
    "permission_received"
  ]);
});

test("resource validation rejects unsupported types and incomplete external attribution", () => {
  assert.deepEqual(validateResourceInput(validInput), []);

  const invalid = validateResourceInput({
    ...validInput,
    type: "course",
    sourceUrl: null
  });
  assert.ok(invalid.includes("invalid_type"));
  assert.ok(invalid.includes("external_source_url_required"));
});

test("resource validation rejects malformed source and cover URLs", () => {
  const errors = validateResourceInput({
    ...validInput,
    sourceUrl: "javascript:alert(1)",
    coverUrl: "file:///tmp/cover.png"
  });
  assert.ok(errors.includes("invalid_source_url"));
  assert.ok(errors.includes("invalid_cover_url"));
});

test("published visibility is permission-aware and drafts remain reviewer-only", () => {
  assert.equal(
    canReadResource({ status: "published", visibility: "public" }, []),
    true
  );
  assert.equal(
    canReadResource({ status: "published", visibility: "members" }, []),
    false
  );
  assert.equal(
    canReadResource(
      { status: "published", visibility: "members" },
      ["knowledge.read"]
    ),
    true
  );
  assert.equal(
    canReadResource(
      { status: "draft", visibility: "members" },
      ["knowledge.read"]
    ),
    false
  );
  assert.equal(
    canReadResource(
      { status: "draft", visibility: "members" },
      ["knowledge.review"]
    ),
    true
  );
  assert.equal(
    canReadResource(
      { status: "published", visibility: "reviewers" },
      ["knowledge.read"]
    ),
    false
  );
});

test("submit and review operations use central knowledge permission keys", () => {
  assert.equal(canSubmitResource(["knowledge.submit"]), true);
  assert.equal(canSubmitResource(["knowledge.read"]), false);
  assert.equal(canReviewResource(["knowledge.review"]), true);
  assert.equal(canReviewResource(["knowledge.submit"]), false);
});

test("deleted resources are not readable even when otherwise visible", () => {
  assert.equal(
    canReadResource(
      {
        status: "published",
        visibility: "public",
        deletedAt: "2026-08-11T00:00:00.000Z"
      },
      ["knowledge.review"]
    ),
    false
  );
});

test("R1.1 migration creates normalized resource metadata with server-only browser access", () => {
  const migration = fs.readFileSync(
    new URL(
      "../supabase/migrations/202608110001_r1_resource_model.sql",
      import.meta.url
    ),
    "utf8"
  );

  for (const table of [
    "resources",
    "resource_categories",
    "resource_tags",
    "resource_tag_links"
  ]) {
    assert.match(migration, new RegExp(`create table public\\.${table}`));
    assert.match(
      migration,
      new RegExp(`alter table public\\.${table} enable row level security`)
    );
    assert.match(
      migration,
      new RegExp(`revoke all on table public\\.${table} from anon, authenticated`)
    );
  }

  assert.match(migration, /category_id uuid references public\.resource_categories/);
  assert.match(migration, /tag_id uuid not null references public\.resource_tags/);
  assert.match(migration, /created_by_user_id uuid references public\.users/);
  assert.match(migration, /last_verified_at timestamptz/);
});
