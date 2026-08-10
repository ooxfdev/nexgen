import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(
  new URL("../.github/workflows/recovery-drill.yml", import.meta.url),
  "utf8"
);
const verification = fs.readFileSync(
  new URL("../scripts/recovery-verify.sql", import.meta.url),
  "utf8"
);

test("R0.13 recovery drill remains manually repeatable and isolated", () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /supabase db start/);
  assert.match(workflow, /supabase db reset --local --no-seed/);
  assert.match(workflow, /scripts\/recovery-verify\.sql/);
  assert.match(workflow, /npm test/);
  assert.match(workflow, /npm run build/);
  assert.match(workflow, /\/api\/health/);
  assert.match(workflow, /supabase stop --no-backup/);
  assert.doesNotMatch(workflow, /VERCEL_TOKEN|SUPABASE_SERVICE_ROLE_KEY|TELEGRAM_BOT_TOKEN/);
});

test("recovery database verification checks seed state RLS privileges and storage", () => {
  for (const expected of [
    "expected 4 roles",
    "expected 14 permissions",
    "expected 43 role-permission grants",
    "expected 6 feature flags",
    "expected RLS on 12 core tables",
    "browser roles retained",
    "storage.buckets"
  ]) {
    assert.match(verification, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});
