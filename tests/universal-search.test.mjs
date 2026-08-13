import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function transpile(path) {
  return ts.transpileModule(fs.readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;
}

function loadSearchContract() {
  const cjsModule = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/application/universal-search.ts"))(
    cjsModule,
    cjsModule.exports,
    () => {
      throw new Error("Universal Search contract must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

const search = loadSearchContract();

test("R1.9 search filters normalize only roadmap V1 types and bounded pagination", () => {
  assert.deepEqual(
    search.normalizeUniversalSearchFilters({
      q: "  risk management  ",
      type: "tool",
      category: "Risk-Management",
      tag: "RISK",
      page: "2"
    }),
    {
      query: "risk management",
      type: "tool",
      category: "risk-management",
      tag: "risk",
      page: 2
    }
  );

  assert.equal(search.normalizeUniversalSearchFilters({ type: "research" }).type, undefined);
  assert.equal(search.normalizeUniversalSearchFilters({ type: "guide" }).type, undefined);
  assert.equal(search.normalizeUniversalSearchFilters({ type: "template" }).type, undefined);
  assert.equal(search.normalizeUniversalSearchFilters({ page: "0" }).page, 1);
  assert.equal(search.normalizeUniversalSearchFilters({ page: "999999" }).page, 10000);
  assert.equal(search.normalizeUniversalSearchFilters({ category: "../secret" }).category, undefined);
  assert.equal(search.normalizeUniversalSearchFilters({ q: ["forged"] }).query, undefined);
  assert.equal(search.normalizeUniversalSearchFilters({ q: "x".repeat(200) }).query.length, 120);
});

test("R1.9 migration owns permission-safe server pagination and browser grant boundary", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608110008_r1_universal_search.sql", import.meta.url),
    "utf8"
  );

  assert.match(migration, /resources_universal_search_fts_idx/);
  assert.match(migration, /using gin/i);
  assert.match(migration, /search_published_resources_v1/);
  assert.match(migration, /list_universal_search_facets_v1/);
  assert.match(migration, /security definer/gi);
  assert.match(migration, /status = 'published'/);
  assert.match(migration, /visibility in \('public', 'members'\)/);
  assert.match(migration, /deleted_at is null/);
  for (const type of ["book", "pdf", "video", "article", "website", "tool"]) {
    assert.match(migration, new RegExp(`'${type}'`));
  }
  assert.match(migration, /least\(50, greatest\(1, coalesce\(p_page_size, 18\)\)\)/);
  assert.match(migration, /revoke all on function public\.search_published_resources_v1[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.search_published_resources_v1[\s\S]*to service_role/i);
  assert.doesNotMatch(migration, /'createdByUserId'|'reviewNote'|'submittedAt'|'reviewedByUserId'/);
});

test("R1.9 Supabase adapter uses the authoritative search RPC and validates minimal result DTOs", () => {
  const adapter = fs.readFileSync(
    new URL("../src/infrastructure/supabase/universal-search.ts", import.meta.url),
    "utf8"
  );
  assert.match(adapter, /\.rpc\("search_published_resources_v1"/);
  assert.match(adapter, /\.rpc\("list_universal_search_facets_v1"/);
  assert.match(adapter, /UNIVERSAL_SEARCH_INVALID_RESPONSE/);
  assert.match(adapter, /isUniversalSearchType/);
  assert.doesNotMatch(adapter, /createdByUserId|reviewNote|reviewedByUserId|submittedAt|rightsStatus/);
});

test("R1.9 UI requires Knowledge access, rate-limits search, paginates, and reuses ResourceCard", () => {
  const page = fs.readFileSync(new URL("../src/app/search/page.tsx", import.meta.url), "utf8");
  const context = fs.readFileSync(new URL("../src/app/_knowledge-context.ts", import.meta.url), "utf8");
  const card = fs.readFileSync(new URL("../src/knowledge/components/resource-card.tsx", import.meta.url), "utf8");
  const shell = fs.readFileSync(new URL("../src/core/ui/app-shell.tsx", import.meta.url), "utf8");

  assert.match(context, /requireActivePageAccess/);
  assert.match(context, /requirePermission\(permissions, "knowledge\.read"\)/);
  assert.match(page, /loadKnowledgePageContext/);
  assert.match(page, /rateLimit\(/);
  assert.match(page, /searchPublishedResources/);
  assert.match(page, /listUniversalSearchFacets/);
  assert.match(page, /<Pagination/);
  assert.match(page, /<ResourceCard/);
  assert.doesNotMatch(page, /listPublishedLibraryResources/);
  assert.doesNotMatch(card, /LibraryResource/);
  assert.match(shell, /href="\/search"/);
});

test("R1.9 includes loading, error, documentation, and fresh-Supabase privacy proof", () => {
  for (const file of ["../src/app/search/loading.tsx", "../src/app/search/error.tsx"]) {
    assert.equal(fs.existsSync(new URL(file, import.meta.url)), true);
  }

  const workflow = fs.readFileSync(
    new URL("../.github/workflows/r1.9-search-proof.yml", import.meta.url),
    "utf8"
  );
  const proof = fs.readFileSync(
    new URL("../scripts/universal-search-verify.sql", import.meta.url),
    "utf8"
  );
  const docs = fs.readFileSync(
    new URL("../docs/r1.9-universal-search.md", import.meta.url),
    "utf8"
  );

  assert.match(workflow, /Replay migrations from empty state/);
  assert.match(workflow, /Verify Universal Search privacy and pagination boundary/);
  assert.match(proof, /browser function execute grant detected/);
  assert.match(proof, /private\/internal Resource metadata leaked/);
  assert.match(proof, /pagination returned duplicate resource/);
  assert.match(proof, /reviewer-only category leaked into facets/);
  assert.match(docs, /R1\.11/);
  assert.match(docs, /R2/);
  assert.match(docs, /R0\.3/);
});
