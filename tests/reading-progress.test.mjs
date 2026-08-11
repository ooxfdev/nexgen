import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadReadingProgressDomain() {
  const source = fs.readFileSync(
    new URL("../src/knowledge/domain/reading-progress.ts", import.meta.url),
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
      throw new Error("reading-progress domain must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

const domain = loadReadingProgressDomain();

test("reading progress validates page bounds and calculates a stable percentage", () => {
  assert.equal(domain.isValidReadingPage(1, 8), true);
  assert.equal(domain.isValidReadingPage(8, 8), true);
  assert.equal(domain.isValidReadingPage(0, 8), false);
  assert.equal(domain.isValidReadingPage(9, 8), false);
  assert.equal(domain.isValidReadingPage(1, 0), false);
  assert.equal(domain.readingProgressPercent(3, 8), 37.5);
  assert.equal(domain.readingProgressPercent(8, 8), 100);
  assert.throws(() => domain.readingProgressPercent(9, 8), /INVALID_READING_PROGRESS/);
});

test("resume page defaults safely and clamps stale progress when a PDF page count changes", () => {
  assert.equal(domain.resumePage(undefined, 12), 1);
  assert.equal(domain.resumePage(null, 12), 1);
  assert.equal(domain.resumePage(4, 12), 4);
  assert.equal(domain.resumePage(20, 12), 12);
  assert.equal(domain.resumePage(0, 12), 1);
  assert.throws(() => domain.resumePage(1, 0), /INVALID_READING_TOTAL_PAGES/);
});

test("R1.4 migration stores private user-scoped progress with generated percentage", () => {
  const migration = fs.readFileSync(
    new URL(
      "../supabase/migrations/202608110003_r1_reading_progress.sql",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(migration, /create table public\.resource_reading_progress/i);
  assert.match(migration, /primary key \(user_id, resource_id\)/i);
  assert.match(migration, /current_page integer not null/i);
  assert.match(migration, /total_pages integer not null/i);
  assert.match(migration, /progress_percent numeric\(5,2\) generated always as/i);
  assert.match(migration, /last_read_at timestamptz not null default now\(\)/i);
  assert.match(migration, /current_page <= total_pages/i);
  assert.match(migration, /resource_reading_progress_continue_idx/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.resource_reading_progress from anon, authenticated/i);
  assert.doesNotMatch(migration, /create\s+policy/i);
});

test("migration replay executes the reading-progress privacy proof", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8"
  );
  const verification = fs.readFileSync(
    new URL("../scripts/reading-progress-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(workflow, /Verify reading progress privacy boundary/);
  assert.match(workflow, /scripts\/reading-progress-verify\.sql/);
  assert.match(verification, /RLS is not enabled/);
  assert.match(verification, /browser table grants detected/);
  assert.match(verification, /browser RLS policy detected/);
  assert.match(verification, /progress_percent must be generated/);
  assert.match(verification, /'anon'::name = ANY\(roles\)/);
  assert.match(verification, /'authenticated'::name = ANY\(roles\)/);
});

test("reading-progress API derives owner and total pages server-side and rejects forged payload fields", () => {
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/resources/[resourceId]/reading-progress/route.ts",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(route, /isTrustedMutationOrigin\(request\.headers, request\.nextUrl\.origin\)/);
  assert.match(route, /requireRequestPermission\(request, "knowledge\.read"\)/);
  assert.match(route, /resolveMembershipAccess\(authorized\.session\)/);
  assert.match(route, /requestFingerprint\(request\.headers, "reading-progress"\)/);
  assert.match(route, /limit: 30/);
  assert.match(route, /getReadablePrivatePdf\(resourceId\)/);
  assert.match(route, /userId = authorized\.session\.userId/);
  assert.match(route, /totalPages: pdf\.pageCount/);
  assert.match(route, /Object\.keys\(record\)\.some\(\(key\) => key !== "currentPage"\)/);
  assert.match(route, /typeof record\.currentPage === "number"/);
  assert.doesNotMatch(route, /record\.userId/);
  assert.doesNotMatch(route, /record\.totalPages/);
  assert.doesNotMatch(route, /record\.progressPercent/);
  assert.doesNotMatch(route, /console\.(log|error|warn)/);
});

test("server progress composition isolates read failure but validates writes", () => {
  const composition = fs.readFileSync(
    new URL("../src/app/library/_reading-progress-data.ts", import.meta.url),
    "utf8"
  );

  assert.match(composition, /knowledge\.reading_progress_read_failed/);
  assert.match(composition, /return null/);
  assert.match(composition, /resumePage\(stored\.currentPage, totalPages\)/);
  assert.match(composition, /isValidReadingPage\(input\.currentPage, input\.totalPages\)/);
  assert.match(composition, /upsertReadingProgress\(input\)/);
});

test("reader resumes and saves only the current page with debounce and retry handling", () => {
  const reader = fs.readFileSync(
    new URL("../src/knowledge/components/private-pdf-reader.tsx", import.meta.url),
    "utf8"
  );

  assert.match(reader, /initialPage: number/);
  assert.match(reader, /resumePage\(initialPage, totalPages\)/);
  assert.match(reader, /PROGRESS_SAVE_DEBOUNCE_MS = 700/);
  assert.match(reader, /reading-progress`/);
  assert.match(reader, /method: "PUT"/);
  assert.match(reader, /keepalive: true/);
  assert.match(reader, /body: JSON\.stringify\(\{ currentPage \}\)/);
  assert.match(reader, /labels\.progressSaved/);
  assert.match(reader, /labels\.progressSaveFailed/);
  assert.match(reader, /labels\.progressRetry/);
});

test("R1.5 preserves Continue Reading while Read Later remains a separate state", () => {
  const detail = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/page.tsx", import.meta.url),
    "utf8"
  );
  const readerPage = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/read/page.tsx", import.meta.url),
    "utf8"
  );
  const english = fs.readFileSync(
    new URL("../src/core/i18n/en.ts", import.meta.url),
    "utf8"
  );

  assert.match(detail, /getUserReadingProgress/);
  assert.match(detail, /reader\.continueTitle/);
  assert.match(detail, /reader\.continueDescription/);
  assert.match(detail, /reader\.continue/);
  assert.match(readerPage, /getUserReadingProgress/);
  assert.match(readerPage, /initialPage=\{progress\?\.currentPage \?\? 1\}/);
  assert.match(english, /"reader\.continue": "Continue from page \{page\}"/);
  assert.doesNotMatch(readerPage, /ReadLaterControl/);
});

test("reading-progress save best-effort synchronizes Read Later without moving its business rules into the reader", () => {
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/resources/[resourceId]/reading-progress/route.ts",
      import.meta.url
    ),
    "utf8"
  );
  const reader = fs.readFileSync(
    new URL("../src/knowledge/components/private-pdf-reader.tsx", import.meta.url),
    "utf8"
  );

  assert.match(route, /synchronizeReadLaterFromProgress/);
  assert.match(route, /progressPercent: progress\.progressPercent/);
  assert.doesNotMatch(reader, /READ_LATER_STATUSES|advanceReadLaterStatusFromProgress/);
});

test("recovery proof preserves reading-progress privacy after recreate-from-empty", () => {
  const recovery = fs.readFileSync(
    new URL("../scripts/recovery-verify.sql", import.meta.url),
    "utf8"
  );

  assert.match(recovery, /resource_reading_progress/);
  assert.match(recovery, /reading progress RLS is not enabled/);
  assert.match(recovery, /browser roles retained % grants on reading progress/);
});
