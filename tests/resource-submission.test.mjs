import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function transpile(path) {
  return ts.transpileModule(
    fs.readFileSync(new URL(path, import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022
      }
    }
  ).outputText;
}

function loadResourceDomain() {
  const cjsModule = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource.ts"))(
    cjsModule,
    cjsModule.exports,
    () => {
      throw new Error("resource domain must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

function loadRightsDomain(resource) {
  const cjsModule = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource-rights.ts"))(
    cjsModule,
    cjsModule.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      throw new Error(`unexpected rights runtime dependency: ${specifier}`);
    }
  );
  return cjsModule.exports;
}

function loadSubmissionDomain() {
  const resource = loadResourceDomain();
  const rights = loadRightsDomain(resource);
  const cjsModule = { exports: {} };
  new Function("module", "exports", "require", transpile("../src/knowledge/domain/resource-submission.ts"))(
    cjsModule,
    cjsModule.exports,
    (specifier) => {
      if (specifier === "./resource") return resource;
      if (specifier === "./resource-rights") return rights;
      throw new Error(`unexpected runtime dependency: ${specifier}`);
    }
  );
  return cjsModule.exports;
}

const domain = loadSubmissionDomain();

test("R1.8 submission input normalizes member-editable metadata only", () => {
  assert.deepEqual(
    domain.normalizeResourceSubmissionInput({
      type: "article",
      title: "  Market Structure  ",
      description: "  Useful reference  ",
      sourceUrl: "https://example.com/article",
      originalCreator: "  Research Desk  ",
      coverUrl: "",
      categoryId: null,
      language: " en ",
      tagIds: [
        "11111111-1111-4111-8111-111111111111",
        "11111111-1111-4111-8111-111111111111"
      ]
    }),
    {
      type: "article",
      title: "Market Structure",
      description: "Useful reference",
      sourceUrl: "https://example.com/article",
      originalCreator: "Research Desk",
      coverUrl: null,
      categoryId: null,
      language: "en",
      tagIds: ["11111111-1111-4111-8111-111111111111"]
    }
  );

  assert.throws(
    () => domain.normalizeResourceSubmissionInput({ type: "website", title: "x", sourceUrl: "javascript:alert(1)", language: "en" }),
    /SOURCE_URL_INVALID/
  );
  assert.throws(
    () => domain.normalizeResourceSubmissionInput({ type: "unknown", title: "x", sourceUrl: "https:\/\/example.com", language: "en" }),
    /TYPE_INVALID/
  );
});

test("R1.10 review contract requires rights verification for approval and notes for negative decisions", () => {
  assert.deepEqual(
    domain.normalizeResourceReviewInput({
      decision: "approve",
      note: "",
      rightsStatus: "external",
      sourceUrl: "https://example.com/original",
      originalCreator: "Original Author",
      rightsVerified: true
    }),
    {
      decision: "approve",
      note: null,
      rights: {
        rightsStatus: "external",
        sourceUrl: "https://example.com/original",
        originalCreator: "Original Author",
        rightsVerified: true
      }
    }
  );
  assert.throws(
    () => domain.normalizeResourceReviewInput({ decision: "approve", note: "" }),
    /RIGHTS_STATUS_INVALID/
  );
  assert.throws(
    () => domain.normalizeResourceReviewInput({ decision: "reject", note: "" }),
    /NOTE_REQUIRED/
  );
  assert.throws(
    () => domain.normalizeResourceReviewInput({ decision: "needs_changes", note: "   " }),
    /NOTE_REQUIRED/
  );
  assert.equal(domain.isResourceReviewDecision("approve"), true);
  assert.equal(domain.isResourceReviewDecision("publish"), false);
});

test("R1.8 migration extends the generic Resource instead of creating a competing submission entity", () => {
  const migration = fs.readFileSync(
    new URL("../supabase/migrations/202608110007_r1_resource_submission.sql", import.meta.url),
    "utf8"
  );

  assert.match(migration, /alter table public\.resources/i);
  for (const column of ["submitted_at", "reviewed_at", "reviewed_by_user_id", "review_note"]) {
    assert.match(migration, new RegExp(column));
  }
  assert.doesNotMatch(migration, /create table public\.(resource_)?submissions/i);
  assert.match(migration, /create_resource_submission/);
  assert.match(migration, /revise_resource_submission/);
  assert.match(migration, /review_resource_submission/);
  assert.match(migration, /status = 'pending_review'/);
  assert.match(migration, /status = 'needs_changes'/);
  assert.match(migration, /'published'::public\.resource_status/);
  assert.match(migration, /'rejected'::public\.resource_status/);
  assert.match(migration, /visibility = case[\s\S]*'members'/);
  assert.match(migration, /rights_status[\s\S]*'external'/);
  assert.match(migration, /for update/i);
  assert.match(migration, /created_by_user_id = p_user_id/);
  assert.match(migration, /revoke all on function public\.review_resource_submission/);
  assert.match(migration, /grant execute on function public\.review_resource_submission[\s\S]*to service_role/);
});

test("member submission APIs derive identity and forbid status or reviewer mass assignment", () => {
  const createRoute = fs.readFileSync(
    new URL("../src/app/api/knowledge/submissions/route.ts", import.meta.url),
    "utf8"
  );
  const reviseRoute = fs.readFileSync(
    new URL("../src/app/api/knowledge/submissions/[submissionId]/route.ts", import.meta.url),
    "utf8"
  );

  for (const route of [createRoute, reviseRoute]) {
    assert.match(route, /requireRequestPermission\(request, "knowledge\.submit"\)/);
    assert.match(route, /resolveMembershipAccess\(authorized\.session\)/);
    assert.match(route, /isTrustedMutationOrigin\(request\.headers, request\.nextUrl\.origin\)/);
    assert.match(route, /authorized\.session\.userId/);
    assert.doesNotMatch(route, /record\.(?:userId|user_id|status|visibility|rightsStatus|rights_status|publishedAt|published_at|reviewedBy)/);
    assert.doesNotMatch(route, /console\.(?:log|warn|error)/);
  }
  assert.match(reviseRoute, /isSubmissionUuid\(submissionId\)/);
  assert.match(reviseRoute, /reviseResourceSubmission\(submissionId, userId, input\)/);
});

test("moderator review API requires knowledge.review and derives reviewer identity from session", () => {
  const route = fs.readFileSync(
    new URL("../src/app/api/knowledge/reviews/[submissionId]/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(route, /requireRequestPermission\(request, "knowledge\.review"\)/);
  assert.match(route, /reviewerUserId = authorized\.session\.userId/);
  for (const field of ["decision", "note", "rightsStatus", "sourceUrl", "originalCreator", "rightsVerified"]) {
    assert.match(route, new RegExp(`"${field}"`));
  }
  assert.match(route, /normalizeResourceReviewInput\(record\)/);
  assert.match(route, /reviewResourceSubmission\([\s\S]*reviewerUserId[\s\S]*input\.rights/);
  assert.match(route, /isTrustedMutationOrigin\(request\.headers, request\.nextUrl\.origin\)/);
  assert.doesNotMatch(route, /record\.(?:reviewer|reviewerUserId|status|visibility|publishedAt)/);
});

test("submission repository isolates owner history from reviewer pending queue", () => {
  const adapter = fs.readFileSync(
    new URL("../src/infrastructure/supabase/resource-submissions.ts", import.meta.url),
    "utf8"
  );
  assert.match(adapter, /listOwnedResourceSubmissions/);
  assert.match(adapter, /\.eq\("created_by_user_id", userId\)/);
  assert.match(adapter, /listPendingResourceSubmissions/);
  assert.match(adapter, /\.eq\("status", "pending_review"\)/);
  assert.match(adapter, /\.eq\("visibility", "reviewers"\)/);
  assert.match(adapter, /\.is\("deleted_at", null\)/);
  assert.match(adapter, /\.rpc\("create_resource_submission"/);
  assert.match(adapter, /\.rpc\("revise_resource_submission"/);
  assert.match(adapter, /\.rpc\("review_resource_submission_with_rights"/);
});

test("R1.8 includes member and moderator UI with permission-specific page boundaries", () => {
  const submitPage = fs.readFileSync(
    new URL("../src/app/library/submit/page.tsx", import.meta.url),
    "utf8"
  );
  const reviewPage = fs.readFileSync(
    new URL("../src/app/library/review/page.tsx", import.meta.url),
    "utf8"
  );
  const form = fs.readFileSync(
    new URL("../src/knowledge/components/resource-submission-form.tsx", import.meta.url),
    "utf8"
  );
  const reviewControl = fs.readFileSync(
    new URL("../src/knowledge/components/resource-review-control.tsx", import.meta.url),
    "utf8"
  );

  assert.match(submitPage, /loadSubmissionPageContext\("knowledge\.submit"\)/);
  assert.match(submitPage, /submission\.status === "needs_changes"/);
  assert.match(submitPage, /<ResourceSubmissionForm/);
  assert.match(reviewPage, /loadSubmissionPageContext\("knowledge\.review"\)/);
  assert.match(reviewPage, /listPendingResourceSubmissions/);
  assert.match(reviewPage, /<ResourceReviewControl/);
  assert.match(form, /method: mode === "create" \? "POST" : "PUT"/);
  assert.match(reviewControl, /decide\("approve"\)/);
  assert.match(reviewControl, /decide\("needs_changes"\)/);
  assert.match(reviewControl, /decide\("reject"\)/);
});

test("published Library read model remains publication-gated after R1.8", () => {
  const libraryData = fs.readFileSync(
    new URL("../src/app/library/_data.ts", import.meta.url),
    "utf8"
  );
  assert.match(libraryData, /\.eq\("status", "published"\)/);
  assert.match(libraryData, /\.in\("visibility", \["public", "members"\]\)/);
  assert.match(libraryData, /\.is\("deleted_at", null\)/);
  assert.doesNotMatch(libraryData, /pending_review|needs_changes|rejected/);
});

test("hosted R1.8 proof replays migrations and exercises state-machine/privacy boundaries", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/r1.8-submission-proof.yml", import.meta.url),
    "utf8"
  );
  const proof = fs.readFileSync(
    new URL("../scripts/resource-submission-verify.sql", import.meta.url),
    "utf8"
  );
  assert.match(workflow, /Replay migrations from empty state/);
  assert.match(workflow, /Verify Resource submission review boundary/);
  assert.match(workflow, /scripts\/resource-submission-verify\.sql/);
  assert.match(proof, /needs_changes without note unexpectedly succeeded/);
  assert.match(proof, /double review unexpectedly succeeded/);
  assert.match(proof, /wrong-owner revision unexpectedly succeeded/);
  assert.match(proof, /browser\/public function execute grants detected/);
  assert.match(proof, /published Resource invariant mismatch/);
  assert.match(proof, /rejected Resource leaked publication state/);
});

test("R1.8 scope does not introduce Universal Search or metadata extraction automation", () => {
  const docs = fs.readFileSync(
    new URL("../docs/r1.8-resource-submission.md", import.meta.url),
    "utf8"
  );
  assert.match(docs, /R1\.9/);
  assert.match(docs, /metadata extraction/i);
  assert.match(docs, /deferred/i);
});
