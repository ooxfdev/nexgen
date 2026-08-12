import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getSupabaseProjectRef,
  normalizeOrigin,
  verifyEnvironmentIsolation
} from '../scripts/check-environment-isolation.mjs';

test('normalizes application origins without paths or trailing slashes', () => {
  assert.equal(
    normalizeOrigin('APP_URL', 'https://staging.example.com/path/'),
    'https://staging.example.com'
  );
});

test('extracts a Supabase project ref from a project URL', () => {
  assert.equal(
    getSupabaseProjectRef('SUPABASE_URL', 'https://staging-ref.supabase.co/'),
    'staging-ref'
  );
});

test('accepts distinct Staging and Production application/data environments', () => {
  const result = verifyEnvironmentIsolation({
    stagingAppUrl: 'https://staging.nexgen.example',
    productionAppUrl: 'https://nexgen.example',
    stagingSupabaseUrl: 'https://nexgen-staging.supabase.co',
    productionSupabaseUrl: 'https://nexgen-production.supabase.co'
  });

  assert.equal(result.stagingSupabaseRef, 'nexgen-staging');
  assert.equal(result.productionSupabaseRef, 'nexgen-production');
});

test('rejects a shared Supabase project between Staging and Production', () => {
  assert.throws(
    () =>
      verifyEnvironmentIsolation({
        stagingAppUrl: 'https://staging.nexgen.example',
        productionAppUrl: 'https://nexgen.example',
        stagingSupabaseUrl: 'https://shared-project.supabase.co',
        productionSupabaseUrl: 'https://shared-project.supabase.co'
      }),
    /must use different Supabase projects/
  );
});

test('rejects a shared application origin between Staging and Production', () => {
  assert.throws(
    () =>
      verifyEnvironmentIsolation({
        stagingAppUrl: 'https://nexgen.example/staging',
        productionAppUrl: 'https://nexgen.example/production',
        stagingSupabaseUrl: 'https://nexgen-staging.supabase.co',
        productionSupabaseUrl: 'https://nexgen-production.supabase.co'
      }),
    /application origins must be different/
  );
});

test('rejects non-Supabase data URLs', () => {
  assert.throws(
    () => getSupabaseProjectRef('SUPABASE_URL', 'https://database.example.com'),
    /must be a Supabase project URL/
  );
});
