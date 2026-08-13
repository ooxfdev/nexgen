import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadLibraryQuery() {
  const source = fs.readFileSync(
    new URL("../src/knowledge/application/library-query.ts", import.meta.url),
    "utf8"
  );
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;

  const cjsModule = { exports: {} };
  const localRequire = (specifier) => {
    if (specifier === "@/knowledge/domain/resource") {
      return {
        RESOURCE_TYPES: [
          "book",
          "pdf",
          "article",
          "video",
          "website",
          "research",
          "guide",
          "tool",
          "template"
        ]
      };
    }
    throw new Error(`Unexpected library-query dependency: ${specifier}`);
  };

  new Function("module", "exports", "require", transpiled)(
    cjsModule,
    cjsModule.exports,
    localRequire
  );
  return cjsModule.exports;
}

const { normalizeLibraryFilters, getLibraryFacets, filterAndSortLibrary } =
  loadLibraryQuery();

function resource(overrides) {
  return {
    id: overrides.id,
    type: overrides.type ?? "article",
    title: overrides.title,
    description: overrides.description ?? null,
    sourceUrl: "https://example.com/resource",
    originalCreator: overrides.originalCreator ?? null,
    coverUrl: null,
    categoryId: null,
    language: "en",
    rightsStatus: "external",
    status: "published",
    visibility: "members",
    lastVerifiedAt: overrides.lastVerifiedAt ?? null,
    createdByUserId: null,
    publishedAt: overrides.publishedAt ?? null,
    createdAt: overrides.createdAt ?? "2026-08-01T00:00:00.000Z",
    updatedAt: overrides.createdAt ?? "2026-08-01T00:00:00.000Z",
    deletedAt: null,
    category: overrides.category ?? null,
    tags: overrides.tags ?? []
  };
}

const catalog = [
  resource({
    id: "a",
    type: "book",
    title: "Trading Psychology",
    originalCreator: "A. Mentor",
    category: { slug: "psychology", name: "Psychology" },
    tags: [{ slug: "discipline", name: "Discipline" }],
    publishedAt: "2026-08-01T00:00:00.000Z",
    lastVerifiedAt: "2026-08-03T00:00:00.000Z"
  }),
  resource({
    id: "b",
    type: "research",
    title: "Market Structure Notes",
    description: "Research on auction behavior",
    category: { slug: "market-structure", name: "Market Structure" },
    tags: [{ slug: "auction", name: "Auction" }],
    publishedAt: "2026-08-09T00:00:00.000Z",
    lastVerifiedAt: "2026-08-02T00:00:00.000Z"
  }),
  resource({
    id: "c",
    type: "tool",
    title: "Position Calculator",
    category: { slug: "risk", name: "Risk" },
    tags: [{ slug: "position-sizing", name: "Position Sizing" }],
    publishedAt: "2026-08-05T00:00:00.000Z",
    lastVerifiedAt: "2026-08-10T00:00:00.000Z"
  })
];

test("normalizes supported filters and ignores invalid enum values", () => {
  assert.deepEqual(
    normalizeLibraryFilters({ type: "research", sort: "title", query: "  auction " }),
    { query: "auction", type: "research", category: undefined, tag: undefined, sort: "title" }
  );
  assert.equal(normalizeLibraryFilters({ type: "unknown", sort: "bad" }).type, undefined);
  assert.equal(normalizeLibraryFilters({ type: "unknown", sort: "bad" }).sort, "newest");
});

test("search spans title, description, creator, category and tags", () => {
  assert.deepEqual(
    filterAndSortLibrary(catalog, { query: "auction", sort: "newest" }).map((item) => item.id),
    ["b"]
  );
  assert.deepEqual(
    filterAndSortLibrary(catalog, { query: "mentor", sort: "newest" }).map((item) => item.id),
    ["a"]
  );
  assert.deepEqual(
    filterAndSortLibrary(catalog, { query: "position sizing", sort: "newest" }).map((item) => item.id),
    ["c"]
  );
});

test("type, category and tag filters compose", () => {
  assert.deepEqual(
    filterAndSortLibrary(catalog, {
      type: "research",
      category: "market-structure",
      tag: "auction",
      sort: "newest"
    }).map((item) => item.id),
    ["b"]
  );
  assert.equal(
    filterAndSortLibrary(catalog, {
      type: "book",
      category: "market-structure",
      sort: "newest"
    }).length,
    0
  );
});

test("sorts by newest, title and verification recency", () => {
  assert.deepEqual(
    filterAndSortLibrary(catalog, { sort: "newest" }).map((item) => item.id),
    ["b", "c", "a"]
  );
  assert.deepEqual(
    filterAndSortLibrary(catalog, { sort: "title" }).map((item) => item.id),
    ["b", "c", "a"]
  );
  assert.deepEqual(
    filterAndSortLibrary(catalog, { sort: "verified" }).map((item) => item.id),
    ["c", "a", "b"]
  );
});

test("facets are deduplicated and sorted", () => {
  const facets = getLibraryFacets([...catalog, catalog[0]]);
  assert.deepEqual(facets.categories.map((item) => item.slug), [
    "market-structure",
    "psychology",
    "risk"
  ]);
  assert.deepEqual(facets.tags.map((item) => item.slug), [
    "auction",
    "discipline",
    "position-sizing"
  ]);
});

test("Library route implements required R1.2 states and shared primitives", () => {
  const page = fs.readFileSync(new URL("../src/app/library/page.tsx", import.meta.url), "utf8");
  const loading = fs.readFileSync(new URL("../src/app/library/loading.tsx", import.meta.url), "utf8");
  const error = fs.readFileSync(new URL("../src/app/library/error.tsx", import.meta.url), "utf8");
  const card = fs.readFileSync(new URL("../src/knowledge/components/resource-card.tsx", import.meta.url), "utf8");

  assert.match(page, /ResourceCard/);
  assert.match(page, /EmptyState/);
  assert.match(page, /noResultsTitle/);
  assert.match(page, /activeNav="library"/);
  assert.match(loading, /Skeleton/);
  assert.match(error, /ErrorState/);
  assert.match(card, /coverUrl/);
  assert.match(card, /resource\.tags/);
});

test("server Library adapter only returns publishable non-deleted resources", () => {
  const adapter = fs.readFileSync(new URL("../src/app/library/_data.ts", import.meta.url), "utf8");
  const context = fs.readFileSync(new URL("../src/app/library/_context.ts", import.meta.url), "utf8");
  const knowledgeContext = fs.readFileSync(new URL("../src/app/_knowledge-context.ts", import.meta.url), "utf8");

  assert.match(adapter, /createAdminSupabaseClient/);
  assert.match(adapter, /\.eq\("status", "published"\)/);
  assert.match(adapter, /\.in\("visibility", \["public", "members"\]\)/);
  assert.match(adapter, /\.is\("deleted_at", null\)/);
  assert.match(context, /loadKnowledgePageContext as loadLibraryPageContext/);
  assert.match(knowledgeContext, /requireActivePageAccess/);
  assert.match(knowledgeContext, /requirePermission\(permissions, "knowledge\.read"\)/);
});
