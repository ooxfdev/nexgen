import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadFavoriteQuery() {
  const source = fs.readFileSync(
    new URL("../src/knowledge/application/favorite-query.ts", import.meta.url),
    "utf8"
  );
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
    () => {
      throw new Error("favorite query must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

const favoriteQuery = loadFavoriteQuery();

const resources = [
  { id: "resource-a" },
  { id: "resource-b" },
  { id: "resource-c" }
];

const favorites = [
  { resourceId: "resource-b", favoritedAt: "2026-08-11T00:00:00.000Z" },
  { resourceId: "resource-c", favoritedAt: "2026-08-11T01:00:00.000Z" }
];

test("Favorites are presence-based and filter only matching visible Library resources", () => {
  assert.deepEqual(
    favoriteQuery.filterResourcesByFavorites(resources, favorites, true).map((item) => item.id),
    ["resource-b", "resource-c"]
  );
  assert.deepEqual(
    favoriteQuery.filterResourcesByFavorites(resources, favorites, false).map((item) => item.id),
    ["resource-a", "resource-b", "resource-c"]
  );
  assert.deepEqual(
    [...favoriteQuery.favoriteResourceIdSet(favorites)],
    ["resource-b", "resource-c"]
  );
});

test("R1.6 migration creates private user-scoped Favorite state without a status enum", () => {
  const migration = fs.readFileSync(
    new URL(
      "../supabase/migrations/202608110005_r1_favorites.sql",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(migration, /create table public\.resource_favorites/i);
  assert.match(migration, /primary key \(user_id, resource_id\)/i);
  assert.match(migration, /favorited_at timestamptz not null default now\(\)/i);
  assert.match(migration, /resource_favorites_user_idx/i);
  assert.match(migration, /enable row level security/i);
  assert.match(
    migration,
    /revoke all on table public\.resource_favorites from anon, authenticated/i
  );
  assert.doesNotMatch(migration, /create\s+policy/i);
  assert.doesNotMatch(migration, /status\s+text/i);
});

test("migration replay executes an explicit Favorites privacy proof", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8"
  );
  const verification = fs.readFileSync(
    new URL("../scripts/favorites-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(workflow, /Verify Favorites privacy boundary/);
  assert.match(workflow, /scripts\/favorites-verify\.sql/);
  assert.match(verification, /RLS is not enabled/);
  assert.match(verification, /browser table grants detected/);
  assert.match(verification, /browser RLS policy detected/);
  assert.match(verification, /composite primary key is missing/);
  assert.match(verification, /required columns are missing/);
  assert.match(verification, /'anon'::name = ANY\(roles\)/);
  assert.match(verification, /'authenticated'::name = ANY\(roles\)/);
});

test("Favorite mutation API derives ownership from the session and keeps unfavorite owner-scoped", () => {
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/resources/[resourceId]/favorite/route.ts",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(route, /isTrustedMutationOrigin\(request\.headers, request\.nextUrl\.origin\)/);
  assert.match(route, /requireRequestPermission\(request, "knowledge\.read"\)/);
  assert.match(route, /resolveMembershipAccess\(authorized\.session\)/);
  assert.match(route, /requestFingerprint\(request\.headers, "favorite"\)/);
  assert.match(route, /limit: 30/);
  assert.match(route, /userId = authorized\.session\.userId/);
  assert.match(route, /getPublishedLibraryResource\(resourceId\)/);
  assert.match(route, /unfavoriteUserResource\(userId, resourceId\)/);
  assert.ok(
    route.indexOf('action === "unfavorite"') <
      route.indexOf("getPublishedLibraryResource(resourceId)")
  );
  assert.doesNotMatch(route, /request\.json\(/);
  assert.doesNotMatch(route, /record\.userId|record\.resourceId/);
  assert.doesNotMatch(route, /console\.(log|error|warn)/);
});

test("Favorites persistence and application reads remain user-scoped and failure-isolated", () => {
  const adapter = fs.readFileSync(
    new URL("../src/infrastructure/supabase/favorites.ts", import.meta.url),
    "utf8"
  );
  const composition = fs.readFileSync(
    new URL("../src/app/library/_favorites-data.ts", import.meta.url),
    "utf8"
  );

  assert.match(adapter, /\.eq\("user_id", userId\)/);
  assert.match(adapter, /\.eq\("resource_id", resourceId\)/);
  assert.match(adapter, /user_id: input\.userId/);
  assert.match(adapter, /resource_id: input\.resourceId/);
  assert.match(adapter, /onConflict: "user_id,resource_id"/);
  assert.match(adapter, /ignoreDuplicates: true/);
  assert.match(composition, /knowledge\.favorite_read_failed/);
  assert.match(composition, /knowledge\.favorite_list_failed/);
  assert.match(composition, /return \{ data: null, available: false \}/);
  assert.match(composition, /return \{ data: \[\], available: false \}/);
});

test("Library exposes Favorites as a third personal view without replacing Read Later", () => {
  const page = fs.readFileSync(
    new URL("../src/app/library/page.tsx", import.meta.url),
    "utf8"
  );
  const card = fs.readFileSync(
    new URL("../src/knowledge/components/resource-card.tsx", import.meta.url),
    "utf8"
  );

  assert.match(page, /loadUserFavoriteStates\(context\.userId\)/);
  assert.match(page, /filterResourcesByFavorites/);
  assert.match(page, /favoriteResourceIdSet/);
  assert.match(page, /"favorites"/);
  assert.match(page, /favorite\.errorTitle/);
  assert.match(page, /favorite\.emptyTitle/);
  assert.match(page, /loadUserReadLaterStates\(context\.userId\)/);
  assert.match(page, /filterResourcesByReadLater/);
  assert.match(card, /favoriteLabel/);
  assert.match(card, /readLaterLabel/);
  assert.doesNotMatch(page, /<input\b/);
});

test("Resource detail exposes independent Favorite and Read Later controls with retry behavior", () => {
  const detail = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/page.tsx", import.meta.url),
    "utf8"
  );
  const control = fs.readFileSync(
    new URL("../src/knowledge/components/favorite-control.tsx", import.meta.url),
    "utf8"
  );

  assert.match(detail, /loadUserFavoriteState\(context\.userId, resource\.id\)/);
  assert.match(detail, /<FavoriteControl/);
  assert.match(detail, /<ReadLaterControl/);
  assert.match(control, /action === "favorite" \? "POST" : "DELETE"/);
  assert.match(control, /aria-pressed=\{favorited\}/);
  assert.match(control, /failedMutation/);
  assert.match(control, /router\.refresh\(\)/);
});

test("R1.6 does not introduce Collections persistence or collection mutation semantics", () => {
  const migration = fs.readFileSync(
    new URL(
      "../supabase/migrations/202608110005_r1_favorites.sql",
      import.meta.url
    ),
    "utf8"
  );
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/resources/[resourceId]/favorite/route.ts",
      import.meta.url
    ),
    "utf8"
  );

  assert.doesNotMatch(migration, /collection/i);
  assert.doesNotMatch(route, /collection/i);
});

test("recovery proof preserves Favorites privacy after recreate-from-empty", () => {
  const recovery = fs.readFileSync(
    new URL("../scripts/recovery-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(recovery, /resource_favorites/);
  assert.match(recovery, /Favorites RLS is not enabled/);
  assert.match(recovery, /browser roles retained % grants on Favorites/);
  assert.match(recovery, /browser Favorites RLS policy detected/);
});
