import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadPrivatePdfDomain() {
  const source = fs.readFileSync(
    new URL("../src/knowledge/domain/private-pdf.ts", import.meta.url),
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
      throw new Error("private-pdf domain must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

const domain = loadPrivatePdfDomain();
const resourceId = "550e8400-e29b-41d4-a716-446655440000";

test("private PDF object paths are derived from validated resource UUIDs", () => {
  assert.equal(domain.isResourceId(resourceId), true);
  assert.equal(domain.isResourceId("../../secret"), false);
  assert.equal(
    domain.privatePdfObjectPath(resourceId),
    `resources/${resourceId}/document.pdf`
  );
  assert.throws(() => domain.privatePdfObjectPath("../../secret"), /INVALID_RESOURCE_ID/);
});

test("private PDF eligibility enforces type rights availability and page metadata", () => {
  const base = {
    id: resourceId,
    type: "pdf",
    rightsStatus: "owned",
    available: true,
    pageCount: 12
  };
  assert.equal(domain.canServePrivatePdf(base), true);
  assert.equal(domain.canServePrivatePdf({ ...base, type: "article" }), false);
  assert.equal(domain.canServePrivatePdf({ ...base, rightsStatus: "external" }), false);
  assert.equal(domain.canServePrivatePdf({ ...base, available: false }), false);
  assert.equal(domain.canServePrivatePdf({ ...base, pageCount: null }), false);
  assert.equal(domain.canServePrivatePdf({ ...base, pageCount: 0 }), false);
});

test("private PDF access uses a five-minute signed URL contract", () => {
  assert.equal(domain.PRIVATE_PDF_BUCKET, "knowledge-private");
  assert.equal(domain.PRIVATE_PDF_ACCESS_TTL_SECONDS, 300);
});

test("R1.3 migration creates a private PDF-only bucket and consistent Resource metadata", () => {
  const migration = fs.readFileSync(
    new URL(
      "../supabase/migrations/202608110002_r1_private_pdf_reader.sql",
      import.meta.url
    ),
    "utf8"
  );
  assert.match(migration, /private_pdf_available boolean not null default false/i);
  assert.match(migration, /pdf_page_count integer/i);
  assert.match(migration, /rights_status <> 'external'/i);
  assert.match(migration, /type = 'pdf'/i);
  assert.match(migration, /'knowledge-private'/);
  assert.match(migration, /public,\s*file_size_limit,\s*allowed_mime_types/is);
  assert.match(migration, /false,\s*52428800/is);
  assert.match(migration, /application\/pdf/);
  assert.doesNotMatch(migration, /create\s+policy/i);
});

test("migration replay executes the private storage access-boundary proof", () => {
  const workflow = fs.readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8"
  );
  const verification = fs.readFileSync(
    new URL("../scripts/private-pdf-storage-verify.sql", import.meta.url),
    "utf8"
  );
  assert.match(workflow, /Verify private PDF storage access boundary/);
  assert.match(workflow, /scripts\/private-pdf-storage-verify\.sql/);
  assert.match(verification, /bucket must not be public/);
  assert.match(verification, /browser storage read policy detected/);
  assert.match(verification, /storage\.objects RLS is not enabled/);
  assert.match(verification, /'anon'::name = ANY\(roles\)/);
  assert.match(verification, /'authenticated'::name = ANY\(roles\)/);
});

test("signed PDF access route reuses auth fresh-membership permission rate-limit and observability boundaries", () => {
  const route = fs.readFileSync(
    new URL(
      "../src/app/api/knowledge/resources/[resourceId]/pdf-access/route.ts",
      import.meta.url
    ),
    "utf8"
  );
  assert.match(route, /requireRequestPermission\(request, "knowledge\.read"\)/);
  assert.match(route, /resolveMembershipAccess\(authorized\.session, \{\s*force: true\s*\}\)/s);
  assert.match(route, /requestFingerprint\(request\.headers, "private-pdf-access"\)/);
  assert.match(route, /limit: 8/);
  assert.match(route, /rateLimit\(/);
  assert.match(route, /createSignedStorageUrl\(/);
  assert.match(route, /PRIVATE_PDF_ACCESS_TTL_SECONDS/);
  assert.match(route, /cache-control": "private, no-store, max-age=0"/);
  assert.match(route, /pdf_not_found/);
  assert.doesNotMatch(route, /getPublicUrl/);
  assert.doesNotMatch(route, /console\.(log|error|warn)/);
});

test("server PDF read model filters unpublished deleted and non-member visibility before signing", () => {
  const adapter = fs.readFileSync(
    new URL("../src/app/library/_private-pdf-data.ts", import.meta.url),
    "utf8"
  );
  assert.match(adapter, /isResourceId\(resourceId\)/);
  assert.match(adapter, /\.eq\("status", "published"\)/);
  assert.match(adapter, /\.in\("visibility", \["public", "members"\]\)/);
  assert.match(adapter, /\.is\("deleted_at", null\)/);
  assert.match(adapter, /\.eq\("private_pdf_available", true\)/);
  assert.match(adapter, /toPrivatePdfDescriptor/);
});

test("reader exposes roadmap page and zoom controls with guarded retry states", () => {
  const reader = fs.readFileSync(
    new URL("../src/knowledge/components/private-pdf-reader.tsx", import.meta.url),
    "utf8"
  );
  const page = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/read/page.tsx", import.meta.url),
    "utf8"
  );
  const detail = fs.readFileSync(
    new URL("../src/app/library/[resourceId]/page.tsx", import.meta.url),
    "utf8"
  );

  for (const expected of [
    "labels.previous",
    "labels.next",
    "labels.pageStatus",
    "labels.zoomOut",
    "labels.zoomIn",
    "labels.fitWidth",
    "ErrorState",
    "Skeleton",
    "referrerPolicy=\"no-referrer\""
  ]) {
    assert.match(reader, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(reader, /isUsableSignedUrl/);
  assert.match(reader, /#page=\$\{page\}&zoom=\$\{zoomValue\}/);
  assert.match(reader, /createReadingProgressSaveQueue/);
  assert.match(reader, /progressSaveQueue\.supersede\(resumedPage\)/);
  assert.match(reader, /progressSaveQueue\.enqueue\(currentPage\)/);
  assert.match(reader, /progressSaveQueue\.retry\(\)/);
  assert.match(reader, /progressSaveQueue\.dispose\(\)/);
  assert.match(page, /loadLibraryPageContext\(\)/);
  assert.match(page, /getReadablePrivatePdf/);
  assert.match(page, /PrivatePdfReader/);
  assert.match(detail, /privatePdfPageCount/);
  assert.match(detail, /reader\.open/);
});

test("recovery proof now expects exactly one private Knowledge bucket", () => {
  const recovery = fs.readFileSync(
    new URL("../scripts/recovery-verify.sql", import.meta.url),
    "utf8"
  );
  assert.match(recovery, /expected one R1 storage bucket/);
  assert.match(recovery, /knowledge-private bucket must be private/);
});
