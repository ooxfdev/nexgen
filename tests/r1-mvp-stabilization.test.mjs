import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(".github/workflows/r1-mvp-proof.yml", "utf8");
const ciWorkflow = readFileSync(".github/workflows/ci.yml", "utf8");
const runtime = readFileSync("scripts/r1-mvp-runtime-proof.mjs", "utf8");
const setup = readFileSync("scripts/r1-mvp-runtime-setup.sql", "utf8");
const serverRoleMigration = readFileSync(
  "supabase/migrations/202608120002_server_role_table_privileges.sql",
  "utf8"
);
const serverRoleVerify = readFileSync("scripts/server-role-privileges-verify.sql", "utf8");

const requiredRuntimeFragments = [
  'request("/library", { redirect: "manual" })',
  'pageContains("/library", sessions.member',
  'pageContains(`/search?q=',
  'pageContains(`/library/${ids.resource}`',
  'pageContains(`/library/${ids.resource}/read`',
  '/favorite`, sessions.member, "POST"',
  '/read-later`, sessions.member, "POST"',
  '/reading-progress`,',
  'mutation("/api/knowledge/collections"',
  '/resources/${ids.resource}`',
  'mutation("/api/knowledge/submissions"',
  '/api/knowledge/reviews/${submissionId}',
  'pageContains("/library/review", sessions.admin',
  'pageContains("/library/review/manage", sessions.admin',
  '/api/knowledge/resources/${submissionId}/manage',
  'mutation("/api/knowledge/categories"',
  '/api/knowledge/categories/${categoryId}'
];

test("R1 MVP proof uses fresh migrations, production build, and runtime HTTP boundaries", () => {
  assert.match(workflow, /supabase db reset --local --no-seed/);
  assert.match(workflow, /scripts\/server-role-privileges-verify\.sql/);
  assert.match(workflow, /scripts\/knowledge-management-verify\.sql/);
  assert.match(workflow, /npm run build/);
  assert.match(workflow, /npm start -- --hostname 127\.0\.0\.1 --port 3100/);
  assert.match(workflow, /node scripts\/r1-mvp-runtime-proof\.mjs/);
  assert.match(workflow, /node-version: "22"/);
  assert.match(workflow, /version: 2\.113\.0/);
});

test("R1 MVP proof prefers the current server-only Supabase secret key", () => {
  assert.match(workflow, /if \[ -n "\$\{SECRET_KEY:-\}" \]; then/);
  assert.match(workflow, /SERVER_KEY="\$SECRET_KEY"/);
  assert.match(workflow, /SERVER_KEY="\$\{SERVICE_ROLE_KEY:-\}"/);
  assert.match(workflow, /SUPABASE_SERVICE_ROLE_KEY=\$SERVER_KEY/);
  assert.doesNotMatch(workflow, /NEXT_PUBLIC_SUPABASE_SECRET/);
  assert.doesNotMatch(workflow, /NEXT_PUBLIC_SUPABASE_SERVICE_ROLE/);
});

test("server role table privileges are explicit and gated on every migration replay", () => {
  assert.match(serverRoleMigration, /grant usage on schema public to service_role/i);
  assert.match(serverRoleMigration, /grant select, insert, update, delete on all tables in schema public to service_role/i);
  assert.match(serverRoleMigration, /grant usage, select, update on all sequences in schema public to service_role/i);
  assert.match(serverRoleMigration, /alter default privileges in schema public[\s\S]*grant select, insert, update, delete on tables to service_role/i);
  assert.match(serverRoleMigration, /alter default privileges in schema public[\s\S]*grant usage, select, update on sequences to service_role/i);
  assert.doesNotMatch(serverRoleMigration, /grant .* on .* to (anon|authenticated)/i);
  assert.doesNotMatch(serverRoleMigration, /grant execute on all functions/i);

  assert.match(serverRoleVerify, /has_schema_privilege\('service_role', 'public', 'USAGE'\)/);
  assert.match(serverRoleVerify, /has_table_privilege\('service_role'/);
  assert.match(serverRoleVerify, /has_sequence_privilege\('service_role'/);
  assert.match(ciWorkflow, /scripts\/server-role-privileges-verify\.sql/);
});

test("R1 MVP runtime proof exercises the roadmap core loop and management surfaces", () => {
  for (const fragment of requiredRuntimeFragments) {
    assert.ok(runtime.includes(fragment), `missing runtime proof fragment: ${fragment}`);
  }
  assert.match(runtime, /memberReview\.status, 403/);
  assert.match(runtime, /memberCatalogWrite\.status, 403/);
  assert.match(runtime, /createHmac\("sha256", sessionSecret\)/);
});

test("R1 MVP runtime fixtures use normal roles and cached active memberships", () => {
  assert.match(setup, /'member'::public\.platform_role/);
  assert.match(setup, /'admin'::public\.platform_role/);
  assert.match(setup, /'moderator'::public\.platform_role/);
  assert.equal((setup.match(/'active', 'active', now\(\)/g) ?? []).length, 3);
  assert.match(setup, /'pdf'/);
  assert.match(setup, /private_pdf_available/);
  assert.match(setup, /pdf_page_count/);
});

test("R1 MVP proof does not introduce an authentication or Telegram test bypass", () => {
  assert.doesNotMatch(runtime, /\/api\/test/i);
  assert.doesNotMatch(runtime, /bypass/i);
  assert.doesNotMatch(workflow, /SKIP_TELEGRAM|BYPASS_AUTH|TEST_AUTH/i);
  assert.match(runtime, /signed-URL issuance is intentionally excluded/);
});
