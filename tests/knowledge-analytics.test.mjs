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

function loadAnalyticsDomain() {
  const resource = loadResourceDomain();
  const mod = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/knowledge-analytics.ts"))(
    mod,
    mod.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      throw new Error(`unexpected dependency: ${specifier}`);
    }
  );
  return mod.exports;
}

const analytics = loadAnalyticsDomain();
const resourceId = "11111111-1111-4111-8111-111111111111";

test("R1.11 client telemetry accepts bounded search/open metadata and rejects raw search text or identity", () => {
  assert.deepEqual(
    analytics.normalizeKnowledgeClientAnalyticsInput({
      event: "search",
      queryPresent: true,
      page: 2,
      type: "website",
      category: "risk-management",
      tag: "position-sizing"
    }),
    {
      event: "search",
      queryPresent: true,
      page: 2,
      type: "website",
      category: "risk-management",
      tag: "position-sizing"
    }
  );
  assert.deepEqual(
    analytics.normalizeKnowledgeClientAnalyticsInput({ event: "resource_open", resourceId }),
    { event: "resource_open", resourceId }
  );

  assert.throws(
    () => analytics.normalizeKnowledgeClientAnalyticsInput({
      event: "search",
      queryPresent: true,
      page: 1,
      type: null,
      category: null,
      tag: null,
      query: "private trading idea"
    }),
    /UNEXPECTED_FIELD/
  );
  assert.throws(
    () => analytics.normalizeKnowledgeClientAnalyticsInput({
      event: "resource_open",
      resourceId,
      userId: resourceId
    }),
    /UNEXPECTED_FIELD/
  );
  assert.throws(
    () => analytics.normalizeKnowledgeClientAnalyticsInput({
      event: "search",
      queryPresent: false,
      page: 1,
      type: "research",
      category: null,
      tag: null
    }),
    /SEARCH_TYPE_INVALID/
  );
});

test("R1.11 broken-link review input is bounded to reviewer decisions and optional note", () => {
  assert.deepEqual(
    analytics.normalizeBrokenLinkReviewInput({ decision: "resolved", note: "  fixed upstream  " }),
    { decision: "resolved", note: "fixed upstream" }
  );
  assert.deepEqual(
    analytics.normalizeBrokenLinkReviewInput({ decision: "dismissed", note: "" }),
    { decision: "dismissed", note: null }
  );
  assert.throws(
    () => analytics.normalizeBrokenLinkReviewInput({ decision: "delete", note: null }),
    /DECISION_INVALID/
  );
  assert.throws(
    () => analytics.normalizeBrokenLinkReviewInput({ decision: "resolved", reporterUserId: resourceId }),
    /UNEXPECTED_FIELD/
  );
});

test("R1.11 migration reuses activity_events and protects analytics/broken-link state server-side", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608110010_r1_knowledge_analytics.sql", import.meta.url),
    "utf8"
  );
  assert.doesNotMatch(migration, /create table public\.(knowledge_)?analytics_events/i);
  assert.match(migration, /create table public\.resource_broken_link_reports/);
  assert.match(migration, /alter table public\.resource_broken_link_reports enable row level security/);
  assert.match(migration, /activity_events_knowledge_completion_once_idx/);
  assert.match(migration, /event_type = 'knowledge\.resource\.completed'/);
  assert.match(migration, /create_resource_broken_link_report/);
  assert.match(migration, /review_resource_broken_link_reports/);
  assert.match(migration, /knowledge_analytics_summary_v1/);
  assert.match(migration, /list_open_resource_broken_link_reports_v1/);
  assert.match(migration, /knowledge\.search\.performed/);
  assert.match(migration, /knowledge\.resource\.opened/);
  assert.match(migration, /knowledge\.resource\.saved/);
  assert.match(migration, /popularCategories/);
  assert.match(migration, /revoke all on table public\.resource_broken_link_reports from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.knowledge_analytics_summary_v1[\s\S]*to service_role/);
  assert.match(migration, /grant execute on function public\.create_resource_broken_link_report[\s\S]*to service_role/);
});

