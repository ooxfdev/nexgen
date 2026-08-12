import assert from 'node:assert/strict';
import test from 'node:test';

import {
  verifyRuntimeFingerprint,
  verifyRuntimeIsolation
} from '../scripts/check-runtime-isolation.mjs';

const stagingHealth = {
  status: 'ok',
  deployment: {
    environment: 'staging',
    supabaseProjectRef: 'nexgen-staging'
  }
};

const productionHealth = {
  status: 'ok',
  deployment: {
    environment: 'production',
    supabaseProjectRef: 'nexgen-production'
  }
};

test('runtime isolation accepts matching distinct deployed fingerprints', () => {
  const result = verifyRuntimeIsolation({
    stagingAppUrl: 'https://staging.nexgen.example',
    productionAppUrl: 'https://nexgen.example',
    stagingSupabaseUrl: 'https://nexgen-staging.supabase.co',
    productionSupabaseUrl: 'https://nexgen-production.supabase.co',
    stagingHealth,
    productionHealth
  });

  assert.equal(result.staging.environment, 'staging');
  assert.equal(result.production.supabaseProjectRef, 'nexgen-production');
});

test('runtime fingerprint rejects an environment mismatch', () => {
  assert.throws(
    () =>
      verifyRuntimeFingerprint(
        'Staging',
        {
          status: 'ok',
          deployment: {
            environment: 'production',
            supabaseProjectRef: 'nexgen-staging'
          }
        },
        'staging',
        'nexgen-staging'
      ),
    /deployment environment mismatch/
  );
});

test('runtime isolation rejects a deployment wired to the wrong Supabase project', () => {
  assert.throws(
    () =>
      verifyRuntimeIsolation({
        stagingAppUrl: 'https://staging.nexgen.example',
        productionAppUrl: 'https://nexgen.example',
        stagingSupabaseUrl: 'https://nexgen-staging.supabase.co',
        productionSupabaseUrl: 'https://nexgen-production.supabase.co',
        stagingHealth: {
          status: 'ok',
          deployment: {
            environment: 'staging',
            supabaseProjectRef: 'nexgen-production'
          }
        },
        productionHealth
      }),
    /Staging Supabase project mismatch/
  );
});

test('runtime fingerprint requires an explicit deployment fingerprint', () => {
  assert.throws(
    () => verifyRuntimeFingerprint('Production', { status: 'ok' }, 'production', 'prod-ref'),
    /missing deployment fingerprint/
  );
});
