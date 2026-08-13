import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadReadLaterDomain() {
  const source = fs.readFileSync(
    new URL("../src/knowledge/domain/read-later.ts", import.meta.url),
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
      throw new Error("read-later domain must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

const domain = loadReadLaterDomain();

test("Read Later exposes exactly the four roadmap states", () => {
  assert.deepEqual([...domain.READ_LATER_STATUSES], [
    "unread",
    "reading",
    "completed",
    "archived"
  ]);
  for (const status of domain.READ_LATER_STATUSES) {
    assert.equal(domain.isReadLaterStatus(status), true);
  }
  assert.equal(domain.isReadLaterStatus("favorite"), false);
  assert.equal(domain.isReadLaterStatus("saved"), false);
});

test("saving derives the least-surprising state from existing reading progress", () => {
  assert.equal(domain.initialReadLaterStatus(), "unread");
  assert.equal(domain.initialReadLaterStatus(null), "unread");
  assert.equal(domain.initialReadLaterStatus(12.5), "reading");
  assert.equal(domain.initialReadLaterStatus(99.99), "reading");
  assert.equal(domain.initialReadLaterStatus(100), "completed");
  assert.throws(() => domain.initialReadLaterStatus(-1), /INVALID_READING_PROGRESS_PERCENT/);
  assert.throws(() => domain.initialReadLaterStatus(101), /INVALID_READING_PROGRESS_PERCENT/);
});

test("reading progress advances active states without reopening archived or completed resources", () => {
  assert.equal(domain.advanceReadLaterStatusFromProgress("unread", 10), "reading");
  assert.equal(domain.advanceReadLaterStatusFromProgress("reading", 40), "reading");
  assert.equal(domain.advanceReadLaterStatusFromProgress("unread", 100), "completed");
  assert.equal(domain.advanceReadLaterStatusFromProgress("reading", 100), "completed");
  assert.equal(domain.advanceReadLaterStatusFromProgress("completed", 20), "completed");
  assert.equal(domain.advanceReadLaterStatusFromProgress("archived", 100), "archived");
});

test("R1.5 migration creates private user-scoped Read Later state", () => {
  const migration = fs.readFileSync(
    new URL(
      "../supabase/migrations/202608110004_r1_read_later.sql",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(migration, /create table public\.resource_read_later/i);
  assert.match(migration, /primary key \(user_id, resource_id\)/i);
  for (const status of ["unread", "reading", "completed", "archived"]) {
    assert.match(migration, new RegExp(`['\"]${status}['\"]`));
  }
  assert.match(migration, /resource_read_later_queue_idx/i);
  assert.match(migration, /enable row level security/i);
  assert.match(
    migration,
    /revoke all on table public\.resource_read_later from anon, authenticated/i
  );
  assert.doesNotMatch(migration, /create\s+policy/i);
});

test("migration replay executes an explicit Read Later privacy proof", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8"
  );
  const verification = fs.readFileSync(
    new URL("../scripts/read-later-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(workflow, /Verify Read Later privacy boundary/);
  assert.match(workflow, /scripts\/read-later-verify\.sql/);
  assert.match(verification, /RLS is not enabled/);
  assert.match(verification, /browser table grants detected/);
  assert.match(verification, /browser RLS policy detected/);
  assert.match(verification, /owner\/resource composite primary key is missing/);
  assert.match(verification, /required status constraint is missing/);
  assert.match(verification, /'anon'::name = ANY\(roles\)/);
  assert.match(verification, /'authenticated'::name = ANY\(roles\)/);
});

test("Read Later mutation API derives ownership from the session and accepts only a status payload", () => {
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/resources/[resourceId]/read-later/route.ts",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(route, /isTrustedMutationOrigin\(request\.headers, request\.nextUrl\.origin\)/);
  assert.match(route, /requireRequestPermission\(request, "knowledge\.read"\)/);
  assert.match(route, /resolveMembershipAccess\(authorized\.session\)/);
  assert.match(route, /requestFingerprint\(request\.headers, "read-later"\)/);
  assert.match(route, /limit: 24/);
  assert.match(route, /userId = authorized\.session\.userId/);
  assert.match(route, /getPublishedLibraryResource\(resourceId\)/);
  assert.match(route, /Object\.keys\(record\)\.some\(\(key\) => key !== "status"\)/);
  assert.match(route, /isReadLaterStatus\(record\.status\)/);
  assert.doesNotMatch(route, /record\.userId/);
  assert.doesNotMatch(route, /record\.resourceId/);
  assert.doesNotMatch(route, /console\.(log|error|warn)/);
});

test("Read Later storage and application boundaries remain user-scoped and race-aware", () => {
  const adapter = fs.readFileSync(
    new URL("../src/infrastructure/supabase/read-later.ts", import.meta.url),
    "utf8"
  );
  const composition = fs.readFileSync(
    new URL("../src/app/library/_read-later-data.ts", import.meta.url),
    "utf8"
  );

  assert.match(adapter, /\.eq\("user_id", userId\)/);
  assert.match(adapter, /onConflict: "user_id,resource_id"/);
  assert.match(adapter, /ignoreDuplicates: true/);
  assert.match(adapter, /expectedStatus/);
  assert.match(adapter, /\.eq\("status", input\.expectedStatus\)/);
  assert.match(composition, /knowledge\.read_later_read_failed/);
  assert.match(composition, /knowledge\.read_later_list_failed/);
  assert.match(composition, /knowledge\.read_later_progress_sync_failed/);
  assert.match(composition, /advanceReadLaterStatusFromProgress/);
  assert.match(composition, /expectedStatus: current\.status/);
});

test("Read Later Library view reuses the existing Library instead of creating a second catalog", () => {
  const page = fs.readFileSync(
    new URL("../src/app/library/page.tsx", import.meta.url),
    "utf8"
  );
  const query = fs.readFileSync(
    new URL("../src/knowledge/application/read-later-query.ts", import.meta.url),
    "utf8"
  );
  const card = fs.readFileSync(
    new URL("../src/knowledge/components/resource-card.tsx", import.meta.url),
    "utf8"
  );

  assert.match(page, /loadUserReadLaterStates\(context\.userId\)/);
  assert.match(page, /normalizeReadLaterLibraryFilters/);
  assert.match(page, /filterResourcesByReadLater/);
  assert.match(page, /readLater\.errorTitle/);
  assert.match(page, /readLater\.emptyTitle/);
  assert.match(page, /READ_LATER_STATUSES\.map/);
  assert.match(query, /state\.status !== "archived"/);
  assert.match(card, /readLaterLabel/);
  assert.match(card, /tone="positive"/);
  assert.doesNotMatch(page, /<input\b/);
});

test("resource detail provides frictionless save/status/remove controls with recoverable failure UI", () => {
  const detail = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/page.tsx", import.meta.url),
    "utf8"
  );
  const control = fs.readFileSync(
    new URL("../src/knowledge/components/read-later-control.tsx", import.meta.url),
    "utf8"
  );

  assert.match(detail, /loadUserReadLaterState\(context\.userId, resource\.id\)/);
  assert.match(detail, /<ReadLaterControl/);
  assert.match(control, /method:\s*action\.kind === "save"/);
  assert.match(control, /"POST"/);
  assert.match(control, /"PUT"/);
  assert.match(control, /"DELETE"/);
  assert.match(control, /JSON\.stringify\(\{ status: action\.status \}\)/);
  assert.match(control, /failedMutation/);
  assert.match(control, /router\.refresh\(\)/);
  assert.match(control, /READ_LATER_STATUSES\.map/);
});

test("R1.5 scope does not introduce Favorites or Collections persistence", () => {
  const migration = fs.readFileSync(
    new URL(
      "../supabase/migrations/202608110004_r1_read_later.sql",
      import.meta.url
    ),
    "utf8"
  );
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/resources/[resourceId]/read-later/route.ts",
      import.meta.url
    ),
    "utf8"
  );

  assert.doesNotMatch(migration, /favorite|collection/i);
  assert.doesNotMatch(route, /favorite|collection/i);
});

test("recovery proof preserves Read Later privacy after recreate-from-empty", () => {
  const recovery = fs.readFileSync(
    new URL("../scripts/recovery-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(recovery, /resource_read_later/);
  assert.match(recovery, /Read Later RLS is not enabled/);
  assert.match(recovery, /browser roles retained % grants on Read Later/);
  assert.match(recovery, /browser Read Later RLS policy detected/);
});
