import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(
  new URL("../.github/workflows/ci.yml", import.meta.url),
  "utf8"
);
const runbook = fs.readFileSync(
  new URL("../docs/backup-recovery.md", import.meta.url),
  "utf8"
);

test("recovery recreate drill is local-only and verifies migration history", () => {
  assert.match(workflow, /supabase db reset --local --no-seed/);
  assert.match(workflow, /supabase migration list --local/);
  assert.doesNotMatch(workflow, /supabase db reset --linked/);
});

test("runbook separates schema database data and storage object recovery", () => {
  assert.match(runbook, /migrations recreate structure; backups recover user data/i);
  assert.match(runbook, /database backups contain Storage metadata but do not restore the underlying Storage objects/i);
  assert.match(runbook, /Never commit a user-data dump into the Git repository/i);
});

test("runbook prohibits destructive Production recovery drills", () => {
  assert.match(runbook, /Production data is never used as a test target for destructive recovery drills/i);
  assert.match(runbook, /Never run a remote reset against Production/i);
});
