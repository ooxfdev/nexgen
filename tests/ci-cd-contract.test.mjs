import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const workflow = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));

test('critical gate depends on application and migration validation', () => {
  assert.match(workflow, /name: Critical Gate/);
  assert.match(workflow, /needs: \[quality, migrations\]/);
});

test('production release governance runs for main pushes and PRs targeting main', () => {
  const quality = workflow.slice(
    workflow.indexOf('  quality:'),
    workflow.indexOf('  migrations:')
  );
  assert.match(quality, /name: Production release governance/);
  assert.match(
    quality,
    /github\.ref == 'refs\/heads\/main' \|\| github\.base_ref == 'main'/
  );
  assert.match(quality, /npm run check:production-release/);
});

test('production release governance stays inside quality so failure blocks the critical gate', () => {
  const qualityStart = workflow.indexOf('  quality:');
  const migrationsStart = workflow.indexOf('  migrations:');
  const gateStart = workflow.indexOf('  gate:');
  const governance = workflow.indexOf('name: Production release governance');

  assert.ok(governance > qualityStart);
  assert.ok(governance < migrationsStart);
  assert.ok(gateStart > migrationsStart);
  assert.match(workflow.slice(gateStart), /needs: \[quality, migrations\]/);
});

test('production deployment can only run after the critical gate', () => {
  const production = workflow.slice(workflow.indexOf('  production:'));
  assert.match(production, /needs: \[gate\]/);
  assert.match(production, /deploy --prebuilt --prod/);
});

test('migration replay uses a fresh local Supabase database', () => {
  assert.match(workflow, /supabase\/setup-cli@v2/);
  assert.match(workflow, /supabase db start/);
  assert.match(workflow, /supabase db reset --local --no-seed/);
});

test('Vercel Git auto deployment is disabled so CI cannot be bypassed', () => {
  assert.equal(vercel.git.deploymentEnabled, false);
});

test('production requires a committed dependency lockfile', () => {
  const production = workflow.slice(workflow.indexOf('  production:'));
  assert.match(production, /test -f package-lock\.json/);
});