test("R1.11 analytics event API derives user identity, requires membership and never accepts raw query text", () => {
  const route = fs.readFileSync(
    new URL("../src/app/api/knowledge/analytics/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(route, /isTrustedMutationOrigin/);
  assert.match(route, /requireRequestPermission\(request, "knowledge\.read"\)/);
  assert.match(route, /userId = authorized\.session\.userId/);
  assert.match(route, /resolveMembershipAccess\(authorized\.session\)/);
  assert.match(route, /rateLimit/);
  assert.match(route, /normalizeKnowledgeClientAnalyticsInput/);
  assert.match(route, /getPublishedLibraryResource\(input\.resourceId\)/);
  assert.match(route, /queryPresent: input\.queryPresent/);
  assert.doesNotMatch(route, /input\.query\b|record\.userId|record\.user_id/);
});

test("R1.11 broken-link API separates member report from reviewer resolution without mass assignment", () => {
  const route = fs.readFileSync(
    new URL("../src/app/api/knowledge/resources/[resourceId]/broken-link-report/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(route, /action === "review" \? "knowledge\.review" : "knowledge\.read"/);
  assert.match(route, /userId = authorized\.session\.userId/);
  assert.match(route, /isTrustedMutationOrigin/);
  assert.match(route, /resolveMembershipAccess/);
  assert.match(route, /rateLimit/);
  assert.match(route, /normalizeBrokenLinkReviewInput/);
  assert.match(route, /reviewerUserId: userId/);
  assert.match(route, /createResourceBrokenLinkReport\(userId, resource\.id\)/);
  assert.doesNotMatch(route, /record\.(?:reporter|reporterUserId|reviewer|reviewerUserId|resolvedBy)/);
});

test("R1.11 saves and completion instrument successful application mutations as best-effort analytics", () => {
  const favorites = fs.readFileSync(new URL("../src/app/library/_favorites-data.ts", import.meta.url), "utf8");
  const readLater = fs.readFileSync(new URL("../src/app/library/_read-later-data.ts", import.meta.url), "utf8");
  const collections = fs.readFileSync(new URL("../src/app/library/_collections-data.ts", import.meta.url), "utf8");
  const progress = fs.readFileSync(new URL("../src/app/library/_reading-progress-data.ts", import.meta.url), "utf8");

  assert.match(favorites, /eventType: "knowledge\.resource\.saved"[\s\S]*saveKind: "favorite"/);
  assert.match(readLater, /eventType: "knowledge\.resource\.saved"[\s\S]*saveKind: "read_later"/);
  assert.match(collections, /eventType: "knowledge\.resource\.saved"[\s\S]*saveKind: "collection"/);
  assert.match(progress, /progress\.progressPercent === 100/);
  assert.match(progress, /eventType: "knowledge\.resource\.completed"/);
  for (const source of [favorites, readLater, collections, progress]) {
    assert.match(source, /catch \(error\)/);
    assert.match(source, /log\("warn"/);
  }
});

test("R1.11 UI tracks real hydrated interactions and exposes aggregate-only reviewer analytics", () => {
  const searchPage = fs.readFileSync(new URL("../src/app/search/page.tsx", import.meta.url), "utf8");
  const detail = fs.readFileSync(new URL("../src/app/library/[resourceId]/page.tsx", import.meta.url), "utf8");
  const tracker = fs.readFileSync(new URL("../src/knowledge/components/knowledge-analytics-tracker.tsx", import.meta.url), "utf8");
  const dashboard = fs.readFileSync(new URL("../src/app/library/review/analytics/page.tsx", import.meta.url), "utf8");
  const repository = fs.readFileSync(new URL("../src/infrastructure/supabase/knowledge-analytics.ts", import.meta.url), "utf8");

  assert.match(searchPage, /<KnowledgeAnalyticsTracker[\s\S]*event: "search"/);
  assert.match(searchPage, /queryPresent: Boolean\(filters\.query\)/);
  assert.match(detail, /event=\{\{ event: "resource_open", resourceId: resource\.id \}\}/);
  assert.match(detail, /<BrokenLinkReportControl/);
  assert.match(tracker, /useEffect/);
  assert.match(tracker, /fetch\("\/api\/knowledge\/analytics"/);
  assert.match(dashboard, /loadSubmissionPageContext\("knowledge\.review"\)/);
  assert.match(dashboard, /getKnowledgeAnalyticsSummary\(30\)/);
  assert.match(dashboard, /listOpenResourceBrokenLinkReports\(50\)/);
  assert.doesNotMatch(repository, /reporterUserId|reporter_user_id/);
});

test("R1.11 has a fresh-database analytics proof and stays inside Release 1 scope", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/r1.11-analytics-proof.yml", import.meta.url),
    "utf8"
  );
  const proof = fs.readFileSync(new URL("../scripts/knowledge-analytics-verify.sql", import.meta.url), "utf8");
  const docs = fs.readFileSync(new URL("../docs/r1.11-knowledge-analytics.md", import.meta.url), "utf8");

  assert.match(workflow, /Replay migrations from empty state/);
  assert.match(workflow, /scripts\/knowledge-analytics-verify\.sql/);
  assert.match(proof, /raw search query key detected/);
  assert.match(proof, /completion dedupe invariant mismatch/);
  assert.match(proof, /browser analytics function execute grant detected/);
  assert.match(proof, /grouped broken-link queue mismatch/);
  assert.match(docs, /R1 exit criteria/i);
  assert.match(docs, /R2/i);
  assert.match(docs, /not promoted to `?main`?/i);
});
