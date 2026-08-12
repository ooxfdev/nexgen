import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const workflow = fs.readFileSync(
  '.github/workflows/r0.3-environment-isolation-proof.yml',
  'utf8'
);

test('R0.3 isolation proof is manual-only', () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s{2}(push|pull_request):/m);
});

test('R0.3 isolation proof accepts only public topology identifiers', () => {
  for (const input of [
    'staging_app_url',
    'production_app_url',
    'staging_supabase_url',
    'production_supabase_url'
  ]) {
    assert.match(workflow, new RegExp(`\\b${input}:`));
  }

  assert.doesNotMatch(
    workflow,
    /(SERVICE_ROLE|BOT_TOKEN|SESSION_SECRET|DATABASE_PASSWORD|CLIENT_SECRET)/
  );
});

test('R0.3 isolation proof delegates to the executable isolation guard', () => {
  assert.match(workflow, /npm run check:env-isolation/);
  assert.match(workflow, /NEXGEN_STAGING_APP_URL:/);
  assert.match(workflow, /NEXGEN_PRODUCTION_APP_URL:/);
  assert.match(workflow, /NEXGEN_STAGING_SUPABASE_URL:/);
  assert.match(workflow, /NEXGEN_PRODUCTION_SUPABASE_URL:/);
});

test('R0.3 isolation proof uses least-privilege repository permissions', () => {
  assert.match(workflow, /permissions:\n\s+contents: read/);
});
