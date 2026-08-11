import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadCollectionDomain() {
  const source = fs.readFileSync(
    new URL("../src/knowledge/domain/collection.ts", import.meta.url),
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
      throw new Error("collection domain must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

const domain = loadCollectionDomain();

test("R1.7 exposes exactly private, unlisted, and public Collection visibility", () => {
  assert.deepEqual([...domain.COLLECTION_VISIBILITIES], ["private", "unlisted", "public"]);
  for (const visibility of domain.COLLECTION_VISIBILITIES) {
    assert.equal(domain.isCollectionVisibility(visibility), true);
  }
  assert.equal(domain.isCollectionVisibility("members"), false);
  assert.equal(domain.isCollectionVisibility("shared"), false);
});

test("Collection input normalization trims content and enforces bounded fields", () => {
  assert.deepEqual(
    domain.normalizeCollectionInput({
      title: "  Gold Research  ",
      description: "  London-session notes  ",
      visibility: "private"
    }),
    {
      title: "Gold Research",
      description: "London-session notes",
      visibility: "private"
    }
  );

  assert.deepEqual(
    domain.normalizeCollectionInput({
      title: "Risk Management",
      description: "   ",
      visibility: "unlisted"
    }),
    {
      title: "Risk Management",
      description: null,
      visibility: "unlisted"
    }
  );

  assert.throws(
    () => domain.normalizeCollectionInput({ title: " ", visibility: "private" }),
    /COLLECTION_TITLE_INVALID/
  );
  assert.throws(
    () => domain.normalizeCollectionInput({ title: "a".repeat(121), visibility: "private" }),
    /COLLECTION_TITLE_INVALID/
  );
  assert.throws(
    () =>
      domain.normalizeCollectionInput({
        title: "Valid",
        description: "a".repeat(1001),
        visibility: "private"
      }),
    /COLLECTION_DESCRIPTION_INVALID/
  );
  assert.throws(
    () => domain.normalizeCollectionInput({ title: "Valid", visibility: "members" }),
    /COLLECTION_VISIBILITY_INVALID/
  );
});

test("Collection visibility keeps private owner-only while unlisted/public are member-shareable", () => {
  const owner = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";

  assert.equal(domain.canReadCollection({ userId: owner, visibility: "private" }, owner), true);
  assert.equal(domain.canReadCollection({ userId: owner, visibility: "private" }, other), false);
  assert.equal(domain.canReadCollection({ userId: owner, visibility: "unlisted" }, other), true);
  assert.equal(domain.canReadCollection({ userId: owner, visibility: "public" }, other), true);
});

test("Collection route identifiers accept canonical generated UUID shapes only", () => {
  assert.equal(domain.isCanonicalUuid("11111111-1111-4111-8111-111111111111"), true);
  assert.equal(domain.isCanonicalUuid("11111111-1111-6111-8111-111111111111"), false);
  assert.equal(domain.isCanonicalUuid("not-a-uuid"), false);
  assert.equal(domain.isCanonicalUuid("11111111111141118111111111111111"), false);
});

test("R1.7 migration creates owner Collections and many-to-many Resource membership privately", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608110006_r1_collections.sql", import.meta.url),
    "utf8"
  );

  assert.match(migration, /create table public\.resource_collections/i);
  assert.match(migration, /user_id uuid not null references public\.users\(id\) on delete cascade/i);
  assert.match(migration, /visibility text not null default 'private'/i);
  for (const visibility of ["private", "unlisted", "public"]) {
    assert.match(migration, new RegExp(`'${visibility}'`));
  }
  assert.match(migration, /create table public\.resource_collection_items/i);
  assert.match(migration, /primary key \(collection_id, resource_id\)/i);
  assert.match(migration, /resource_id uuid not null references public\.resources\(id\) on delete cascade/i);
  assert.match(migration, /resource_collections_set_updated_at/i);
  assert.match(migration, /resource_collection_items_touch_collection/i);
  assert.match(migration, /alter table public\.resource_collections enable row level security/i);
  assert.match(migration, /alter table public\.resource_collection_items enable row level security/i);
  assert.match(migration, /revoke all on table public\.resource_collections from anon, authenticated/i);
  assert.match(migration, /revoke all on table public\.resource_collection_items from anon, authenticated/i);
  assert.doesNotMatch(migration, /create\s+policy/i);
});

test("migration replay executes an explicit Collections privacy proof", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8"
  );
  const verification = fs.readFileSync(
    new URL("../scripts/collections-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(workflow, /Verify Collections privacy boundary/);
  assert.match(workflow, /scripts\/collections-verify\.sql/);
  assert.match(verification, /RLS is not enabled on both tables/);
  assert.match(verification, /browser table grants detected/);
  assert.match(verification, /browser RLS policy detected/);
  assert.match(verification, /visibility constraint is incomplete/);
  assert.match(verification, /collection item composite primary key is missing/);
  assert.match(verification, /timestamp maintenance triggers are incomplete/);
});

test("Collection create API derives owner from session and blocks mass assignment", () => {
  const route = fs.readFileSync(
    new URL("../src/app/api/knowledge/collections/route.ts", import.meta.url),
    "utf8"
  );

  assert.match(route, /isTrustedMutationOrigin\(request\.headers, request\.nextUrl\.origin\)/);
  assert.match(route, /requireRequestPermission\(request, "knowledge\.read"\)/);
  assert.match(route, /resolveMembershipAccess\(authorized\.session\)/);
  assert.match(route, /userId = authorized\.session\.userId/);
  assert.match(route, /requestFingerprint\(request\.headers, "collection-create"\)/);
  assert.match(route, /limit: 20/);
  assert.match(route, /\["title", "description", "visibility"\]/);
  assert.match(route, /normalizeCollectionInput\(record\)/);
  assert.doesNotMatch(route, /record\.userId|record\.user_id|record\.id/);
  assert.doesNotMatch(route, /console\.(log|error|warn)/);
});

test("Collection update and delete mutations are UUID-gated and owner-scoped", () => {
  const route = fs.readFileSync(
    new URL("../src/app/api/knowledge/collections/[collectionId]/route.ts", import.meta.url),
    "utf8"
  );
  const adapter = fs.readFileSync(
    new URL("../src/infrastructure/supabase/collections.ts", import.meta.url),
    "utf8"
  );

  assert.match(route, /isCanonicalUuid\(collectionId\)/);
  assert.match(route, /updateUserCollection\(userId, collectionId, input\)/);
  assert.match(route, /removeUserCollection\(userId, collectionId\)/);
  assert.match(route, /requireRequestPermission\(request, "knowledge\.read"\)/);
  assert.match(adapter, /\.eq\("id", collectionId\)\s*\.eq\("user_id", userId\)/s);
  assert.match(adapter, /\.update\([\s\S]*?\.eq\("id", collectionId\)\s*\.eq\("user_id", userId\)/);
  assert.match(adapter, /\.delete\(\)\s*\.eq\("id", collectionId\)\s*\.eq\("user_id", userId\)/s);
});

test("Collection Resource add checks visibility while remove remains owner-scoped cleanup", () => {
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/collections/[collectionId]/resources/[resourceId]/route.ts",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(route, /isCanonicalUuid\(collectionId\)/);
  assert.match(route, /isCanonicalUuid\(resourceId\)/);
  assert.match(route, /getPublishedLibraryResource\(resourceId\)/);
  assert.match(route, /addUserCollectionResource\(userId, collectionId, resource\.id\)/);
  assert.match(route, /removeUserCollectionResource\(userId, collectionId, resourceId\)/);
  assert.ok(
    route.indexOf('action === "remove"') < route.indexOf("getPublishedLibraryResource(resourceId)")
  );
  assert.doesNotMatch(route, /request\.json\(/);
  assert.doesNotMatch(route, /record\.userId|record\.collectionId|record\.resourceId/);
});

test("Collection reads enforce private visibility and batch-intersect with currently visible Resources", () => {
  const composition = fs.readFileSync(
    new URL("../src/app/library/_collections-data.ts", import.meta.url),
    "utf8"
  );
  const libraryData = fs.readFileSync(
    new URL("../src/app/library/_data.ts", import.meta.url),
    "utf8"
  );

  assert.match(composition, /canReadCollection\(collection, viewerUserId\)/);
  assert.match(composition, /listCollectionItems\(collection\.id\)/);
  assert.match(composition, /listPublishedLibraryResourcesByIds/);
  assert.match(composition, /items\.map\(\(item\) => item\.resourceId\)/);
  assert.match(libraryData, /listPublishedLibraryResourcesByIds/);
  assert.match(libraryData, /\.in\("id", uniqueIds\)/);
  assert.match(libraryData, /\.eq\("status", "published"\)/);
  assert.match(libraryData, /\.in\("visibility", \["public", "members"\]\)/);
  assert.match(libraryData, /\.is\("deleted_at", null\)/);
});

test("Resource detail exposes Collections independently from Favorites and Read Later", () => {
  const detail = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/page.tsx", import.meta.url),
    "utf8"
  );
  const control = fs.readFileSync(
    new URL("../src/knowledge/components/collection-control.tsx", import.meta.url),
    "utf8"
  );

  assert.match(detail, /loadUserCollectionOptions\(context\.userId, resource\.id\)/);
  assert.match(detail, /<CollectionControl/);
  assert.match(detail, /<FavoriteControl/);
  assert.match(detail, /<ReadLaterControl/);
  assert.match(control, /method: action === "add" \? "POST" : "DELETE"/);
  assert.match(control, /aria-pressed=\{collection\.included\}/);
  assert.match(control, /router\.refresh\(\)/);
});

test("Collection pages implement owner management without introducing R1.9 discovery", () => {
  const listPage = fs.readFileSync(
    new URL("../src/app/library/collections/page.tsx", import.meta.url),
    "utf8"
  );
  const detailPage = fs.readFileSync(
    new URL("../src/app/library/collections/[collectionId]/page.tsx", import.meta.url),
    "utf8"
  );
  const editor = fs.readFileSync(
    new URL("../src/knowledge/components/collection-editor.tsx", import.meta.url),
    "utf8"
  );

  assert.match(listPage, /loadUserCollections\(context\.userId\)/);
  assert.match(listPage, /<CollectionEditor/);
  assert.match(detailPage, /loadCollectionForViewer\(context\.userId, collectionId\)/);
  assert.match(detailPage, /owner \? \(/);
  assert.match(editor, /method: mode === "create" \? "POST" : "PUT"/);
  assert.match(editor, /method: "DELETE"/);
  assert.match(editor, /aria-pressed=\{visibility === value\}/);
  assert.doesNotMatch(listPage, /Universal Search|search public collections/i);
  assert.doesNotMatch(detailPage, /Universal Search|search public collections/i);
});

test("Collection activity analytics are best-effort and cannot fail the core mutation", () => {
  const composition = fs.readFileSync(
    new URL("../src/app/library/_collections-data.ts", import.meta.url),
    "utf8"
  );
  const adapter = fs.readFileSync(
    new URL("../src/infrastructure/supabase/collection-activity.ts", import.meta.url),
    "utf8"
  );

  assert.match(adapter, /\.from\("activity_events"\)\.insert/);
  assert.match(adapter, /knowledge\.collection\.created/);
  assert.match(adapter, /knowledge\.collection\.resource_added/);
  assert.match(composition, /recordActivityBestEffort/);
  assert.match(composition, /catch \(error\)/);
  assert.match(composition, /knowledge\.collection_activity_failed/);
});

test("deleting a Collection removes memberships without deleting Resource records", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608110006_r1_collections.sql", import.meta.url),
    "utf8"
  );

  assert.match(
    migration,
    /collection_id uuid not null references public\.resource_collections\(id\) on delete cascade/i
  );
  assert.match(
    migration,
    /resource_id uuid not null references public\.resources\(id\) on delete cascade/i
  );
  assert.doesNotMatch(migration, /delete\s+from\s+public\.resources/i);
});

test("R1.7 scope does not introduce Resource Submission or Universal Search persistence", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608110006_r1_collections.sql", import.meta.url),
    "utf8"
  );
  const createRoute = fs.readFileSync(
    new URL("../src/app/api/knowledge/collections/route.ts", import.meta.url),
    "utf8"
  );

  assert.doesNotMatch(migration, /submission|pending_review|search_index/i);
  assert.doesNotMatch(createRoute, /knowledge\.submit|knowledge\.review|search_index/i);
});

test("recovery proof preserves both Collection tables behind the browser boundary", () => {
  const recovery = fs.readFileSync(
    new URL("../scripts/recovery-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(recovery, /resource_collections/);
  assert.match(recovery, /resource_collection_items/);
  assert.match(recovery, /Collections RLS is not enabled on both tables/);
  assert.match(recovery, /browser roles retained % grants on Collections/);
  assert.match(recovery, /browser Collections RLS policy detected/);
});
